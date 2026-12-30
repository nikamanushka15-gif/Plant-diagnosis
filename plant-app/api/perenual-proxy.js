import { verifyNeonRequest, setCorsHeaders, parseJsonBody } from './_auth.js'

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

  const apiKey = process.env.PERENUAL_API_KEY
  if (!apiKey) {
    return res
      .status(500)
      .json({ error: 'Server secret PERENUAL_API_KEY is not configured in Vercel.' })
  }

  try {
    const body = await parseJsonBody(req)
    const action = body?.action

    let targetUrl = ''
    if (action === 'search') {
      const query = String(body?.query || '').trim()
      if (!query || query.length > 120) {
        return res.status(400).json({ error: 'Please provide a valid search query.' })
      }
      targetUrl = `https://perenual.com/api/v2/species-list?key=${encodeURIComponent(
        apiKey
      )}&q=${encodeURIComponent(query)}`
    } else if (action === 'details') {
      const plantId = String(body?.plantId ?? '').trim()
      if (!/^\d+$/.test(plantId)) {
        return res.status(400).json({ error: 'Invalid plant ID.' })
      }
      targetUrl = `https://perenual.com/api/v2/species/details/${plantId}?key=${encodeURIComponent(
        apiKey
      )}`
    } else {
      return res
        .status(400)
        .json({ error: 'Invalid action. Use "search" or "details".' })
    }

    const upstream = await fetch(targetUrl)

    if (upstream.status === 429) {
      return res.status(429).json({
        error: 'Perenual daily free limit reached. Please try again tomorrow.',
      })
    }
    if (!upstream.ok) {
      return res
        .status(upstream.status)
        .json({ error: `Perenual request failed (Error ${upstream.status}).` })
    }

    const data = await upstream.json()
    return res.status(200).json(data)
  } catch (err) {
    console.error('perenual-proxy error:', err?.message || err)
    return res.status(500).json({ error: 'Could not reach plant database.' })
  }
}
