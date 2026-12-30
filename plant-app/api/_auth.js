// Shared Neon Auth JWT verifier for Vercel Serverless Functions (/api/*).
// Uses Node.js Web Crypto API (supports EdDSA/Ed25519, RS256, ES256) with zero extra dependencies.

const jwksCache = new Map()
const JWKS_TTL_MS = 10 * 60 * 1000

function base64UrlToUint8Array(input) {
  const padded = String(input || '')
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(String(input || '').length / 4) * 4, '=')
  const buf = Buffer.from(padded, 'base64')
  return new Uint8Array(buf)
}

function decodeJsonPart(part) {
  return JSON.parse(Buffer.from(base64UrlToUint8Array(part)).toString('utf8'))
}

async function fetchJwks(authUrl) {
  const cleanUrl = String(authUrl || '').replace(/\/+$/, '')
  const cached = jwksCache.get(cleanUrl)
  if (cached && cached.expiresAt > Date.now()) {
    return cached.keys
  }
  const jwksUrl = `${cleanUrl}/.well-known/jwks.json`
  const res = await fetch(jwksUrl)
  if (!res.ok) {
    throw new Error(`Could not fetch JWKS (${res.status})`)
  }
  const data = await res.json()
  const keys = Array.isArray(data?.keys) ? data.keys : []
  jwksCache.set(cleanUrl, { keys, expiresAt: Date.now() + JWKS_TTL_MS })
  return keys
}

async function verifySignature(signingInput, signature, jwk, alg) {
  const subtle = globalThis.crypto.subtle
  if (alg === 'EdDSA' && jwk.kty === 'OKP' && jwk.crv === 'Ed25519') {
    const key = await subtle.importKey('jwk', jwk, { name: 'Ed25519' }, false, ['verify'])
    return subtle.verify({ name: 'Ed25519' }, key, signature, signingInput)
  }
  if (alg === 'RS256' && jwk.kty === 'RSA') {
    const key = await subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    )
    return subtle.verify({ name: 'RSASSA-PKCS1-v1_5' }, key, signature, signingInput)
  }
  if (alg === 'ES256' && jwk.kty === 'EC' && jwk.crv === 'P-256') {
    const key = await subtle.importKey(
      'jwk',
      jwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    )
    return subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      key,
      signature,
      signingInput
    )
  }
  return false
}

export async function verifyNeonRequest(req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || ''
  if (!authHeader.startsWith('Bearer ')) {
    return { error: 'Unauthorized: please log in first.', status: 401 }
  }

  const token = authHeader.slice(7).trim()
  const parts = token.split('.')
  if (parts.length !== 3) {
    return { error: 'Unauthorized: malformed session token.', status: 401 }
  }

  const authUrl = process.env.NEON_AUTH_URL || process.env.VITE_NEON_AUTH_URL
  if (!authUrl) {
    return {
      error: 'Server configuration missing NEON_AUTH_URL.',
      status: 500,
    }
  }

  try {
    const header = decodeJsonPart(parts[0])
    const payload = decodeJsonPart(parts[1])
    const alg = header?.alg
    const nowSec = Math.floor(Date.now() / 1000)

    if (!payload?.sub) {
      return { error: 'Unauthorized: invalid session payload.', status: 401 }
    }
    if (typeof payload.exp === 'number' && payload.exp <= nowSec) {
      return { error: 'Unauthorized: session expired. Please log in again.', status: 401 }
    }
    if (typeof payload.nbf === 'number' && payload.nbf > nowSec + 30) {
      return { error: 'Unauthorized: session token not yet valid.', status: 401 }
    }

    const keys = await fetchJwks(authUrl)
    const candidates = header?.kid
      ? keys.filter((k) => !k.kid || k.kid === header.kid)
      : keys

    const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
    const signature = base64UrlToUint8Array(parts[2])

    for (const jwk of candidates) {
      const ok = await verifySignature(signingInput, signature, jwk, alg)
      if (ok) {
        return { userId: String(payload.sub), token, payload, error: null, status: 200 }
      }
    }

    return { error: 'Unauthorized: invalid session signature.', status: 401 }
  } catch (err) {
    console.error('verifyNeonRequest error:', err?.message || err)
    return { error: 'Unauthorized: could not verify session.', status: 401 }
  }
}

export function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
}

export async function parseJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') {
    return req.body ? JSON.parse(req.body) : {}
  }
  const chunks = []
  for await (const chunk of req) {
    chunks.push(chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? JSON.parse(raw) : {}
}
