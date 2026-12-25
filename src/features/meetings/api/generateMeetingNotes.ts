import { z } from 'zod'
import { getAuthHeader, supabase } from '@/lib/supabase'
import { getSpeakerName } from '@/features/transcription/lib/speakers'
import type { TranscriptSegment } from '@/features/transcription/types'
import { meetingNotesSchema } from '../lib/meetingNotesSchema'
import {
  MEETING_NOTES_COLUMNS,
  toSavedMeetingNotes,
  type MeetingNotesRow,
  type SavedMeetingNotes,
} from './getMeetingNotes'

// What our OWN server sends back. We check it anyway: never trust a network reply blindly.
const notesResponseSchema = z.object({
  notes: meetingNotesSchema,
  model: z.string(),
})

// Segments → "Sara: Let's ship on Friday.\nAli: Agreed."
// Uses the RENAMED speaker names, so the AI can write "owner: Ali" (not "Speaker 2").
function buildTranscriptText(
  segments: TranscriptSegment[],
  speakerNames: Record<number, string>,
) {
  return segments
    .map((segment) => `${getSpeakerName(segment.speaker, speakerNames)}: ${segment.text}`)
    .join('\n')
}

interface GenerateMeetingNotesInput {
  meetingId: string
  segments: TranscriptSegment[]
  speakerNames: Record<number, string>
}

export async function generateMeetingNotes({
  meetingId,
  segments,
  speakerNames,
}: GenerateMeetingNotesInput): Promise<SavedMeetingNotes> {
  const transcript = buildTranscriptText(segments, speakerNames)
  if (!transcript.trim()) {
    throw new Error('This meeting has no transcript to create notes from.')
  }

  // 1. Ask our server (which asks Gemini)
  const response = await fetch('/api/meeting-notes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await getAuthHeader()) },
    body: JSON.stringify({ transcript }),
  })
  const body: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    const message =
      body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
        ? body.error
        : 'Could not generate meeting notes.'
    throw new Error(message)
  }

  const { notes, model } = notesResponseSchema.parse(body)

  // 2. Save. Upsert = insert the first time, REPLACE when regenerating.
  const { data, error } = await supabase
    .from('meeting_notes')
    .upsert(
      {
        meeting_id: meetingId,
        summary: notes.summary,
        key_points: notes.keyPoints,
        decisions: notes.decisions,
        action_items: notes.actionItems,
        model,
        created_at: new Date().toISOString(), // "generated at" refreshes on regenerate
      },
      { onConflict: 'meeting_id' },
    )
    .select(MEETING_NOTES_COLUMNS) // give me back the saved row
    .single()
    .returns<MeetingNotesRow>()

  if (error) throw new Error(`Saving the notes failed: ${error.message}`)

  return toSavedMeetingNotes(data)
}