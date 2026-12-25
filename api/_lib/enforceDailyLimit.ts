import { createClient } from '@supabase/supabase-js'

/**
 * Counts one use of a paid feature for the signed-in caller.
 * Call after requireUser(). Returns null when allowed, or the error Response.
 * The limits themselves are in the consume_api_quota SQL function.
 */
export async function enforceDailyLimit(
  request: Request,
  feature: 'transcription' | 'notes',
): Promise<Response | null> {
  // Forward the caller's token, so auth.uid() in the database is this user
  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: request.headers.get('Authorization') ?? '' } },
    },
  )

  const { data: allowed, error } = await supabase.rpc('consume_api_quota', {
    p_feature: feature,
  })

  // Can't check the limit → refuse, so a fault never means unlimited spending
  if (error) {
    console.error('Checking the daily limit failed:', error)
    return Response.json({ error: 'Could not check your daily limit.' }, { status: 503 })
  }
  if (allowed !== true) {
    return Response.json(
      { error: 'You have reached the daily limit. Please try again tomorrow.' },
      { status: 429 },
    )
  }

  return null
}
