import { ensureSession, supabase } from '@/lib/supabase'
import type { Meeting, MeetingStatus } from '../types/meeting'

// What one row looks like coming FROM the database (snake_case).
interface MeetingRow {
  id: string
  title: string
  created_at: string
  duration_seconds: number
  status: MeetingStatus
  transcript_segments: { count: number }[] // Supabase returns counts like this
}

/**
 * The current user's meetings, newest first.
 * No user filter needed here: RLS only returns this user's rows.
 */
export async function getMeetings(): Promise<Meeting[]> {
  await ensureSession() // make sure we have a "ticket" before asking

  const { data, error } = await supabase
    .from('meetings')
    // transcript_segments(count) → count the lines WITHOUT downloading them
    .select('id, title, created_at, duration_seconds, status, transcript_segments(count)')
    .order('created_at', { ascending: false }) // newest first (uses our index)
    .returns<MeetingRow[]>()

  // Throw → TanStack Query puts the query into its "error" state
  if (error) throw new Error(error.message)

  // Database shape → UI shape, in one place
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    durationSeconds: row.duration_seconds,
    status: row.status,
    lineCount: row.transcript_segments[0]?.count ?? 0,
  }))
}
