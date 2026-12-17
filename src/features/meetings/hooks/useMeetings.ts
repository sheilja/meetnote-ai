import { useQuery } from '@tanstack/react-query'
import { getMeetings } from '../api/getMeetings'

// The cache "address" for the meetings list. Exported so other code
// (e.g. after saving) can say "this list is outdated, refetch it".
export const meetingsQueryKey = ['meetings'] as const

export function useMeetings() {
  return useQuery({
    queryKey: meetingsQueryKey, // WHERE in the cache this data lives
    queryFn: getMeetings, // HOW to fetch it when needed
  })
}
