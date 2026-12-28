import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function getIstDateString(): string {
  // Format YYYY-MM-DD in Asia/Kolkata so daily quota resets at Indian midnight
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  return formatter.format(new Date())
}

function buildSystemInstruction(languageMode: string): string {
  const languageRule =
    languageMode === 'mr'
      ? 'LANGUAGE RULE (OVERRIDE): Always reply ONLY in simple, warm Marathi using Devanagari script (मराठी), even if the user writes in English.'
      : languageMode === 'en'
      ? 'LANGUAGE RULE (OVERRIDE): Always reply ONLY in simple, clear English, even if the user writes in Marathi or Devanagari.'
      : [
          'LANGUAGE RULE (AUTO): Match the language of the user\'s latest question:',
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

const MAX_MESSAGE_LEN = 500
const MAX_HISTORY_ITEMS = 6

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders })
  }

  try {
    if (req.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405)
    }

    // 1. Verify logged-in Supabase user (works both with and without gateway verify_jwt)
    const authHeader = req.headers.get('Authorization')
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Unauthorized: please log in first.' }, 401)
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
    if (!supabaseUrl || !supabaseAnonKey) {
      return jsonResponse({ error: 'Server auth configuration missing.' }, 500)
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    })

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return jsonResponse({ error: 'Unauthorized: invalid or expired session.' }, 401)
    }

    const apiKey = Deno.env.get('GEMINI_API_KEY')
    if (!apiKey) {
      return jsonResponse(
        { error: 'Server secret GEMINI_API_KEY is not configured in Supabase.' },
        500
      )
    }

    const model = (Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash-lite').trim()
    const rawLimit = Number(Deno.env.get('CHAT_DAILY_LIMIT') || '15')
    const dailyLimit =
      Number.isFinite(rawLimit) && rawLimit > 0 && rawLimit <= 100
        ? Math.floor(rawLimit)
        : 15

    const body = await req.json()
    const message = String(body?.message || '').trim()
    const languageMode =
      body?.languageMode === 'mr' || body?.languageMode === 'en'
        ? body.languageMode
        : 'auto'

    if (!message) {
      return jsonResponse({ error: 'Please type a plant question.' }, 400)
    }
    if (message.length > MAX_MESSAGE_LEN) {
      return jsonResponse(
        { error: `Please keep your question under ${MAX_MESSAGE_LEN} characters.` },
        400
      )
    }

    // 2. Enforce atomic daily quota per logged-in user (chat_usage table)
    const usageDate = getIstDateString()
    const { data: usedCount, error: quotaError } = await supabase.rpc(
      'consume_chat_quota',
      {
        p_usage_date: usageDate,
        p_daily_limit: dailyLimit,
      }
    )

    if (quotaError) {
      console.error('consume_chat_quota error:', quotaError.message)
      return jsonResponse(
        {
          error:
            'Daily quota table is not set up yet. Please run the chat_usage SQL in Supabase.',
        },
        500
      )
    }

    if (usedCount === null || usedCount === undefined) {
      return jsonResponse(
        {
          error: `You have reached your daily limit of ${dailyLimit} questions. Please come back tomorrow!`,
          remaining: 0,
          limit: dailyLimit,
        },
        429
      )
    }

    // 3. Build trimmed conversation history for Gemini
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

    // 4. Call Google Gemini API strictly from the server
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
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
      return jsonResponse(
        {
          error: 'The AI assistant is busy right now (free limit). Please wait a minute and try again.',
          remaining,
          limit: dailyLimit,
        },
        429
      )
    }

    if (!geminiRes.ok) {
      console.error('Gemini API error status:', geminiRes.status)
      return jsonResponse(
        {
          error: `Could not get an answer right now (Error ${geminiRes.status}).`,
          remaining,
          limit: dailyLimit,
        },
        502
      )
    }

    const data = await geminiRes.json()
    const reply =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p?.text || '')
        .join('')
        .trim() || ''

    if (!reply) {
      return jsonResponse(
        {
          error: 'I could not generate a helpful answer for that. Please try rephrasing your plant question.',
          remaining,
          limit: dailyLimit,
        },
        502
      )
    }

    return jsonResponse({ reply, remaining, limit: dailyLimit }, 200)
  } catch (err) {
    console.error('plant-chat error:', err instanceof Error ? err.message : err)
    return jsonResponse({ error: 'Could not process your question.' }, 500)
  }
})
