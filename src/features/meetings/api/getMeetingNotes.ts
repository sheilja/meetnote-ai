import { ensureSession, supabase } from '@/lib/supabase'
import type { MeetingNotes } from '../lib/meetingNotesSchema'

// Notes as the APP uses them (camelCase) + when/which model made them
export interface SavedMeetingNotes extends MeetingNotes {
  model: string
  createdAt: string
}

// One row as it comes FROM the database (snake_case)
export interface MeetingNotesRow {
  summary: string
  key_points: MeetingNotes['keyPoints']
  decisions: MeetingNotes['decisions']
  action_items: MeetingNotes['actionItems']
  model: string
  created_at: string
}

// Written once, used by both read and save
export const MEETING_NOTES_COLUMNS =
  'summary, key_points, decisions, action_items, model, created_at'

// Database row → app shape
export function toSavedMeetingNotes(row: MeetingNotesRow): SavedMeetingNotes {
  return {
    summary: row.summary,
    keyPoints: row.key_points,
    decisions: row.decisions,
    actionItems: row.action_items,
    model: row.model,
    createdAt: row.created_at,
  }
}

/** Saved notes for one meeting, or null if none were generated yet. */
export async function getMeetingNotes(
  meetingId: string,
): Promise<SavedMeetingNotes | null> {
  await ensureSession()
  const { data, error } = await supabase
    .from('meeting_notes')
    .select(MEETING_NOTES_COLUMNS)
    .eq('meeting_id', meetingId)
    .maybeSingle()
    .returns<MeetingNotesRow | null>()

  if (error) throw new Error(error.message)

  return data ? toSavedMeetingNotes(data) : null
}