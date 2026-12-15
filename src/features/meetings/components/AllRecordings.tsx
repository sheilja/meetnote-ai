
import { useMemo, useState } from 'react'
import { Search, Clock3, CalendarDays, AudioLines } from 'lucide-react'
import { mockMeetings } from '../data/mockMeetings'

export function AllRecordings() {
  const [search, setSearch] = useState('')

  const recordings = useMemo(() => {
    return mockMeetings.filter((meeting) =>
      meeting.title.toLowerCase().includes(search.toLowerCase()),
    )
  }, [search])

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60

    return `${minutes}m ${remainingSeconds}s`
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div>
        <span className="text-sm font-medium text-violet-600">
          YOUR LIBRARY
        </span>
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
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search recordings..."
          className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none focus:border-violet-400"
        />
      </div>

      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="hidden grid-cols-[minmax(0,2fr)_1fr_1fr_120px] gap-4 border-b border-slate-100 bg-slate-50 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:grid">
          <span>Recording</span>
          <span>Date</span>
          <span>Duration</span>
          <span>Status</span>
        </div>

        {recordings.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {recordings.map((meeting) => (
              <div
                key={meeting.id}
                className="grid gap-3 px-5 py-4 transition hover:bg-slate-50 sm:grid-cols-[minmax(0,2fr)_1fr_1fr_120px] sm:items-center sm:gap-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                    <AudioLines size={20} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {meeting.title}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {meeting.participants.length} participants
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <CalendarDays size={15} className="sm:hidden" />
                  {new Date(meeting.date).toLocaleDateString()}
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Clock3 size={15} className="sm:hidden" />
                  {formatDuration(meeting.duration)}
                </div>

                <div>
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                      meeting.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-700'
                        : meeting.status === 'processing'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {meeting.status.charAt(0).toUpperCase() +
                      meeting.status.slice(1)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="px-5 py-16 text-center">
            <AudioLines className="mx-auto text-slate-300" size={32} />
            <p className="mt-3 font-medium text-slate-800">
              No recordings found
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Try another search term.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
