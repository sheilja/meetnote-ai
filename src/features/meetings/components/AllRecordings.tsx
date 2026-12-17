import { useMemo, useState } from 'react'
import {
  Search,
  Clock3,
  CalendarDays,
  AudioLines,
  RotateCcw,
} from 'lucide-react'
import { useMeetings } from '../hooks/useMeetings'
import type { MeetingStatus } from '../types/meeting'

// Status → badge colour. Record<MeetingStatus, ...> = TypeScript makes us
// cover every status (same pattern as the transcript status badge).
const STATUS_STYLES: Record<MeetingStatus, string> = {
  completed: 'bg-emerald-50 text-emerald-700',
  processing: 'bg-amber-50 text-amber-700',
  failed: 'bg-red-50 text-red-700',
}

const GRID_COLUMNS = 'sm:grid-cols-[minmax(0,2fr)_1fr_1fr_120px]'

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}m ${remainingSeconds}s`
}

interface AllRecordingsProps {
  onOpenMeeting: (meetingId: string) => void // Step 7: open the detail page
}

export function AllRecordings({ onOpenMeeting }: AllRecordingsProps) {
  const [search, setSearch] = useState('')

  // PHASE 3: real data. TanStack Query gives us every state we need.
  const { data: meetings = [], isPending, isError, error, refetch } = useMeetings()

  // Search runs on the data we already have (no new request per keystroke)
  const recordings = useMemo(() => {
    const term = search.trim().toLowerCase()
    return meetings.filter((meeting) => meeting.title.toLowerCase().includes(term))
  }, [meetings, search])

  return (
    <div className="mx-auto max-w-6xl">
      <div>
        <span className="text-sm font-medium text-violet-600">YOUR LIBRARY</span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
          All recordings
        </h1>
        <p className="mt-2 text-slate-500">
          Access and manage your recorded conversations.
        </p>
      </div>

      <div className="relative mt-8 max-w-md">
        <Search
          size={18}
          aria-hidden
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search recordings..."
          aria-label="Search recordings"
          className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none focus:border-violet-400"
        />
      </div>

      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div
          className={`hidden gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:grid ${GRID_COLUMNS}`}
        >
          <span>Recording</span>
          <span>Date</span>
          <span>Duration</span>
          <span>Status</span>
        </div>

        {/* 1) LOADING — first fetch, no data yet → skeleton rows */}
        {isPending ? (
          <div className="divide-y divide-slate-100" aria-busy="true">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="flex animate-pulse items-center gap-3 px-5 py-4">
                <div className="h-10 w-10 rounded-xl bg-slate-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-1/3 rounded bg-slate-100" />
                  <div className="h-3 w-1/5 rounded bg-slate-100" />
                </div>
              </div>
            ))}
            <span className="sr-only">Loading recordings…</span>
          </div>
        ) : isError ? (
          /* 2) ERROR — show why + a way out */
          <div className="px-5 py-16 text-center">
            <p className="font-medium text-slate-800">Couldn't load your recordings</p>
            <p className="mt-1 text-sm text-slate-500">{error.message}</p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700"
            >
              <RotateCcw size={15} aria-hidden />
              Try again
            </button>
          </div>
        ) : recordings.length > 0 ? (
          /* 3) DATA */
          <ul className="divide-y divide-slate-100">
            {recordings.map((meeting) => (
              <li key={meeting.id}>
                {/* A real <button>: clickable, focusable with Tab, Enter/Space work */}
                <button
                  type="button"
                  onClick={() => onOpenMeeting(meeting.id)}
                  className={`grid w-full gap-3 px-5 py-4 text-left transition hover:bg-slate-50 focus-visible:bg-violet-50 focus-visible:outline-none sm:items-center sm:gap-4 ${GRID_COLUMNS}`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                      <AudioLines size={20} aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {meeting.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {meeting.lineCount === 0
                          ? 'No transcript'
                          : `${meeting.lineCount} transcript lines`}
                      </p>
                    </div>
                  </div>
  
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <CalendarDays size={15} className="sm:hidden" aria-hidden />
                    {new Date(meeting.createdAt).toLocaleDateString()}
                  </div>
  
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Clock3 size={15} className="sm:hidden" aria-hidden />
                    {formatDuration(meeting.durationSeconds)}
                  </div>
  
                  <div>
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${STATUS_STYLES[meeting.status]}`}
                    >
                      {meeting.status}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          /* 4) EMPTY — two different reasons, two different messages */
          <div className="px-5 py-16 text-center">
            <AudioLines className="mx-auto text-slate-300" size={32} aria-hidden />
            {meetings.length === 0 ? (
              <>
                <p className="mt-3 font-medium text-slate-800">No recordings yet</p>
                <p className="mt-1 text-sm text-slate-500">
                  Start your first recording. It will appear here once saved.
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 font-medium text-slate-800">No recordings found</p>
                <p className="mt-1 text-sm text-slate-500">Try another search term.</p>
              </>
            )}
          </div>
        )}
      </div>

      {/* Honest about Option A (anonymous users) */}
      <p className="mt-4 text-xs text-slate-400">
        Your recordings are saved for this browser.
      </p>
    </div>
  )
}
