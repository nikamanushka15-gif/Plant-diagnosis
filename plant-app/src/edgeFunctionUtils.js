/**
 * Reads a friendly error message and HTTP status from a `supabase.functions.invoke` error.
 */
export async function getEdgeFunctionError(error, fallbackMessage) {
  if (!error) return fallbackMessage
  const ctx = error.context
  if (ctx && typeof ctx.json === 'function') {
    try {
      const body = await ctx.json()
      if (body?.error) return body.error
      if (body?.message) return body.message
    } catch {
      // Response body wasn't JSON
    }
  }
  if (ctx?.status === 401) {
    return 'Please log in again to use this feature.'
  }
  if (ctx?.status === 429) {
    return 'Free limit reached for now. Please try again later.'
  }
  return error.message || fallbackMessage
}
