
import type { Meeting } from '../types/meeting'

export const mockMeetings: Meeting[] = [
  {
    id: '1',
    title: 'Product Design Discussion',
    date: '2026-12-05T10:00:00',
    duration: 3600,
    status: 'completed',
    participants: ['Alex', 'Sarah', 'John'],
    summary: 'Discussed the upcoming product redesign.',
  },
  {
    id: '2',
    title: 'Weekly Team Sync',
    date: '2026-12-04T14:30:00',
    duration: 2700,
    status: 'completed',
    participants: ['Sarah', 'Mike'],
    summary: 'Reviewed sprint progress and blockers.',
  },
  {
    id: '3',
    title: 'Client Requirements Meeting',
    date: '2026-12-03T11:00:00',
    duration: 1800,
    status: 'processing',
    participants: ['Alex'],
  },
]
