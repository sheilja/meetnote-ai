import { ensureSession, supabase } from '@/lib/supabase'
import type { TranscriptSegment, TranscriptWord } from '@/features/transcription/types'
import type { MeetingStatus } from '../types/meeting'

// How long the temporary audio link works (seconds)
export const AUDIO_URL_TTL_SECONDS = 60 * 60 // 1 hour

export interface MeetingDetail {
  id: string
  title: string
  createdAt: string
  durationSeconds: number
  status: MeetingStatus
  audioUrl: string | null // temporary signed link, or null if unavailable
  segments: TranscriptSegment[]
  speakerNames: Record<number, string>
}

// One row as it comes FROM the database, with its related rows nested inside
interface MeetingDetailRow {
  id: string
  title: string
  created_at: string
  duration_seconds: number
  status: MeetingStatus
  audio_path: string | null
  transcript_segments: {
    id: string
    position: number
    speaker: number
    start_seconds: number
    end_seconds: number
    text: string
    words: TranscriptWord[]
  }[]
  meeting_speakers: { speaker: number; display_name: string }[]
}

/**
 * One meeting with everything the detail page needs, in ONE query:
 * the meeting + its transcript lines + its speaker names (joined via meeting_id),
 * plus a temporary link to play the private audio file.
 */
export async function getMeeting(meetingId: string): Promise<MeetingDetail> {
  await ensureSession()

  const { data, error } = await supabase
    .from('meetings')
    .select(
      `id, title, created_at, duration_seconds, status, audio_path,
       transcript_segments ( id, position, speaker, start_seconds, end_seconds, text, words ),
       meeting_speakers ( speaker, display_name )`,
    )
    .eq('id', meetingId)
    // Sort the NESTED lines by position (SQL has no default order)
    .order('position', { referencedTable: 'transcript_segments', ascending: true })
    .single() // exactly one row expected → an object, not an array
    .returns<MeetingDetailRow>()

  if (error) throw new Error(error.message)

  // The bucket is PRIVATE → ask for a link that expires (like the Deepgram token).
  // If this fails we still show the transcript; only the player is missing.
  let audioUrl: string | null = null
  if (data.audio_path) {
    const { data: signed } = await supabase.storage
      .from('recordings')
      .createSignedUrl(data.audio_path, AUDIO_URL_TTL_SECONDS)
    audioUrl = signed?.signedUrl ?? null
  }

  return {
    id: data.id,
    title: data.title,
    createdAt: data.created_at,
    durationSeconds: data.duration_seconds,
    status: data.status,
    audioUrl,
    // Database lines → the SAME TranscriptSegment shape the live transcript uses,
    // so the same component can display both.
    segments: data.transcript_segments.map((row) => ({
      id: row.id,
      speaker: row.speaker,
      start: row.start_seconds,
      end: row.end_seconds,
      text: row.text,
      isFinal: true, // saved lines are always final
      words: row.words,
    })),
    // [{ speaker: 0, display_name: 'Sheilja' }] → { 0: 'Sheilja' }
    speakerNames: Object.fromEntries(
      data.meeting_speakers.map((row) => [row.speaker, row.display_name]),
    ),
  }
}
