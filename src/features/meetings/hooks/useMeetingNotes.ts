import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { TranscriptSegment } from '@/features/transcription/types'
import { getMeetingNotes } from '../api/getMeetingNotes'
import { generateMeetingNotes } from '../api/generateMeetingNotes'

export const meetingNotesQueryKey = (meetingId: string) =>
    ['meeting-notes', meetingId] as const

/** READ: saved notes for this meeting (null = not generated yet). */
export function useMeetingNotes(meetingId: string) {
    return useQuery({
        queryKey: meetingNotesQueryKey(meetingId),
        queryFn: () => getMeetingNotes(meetingId),
    })
}

interface GenerateArgs {
    segments: TranscriptSegment[]
    speakerNames: Record<number, string>
}

/** WRITE: call Gemini, save, then update the cache so the UI shows it at once. */
/** WRITE: call Gemini, save, then refetch the saved notes from Supabase. */
export function useGenerateMeetingNotes(meetingId: string) {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ segments, speakerNames }: GenerateArgs) =>
            generateMeetingNotes({ meetingId, segments, speakerNames }),
        // Mark the notes as out of date → useMeetingNotes fetches them again.
        // RETURN the promise: the mutation stays "pending" until the refetch is done,
        // so the button shows "Generating…" until the new notes are on screen.
        onSuccess: () =>
            queryClient.invalidateQueries({ queryKey: meetingNotesQueryKey(meetingId) }),
    })
}