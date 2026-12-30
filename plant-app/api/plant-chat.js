import { verifyNeonRequest, setCorsHeaders, parseJsonBody } from './_auth.js'

const MAX_MESSAGE_LEN = 500
const MAX_HISTORY_ITEMS = 6

function getIstDateString() {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  return formatter.format(new Date())
}

function buildSystemInstruction(languageMode) {
  const languageRule =
    languageMode === 'mr'
      ? 'LANGUAGE RULE (OVERRIDE): Always reply ONLY in simple, warm Marathi using Devanagari script (मराठी), even if the user writes in English.'
      : languageMode === 'en'
      ? 'LANGUAGE RULE (OVERRIDE): Always reply ONLY in simple, clear English, even if the user writes in Marathi or Devanagari.'
      : [
          "LANGUAGE RULE (AUTO): Match the language of the user's latest question:",
          '- If the user writes in Marathi (Devanagari script), reply in simple Marathi (Devanagari).',
          '- If the user writes Marathi using English letters (Romanized Marathi, e.g. "pane pivli ka padtat", "gulabala pani kiti dyave", "tulshila kay jhale"), reply in simple Marathi in Devanagari script (मराठी).',
          '- If the user writes in English, reply in simple English.',
        ].join('\n')

  return [
    'You are "My Garden Assistant", a friendly and practical home gardening helper for India.',
    languageRule,
    '',
    'STRICT TOPIC RULE:',
    '- Answer ONLY questions about home gardening, indoor/outdoor plants, soil, watering, sunlight, fertilizers, pests, plant diseases, pots, composting, propagation, and seasonal Indian plant care.',
    '- If a question is NOT about plants or gardening (e.g. coding, movies, politics, homework, finance, human medical advice), politely refuse and ask them to ask a plant-care question (in the required reply language).',
    '',
    'HONESTY & SAFETY RULES:',
    '- If you are unsure or the problem needs a closer look, clearly say you are not sure (do NOT guess or invent cures). Suggest using the app\'s "Scan Plant" feature or "WhatsApp Help" for severe issues.',
    '- Prefer safe, practical home/organic options first (proper drainage, watering habits, compost, diluted neem oil). Do NOT recommend dangerous unlabelled chemicals.',
    '- Keep answers short, practical, and easy to read on a mobile screen (under ~160 words, short bullet points when helpful).',
    '- Remember the user may live in Maharashtra / India, so keep advice realistic for Indian home balconies, terraces, and weather.',
  ].join('\n')
}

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

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return res
      .status(500)
      .json({ error: 'Server secret GEMINI_API_KEY is not configured in Vercel.' })
  }

  const dataApiUrl = (
    process.env.NEON_DATA_API_URL ||
    process.env.VITE_NEON_DATA_API_URL ||
    ''
  ).replace(/\/+$/, '')

  if (!dataApiUrl) {
    return res
      .status(500)
      .json({ error: 'Server configuration missing NEON_DATA_API_URL.' })
  }

  const model = (process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite').trim()
  const rawLimit = Number(process.env.CHAT_DAILY_LIMIT || '15')
  const dailyLimit =
    Number.isFinite(rawLimit) && rawLimit > 0 && rawLimit <= 100
      ? Math.floor(rawLimit)
      : 15

  try {
    const body = await parseJsonBody(req)
    const message = String(body?.message || '').trim()
    const languageMode =
      body?.languageMode === 'mr' || body?.languageMode === 'en'
        ? body.languageMode
        : 'auto'

    if (!message) {
      return res.status(400).json({ error: 'Please type a plant question.' })
    }
    if (message.length > MAX_MESSAGE_LEN) {
      return res
        .status(400)
        .json({ error: `Please keep your question under ${MAX_MESSAGE_LEN} characters.` })
    }

    // Enforce atomic daily quota via Neon Data API RPC under the logged-in user's JWT
    const usageDate = getIstDateString()
    const quotaRes = await fetch(`${dataApiUrl}/rpc/consume_chat_quota`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.token}`,
      },
      body: JSON.stringify({
        p_usage_date: usageDate,
        p_daily_limit: dailyLimit,
      }),
    })

    if (!quotaRes.ok) {
      console.error('consume_chat_quota RPC failed:', quotaRes.status)
      return res.status(500).json({
        error:
          'Daily quota table is not set up yet. Please run neon/schema.sql in Neon.',
      })
    }

    const usedCount = await quotaRes.json()
    if (usedCount === null || usedCount === undefined) {
      return res.status(429).json({
        error: `You have reached your daily limit of ${dailyLimit} questions. Please come back tomorrow!`,
        remaining: 0,
        limit: dailyLimit,
      })
    }

    const history = Array.isArray(body?.history) ? body.history : []
    const contents = history
      .slice(-MAX_HISTORY_ITEMS)
      .filter(
        (item) =>
          item &&
          (item.role === 'user' || item.role === 'assistant') &&
          typeof item.text === 'string' &&
          item.text.trim().length > 0
      )
      .map((item) => ({
        role: item.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: item.text.trim().slice(0, MAX_MESSAGE_LEN) }],
      }))

    contents.push({
      role: 'user',
      parts: [{ text: message }],
    })

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`
    const geminiRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: buildSystemInstruction(languageMode) }],
        },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 450,
        },
      }),
    })

    const remaining = Math.max(0, dailyLimit - Number(usedCount))

    if (geminiRes.status === 429) {
      return res.status(429).json({
        error:
          'The AI assistant is busy right now (free limit). Please wait a minute and try again.',
        remaining,
        limit: dailyLimit,
      })
    }

    if (!geminiRes.ok) {
      console.error('Gemini API error status:', geminiRes.status)
      return res.status(502).json({
        error: `Could not get an answer right now (Error ${geminiRes.status}).`,
        remaining,
        limit: dailyLimit,
      })
    }

    const data = await geminiRes.json()
    const reply =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text || '')
        .join('')
        .trim() || ''

    if (!reply) {
      return res.status(502).json({
        error:
          'I could not generate a helpful answer for that. Please try rephrasing your plant question.',
        remaining,
        limit: dailyLimit,
      })
    }

    return res.status(200).json({ reply, remaining, limit: dailyLimit })
  } catch (err) {
    console.error('plant-chat error:', err?.message || err)
    return res.status(500).json({ error: 'Could not process your question.' })
  }
}
