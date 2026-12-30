import { createClient } from '@neon/neon-js'
import { SupabaseAuthAdapter } from '@neon/neon-js/auth/vanilla/adapters'

export const client = createClient({
  auth: {
    adapter: SupabaseAuthAdapter(),
    url: import.meta.env.VITE_NEON_AUTH_URL,
  },
  dataApi: {
    url: import.meta.env.VITE_NEON_DATA_API_URL,
  },
})
