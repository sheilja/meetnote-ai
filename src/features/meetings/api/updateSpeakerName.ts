import { supabase } from '@/lib/supabase'

/**
 * Save a speaker's name for an already-saved meeting.
 * "Upsert" = INSERT if this speaker has no name yet, UPDATE if it has one.
 * onConflict names the primary key (meeting_id, speaker) that decides which.
 */
export async function updateSpeakerName(
  meetingId: string,
  speaker: number,
  displayName: string,
) {
  const { error } = await supabase
    .from('meeting_speakers')
    .upsert(
      { meeting_id: meetingId, speaker, display_name: displayName },
      { onConflict: 'meeting_id,speaker' },
    )

  if (error) throw new Error(`Renaming the speaker failed: ${error.message}`)
}
