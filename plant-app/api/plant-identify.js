import { verifyNeonRequest, setCorsHeaders, parseJsonBody } from './_auth.js'

const MAX_IMAGE_LENGTH = 12_000_000 // ~9 MB base64 data URL

export default async function handler(req, res) {
  setCorsHeaders(res)

  if (req.method === 'OPTIONS') {
    return res.status(200).send('ok')
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const auth = await verifyNeonRequest(req)
  if (auth.error) {
    return res.status(auth.status).json({ error: auth.error })
  }

  const apiKey = process.env.KINDWISE_API_KEY
  if (!apiKey) {
    return res
      .status(500)
      .json({ error: 'Server secret KINDWISE_API_KEY is not configured in Vercel.' })
  }

  try {
    const body = await parseJsonBody(req)
    const image = body?.image
    const mode = body?.mode === 'diagnose' ? 'diagnose' : 'identify'

    if (typeof image !== 'string' || !image.startsWith('data:image/')) {
      return res.status(400).json({ error: 'Invalid image data.' })
    }
    if (image.length > MAX_IMAGE_LENGTH) {
      return res
        .status(413)
        .json({ error: 'Image is too large. Please use a smaller photo.' })
    }

    const endpoint =
      mode === 'diagnose'
        ? 'https://api.plant.id/v3/identification?details=treatment,description,common_names'
        : 'https://api.plant.id/v3/identification'

    const payload =
      mode === 'diagnose'
        ? { images: [image], similar_images: true, health: 'auto' }
        : { images: [image] }

    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Api-Key': apiKey,
      },
      body: JSON.stringify(payload),
    })

    if (upstream.status === 401 || upstream.status === 403) {
      return res.status(upstream.status).json({ error: 'Plant.id API key was rejected.' })
    }
    if (upstream.status === 429) {
      return res.status(429).json({
        error: 'Plant.id free limit reached for now. Please try again later.',
      })
    }
    if (!upstream.ok) {
      return res
        .status(upstream.status)
        .json({ error: `Plant.id request failed (Error ${upstream.status}).` })
    }

    const data = await upstream.json()
    return res.status(200).json(data)
  } catch (err) {
    console.error('plant-identify error:', err?.message || err)
    return res.status(500).json({ error: 'Could not process plant image.' })
  }
}
