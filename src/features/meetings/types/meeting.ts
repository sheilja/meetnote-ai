
export type MeetingStatus = 'completed' | 'processing' | 'recording'

export interface Meeting {
  id: string
  title: string
  date: string
  duration: number // seconds
  status: MeetingStatus
  participants: string[]
  summary?: string
}
