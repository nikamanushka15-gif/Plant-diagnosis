import { client } from './supabaseClient'

/**
 * Invokes a protected serverless API route (`/api/<name>`) using the
 * current logged-in Neon Auth user's Bearer JWT access token.
 */
export async function invokeApi(name, body) {
  try {
    const { data: sessionData, error: sessionErr } = await client.auth.getSession()
    const token = sessionData?.session?.access_token
    if (sessionErr || !token) {
      return {
        data: null,
        error: {
          status: 401,
          message: 'Please log in again to use this feature.',
        },
      }
    }

    const res = await fetch(`/api/${encodeURIComponent(name)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body ?? {}),
    })

    let payload = null
    try {
      payload = await res.json()
    } catch {
      payload = null
    }

    if (!res.ok) {
      return {
        data: null,
        error: {
          status: res.status,
          message:
            payload?.error ||
            payload?.message ||
            (res.status === 401
              ? 'Please log in again to use this feature.'
              : res.status === 429
              ? 'Free limit reached for now. Please try again later.'
              : `Request failed (Error ${res.status}).`),
        },
      }
    }

    return { data: payload, error: null }
  } catch (err) {
    return {
      data: null,
      error: {
        status: 0,
        message: err?.message || 'Could not reach the server. Please try again.',
      },
    }
  }
}

/**
 * Reads a friendly error message from an `invokeApi` error object.
 */
export async function getEdgeFunctionError(error, fallbackMessage) {
  if (!error) return fallbackMessage
  if (error.status === 401) {
    return error.message || 'Please log in again to use this feature.'
  }
  if (error.status === 429) {
    return error.message || 'Free limit reached for now. Please try again later.'
  }
  return error.message || fallbackMessage
}
