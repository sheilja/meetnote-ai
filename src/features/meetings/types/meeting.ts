// Same values as the CHECK constraint on meetings.status in the database
export type MeetingStatus = 'processing' | 'completed' | 'failed'

// The shape the UI uses (camelCase). The database uses snake_case;
// api/getMeetings.ts converts between the two in ONE place.
export interface Meeting {
  id: string
  title: string
  createdAt: string // ISO date string, e.g. '2026-12-16T09:30:00Z'
  durationSeconds: number
  status: MeetingStatus
  lineCount: number // how many transcript lines
}
