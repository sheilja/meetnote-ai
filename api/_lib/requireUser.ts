import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js'

// Vercel does not turn folders starting with "_" into public routes,
// so this file is only a helper for the real routes.

/**
 * Checks the "Authorization: Bearer <token>" header with Supabase.
 * Returns null when the caller is signed in, or the error Response to send back.
 */
export async function requireUser(request: Request): Promise<Response | null> {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_PUBLISHABLE_KEY

  if (!url || !key) {
    return Response.json({ error: 'Supabase is not configured' }, { status: 500 })
  }

  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) {
    return Response.json({ error: 'Please sign in first.' }, { status: 401 })
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // getUser(token) asks Supabase itself, so a fake or expired token is rejected
  const { data, error } = await supabase.auth.getUser(token)

  if (isAuthRetryableFetchError(error)) {
    return Response.json({ error: 'Could not check your sign-in. Try again.' }, { status: 503 })
  }
  if (error || !data.user) {
    return Response.json({ error: 'Your session is not valid.' }, { status: 401 })
  }

  return null
}
