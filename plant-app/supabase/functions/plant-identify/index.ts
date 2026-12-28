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

const MAX_IMAGE_LENGTH = 12_000_000 // ~9 MB base64 data URL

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

  const apiKey = Deno.env.get('KINDWISE_API_KEY')
  if (!apiKey) {
    return jsonResponse(
      { error: 'Server secret KINDWISE_API_KEY is not configured in Supabase.' },
      500
    )
  }

  try {
    const body = await req.json()
    const image = body?.image
    const mode = body?.mode === 'diagnose' ? 'diagnose' : 'identify'

    if (typeof image !== 'string' || !image.startsWith('data:image/')) {
      return jsonResponse({ error: 'Invalid image data.' }, 400)
    }
    if (image.length > MAX_IMAGE_LENGTH) {
      return jsonResponse({ error: 'Image is too large. Please use a smaller photo.' }, 413)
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
      return jsonResponse({ error: 'Plant.id API key was rejected.' }, upstream.status)
    }
    if (upstream.status === 429) {
      return jsonResponse(
        { error: 'Plant.id free limit reached for now. Please try again later.' },
        429
      )
    }
    if (!upstream.ok) {
      return jsonResponse(
        { error: `Plant.id request failed (Error ${upstream.status}).` },
        upstream.status
      )
    }

    const data = await upstream.json()
    return jsonResponse(data, 200)
  } catch (err) {
    console.error('plant-identify error:', err instanceof Error ? err.message : err)
    return jsonResponse({ error: 'Could not process plant image.' }, 500)
  }
})
