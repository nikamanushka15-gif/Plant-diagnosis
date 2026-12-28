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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405)
  }

  // Verify logged-in Supabase user (in addition to verify_jwt = true)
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

  const apiKey = Deno.env.get('PERENUAL_API_KEY')
  if (!apiKey) {
    return jsonResponse(
      { error: 'Server secret PERENUAL_API_KEY is not configured in Supabase.' },
      500
    )
  }

  try {
    const body = await req.json()
    const action = body?.action

    let targetUrl = ''
    if (action === 'search') {
      const query = String(body?.query || '').trim()
      if (!query || query.length > 120) {
        return jsonResponse({ error: 'Please provide a valid search query.' }, 400)
      }
      targetUrl = `https://perenual.com/api/v2/species-list?key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(query)}`
    } else if (action === 'details') {
      const plantId = String(body?.plantId ?? '').trim()
      if (!/^\d+$/.test(plantId)) {
        return jsonResponse({ error: 'Invalid plant ID.' }, 400)
      }
      targetUrl = `https://perenual.com/api/v2/species/details/${plantId}?key=${encodeURIComponent(apiKey)}`
    } else {
      return jsonResponse({ error: 'Invalid action. Use "search" or "details".' }, 400)
    }

    const upstream = await fetch(targetUrl)

    if (upstream.status === 429) {
      return jsonResponse(
        { error: 'Perenual daily free limit reached. Please try again tomorrow.' },
        429
      )
    }
    if (!upstream.ok) {
      return jsonResponse(
        { error: `Perenual request failed (Error ${upstream.status}).` },
        upstream.status
      )
    }

    const data = await upstream.json()
    return jsonResponse(data, 200)
  } catch (err) {
    console.error('perenual-proxy error:', err instanceof Error ? err.message : err)
    return jsonResponse({ error: 'Could not reach plant database.' }, 500)
  }
})
