import { createClient } from '@supabase/supabase-js'

// VITE_ variables are bundled into the browser code. That's OK here:
// the publishable key is MEANT to be public — RLS rules protect the data.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// Fail loudly at startup instead of with a confusing error later
if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    'Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY in .env.local',
  )
}

// ONE client for the whole app (import it anywhere).
// It automatically saves the session (the "ticket") in localStorage
// and attaches it to every request → RLS knows who is asking.
export const supabase = createClient(supabaseUrl, supabaseKey)

// ─────────────────────────────────────────────────────────────
// Anonymous sign-in ("get a cloakroom ticket")
// ─────────────────────────────────────────────────────────────

// Remembers the sign-in in progress, so many callers at once
// (StrictMode, several components) share ONE sign-in, not create many users.
let sessionPromise: Promise<string> | null = null

async function signInIfNeeded(): Promise<string> {
  // 1. Already have a ticket saved in this browser? Reuse it.
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (session) return session.user.id

  // 2. No ticket yet → create an anonymous user (no email, no password)
  const { data, error } = await supabase.auth.signInAnonymously()

  if (error || !data.user) {
    throw error ?? new Error('Anonymous sign-in failed.')
  }

  return data.user.id
}

/**
 * Makes sure this browser has a user, and returns its id.
 * Call before any database / storage request.
 */
export function ensureSession(): Promise<string> {
  if (!sessionPromise) {
    sessionPromise = signInIfNeeded().catch((err: unknown) => {
      sessionPromise = null // failed → allow a retry next time
      throw err
    })
  }

  return sessionPromise
}

/**
 * The header our own /api routes need, so the server can check who is calling.
 * getSession() refreshes the token first if it has expired.
 */
export async function getAuthHeader(): Promise<{ Authorization: string }> {
  await ensureSession()
  const { data, error } = await supabase.auth.getSession()

  if (error || !data.session) {
    throw error ?? new Error('You are not signed in.')
  }

  return { Authorization: `Bearer ${data.session.access_token}` }
}
