import { ensureSession, supabase } from '@/lib/supabase'
import type { TranscriptSegment } from '@/features/transcription/types'
import { getAudioExtension, getBaseMimeType } from '../lib/audio'

export interface SaveMeetingInput {
  title: string
  durationSeconds: number
  audio: Blob
  segments: TranscriptSegment[] // FINAL lines only
  speakerNames: Record<number, string> // e.g. { 0: 'Sheilja' }
}

/**
 * Saves one finished recording:
 *   1. audio file      → Storage   recordings/<user_id>/<meeting_id>.<ext>
 *   2. meeting row     → meetings
 *   3. transcript      → transcript_segments
 *   4. speaker names   → meeting_speakers
 * If any step after the upload fails, everything is undone,
 * so we never leave a half-saved meeting behind.
 * Returns the new meeting's id.
 */
export async function saveMeeting(input: SaveMeetingInput): Promise<string> {
  // Who is saving? (the anonymous "ticket" from Step 2)
  const userId = await ensureSession()

  // Create the id HERE (not in the database) so we know the file path
  // BEFORE inserting the row. crypto.randomUUID() is built into browsers.
  const meetingId = crypto.randomUUID()

  const mimeType = getBaseMimeType(input.audio.type)
  // First folder = user id → matches the Storage RLS rule from Step 4
  const audioPath = `${userId}/${meetingId}.${getAudioExtension(mimeType)}`

  // ── 1) Upload the audio file ──────────────────────────────
  const { error: uploadError } = await supabase.storage
    .from('recordings')
    .upload(audioPath, input.audio, { contentType: mimeType })

  if (uploadError) {
    throw new Error(`Audio upload failed: ${uploadError.message}`)
  }

  try {
    // ── 2) The meeting row ──────────────────────────────────
    // No user_id sent: the database fills it in (default auth.uid())
    const { error: meetingError } = await supabase.from('meetings').insert({
      id: meetingId,
      title: input.title.trim().slice(0, 200) || 'Untitled meeting',
      duration_seconds: Math.max(0, Math.round(input.durationSeconds)),
      audio_path: audioPath,
      audio_mime_type: mimeType,
    })

    if (meetingError) throw new Error(meetingError.message)

    // ── 3) The transcript lines (ONE request for all of them) ──
    if (input.segments.length > 0) {
      const rows = input.segments.map((segment, position) => ({
        meeting_id: meetingId,
        position, // keeps the order: 0, 1, 2...
        speaker: segment.speaker,
        start_seconds: segment.start,
        end_seconds: segment.end,
        text: segment.text,
        words: segment.words,
      }))

      const { error } = await supabase.from('transcript_segments').insert(rows)
      if (error) throw new Error(error.message)
    }

    // ── 4) Speaker names (only the ones the user renamed) ──
    // Object.entries turns { 0: 'Sheilja' } into [['0', 'Sheilja']]
    const speakerRows = Object.entries(input.speakerNames).map(
      ([speaker, displayName]) => ({
        meeting_id: meetingId,
        speaker: Number(speaker), // object keys are always strings → back to number
        display_name: displayName,
      }),
    )

    if (speakerRows.length > 0) {
      const { error } = await supabase.from('meeting_speakers').insert(speakerRows)
      if (error) throw new Error(error.message)
    }

    return meetingId
  } catch (err) {
    // ── UNDO: remove what was already saved ─────────────────
    // Deleting the meeting also deletes its lines/names (on delete cascade).
    await supabase.from('meetings').delete().eq('id', meetingId)
    await supabase.storage.from('recordings').remove([audioPath])

    const reason = err instanceof Error ? err.message : 'Unknown error'
    throw new Error(`Saving the meeting failed: ${reason}`)
  }
}
