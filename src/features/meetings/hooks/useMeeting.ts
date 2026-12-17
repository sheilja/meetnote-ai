import { useQuery } from '@tanstack/react-query'
import { getMeeting, AUDIO_URL_TTL_SECONDS } from '../api/getMeeting'

// One cache entry PER meeting: ['meeting', 'abc'], ['meeting', 'xyz'], ...
export const meetingQueryKey = (meetingId: string) => ['meeting', meetingId] as const

export function useMeeting(meetingId: string) {
  return useQuery({
    queryKey: meetingQueryKey(meetingId),
    queryFn: () => getMeeting(meetingId),
    // Each refetch creates a NEW signed audio URL → the <audio> src changes →
    // playback restarts. So keep the data "fresh" for most of the link's life
    // (50 of 60 minutes) and only refetch when the link is about to expire.
    staleTime: (AUDIO_URL_TTL_SECONDS - 10 * 60) * 1000,
  })
}
