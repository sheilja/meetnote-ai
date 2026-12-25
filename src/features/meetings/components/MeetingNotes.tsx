import { LoaderCircle, RotateCcw, Sparkles } from 'lucide-react'
import type { TranscriptSegment } from '@/features/transcription/types'
import { useGenerateMeetingNotes, useMeetingNotes } from '../hooks/useMeetingNotes'

interface MeetingNotesProps {
  meetingId: string
  segments: TranscriptSegment[]
  speakerNames: Record<number, string>
}

export function MeetingNotes({ meetingId, segments, speakerNames }: MeetingNotesProps) {
  const notesQuery = useMeetingNotes(meetingId)          // READ saved notes
  const generate = useGenerateMeetingNotes(meetingId)    // WRITE (on click)

  const notes = notesQuery.data   // SavedMeetingNotes | null | undefined
  const hasTranscript = segments.length > 0

  const handleGenerate = () => {
    generate.mutate({ segments, speakerNames })
  }

  return (
    <section
      aria-labelledby="meeting-notes-heading"
      className="mt-8 rounded-xl border border-violet-100 bg-violet-50/40 p-5"
    >
      {/* HEADER: title + button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="meeting-notes-heading"
          className="inline-flex items-center gap-2 text-lg font-semibold text-slate-900"
        >
          <Sparkles size={18} className="text-violet-600" aria-hidden />
          AI notes
        </h2>

        {/* Only show the button once we KNOW whether notes exist */}
        {notesQuery.isSuccess && hasTranscript && (
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generate.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {generate.isPending ? (
              <LoaderCircle size={15} className="animate-spin" aria-hidden />
            ) : notes ? (
              <RotateCcw size={15} aria-hidden />
            ) : (
              <Sparkles size={15} aria-hidden />
            )}
            {generate.isPending ? 'Generating…' : notes ? 'Regenerate' : 'Generate notes'}
          </button>
        )}
      </div>

      {/* Screen readers hear progress without seeing the spinner */}
      <div role="status" aria-live="polite" className="sr-only">
        {generate.isPending
          ? 'Generating meeting notes…'
          : generate.isSuccess
            ? 'Meeting notes are ready.'
            : ''}
      </div>

      {/* Generate failed (rate limit, timeout, offline…) */}
      {generate.isError && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {generate.error.message}
        </p>
      )}

      <div className="mt-4">
        {notesQuery.isPending ? (
          /* 1. LOADING */
          <div className="animate-pulse space-y-2" aria-busy="true">
            <div className="h-4 w-3/4 rounded bg-violet-100" />
            <div className="h-4 w-1/2 rounded bg-violet-100" />
            <span className="sr-only">Loading notes…</span>
          </div>
        ) : notesQuery.isError ? (
          /* 2. LOAD FAILED */
          <div className="text-sm text-slate-600">
            <p>Couldn't load the notes: {notesQuery.error.message}</p>
            <button
              type="button"
              onClick={() => void notesQuery.refetch()}
              className="mt-2 font-semibold text-violet-700 hover:underline"
            >
              Try again
            </button>
          </div>
        ) : !notes ? (
          /* 3. NO NOTES YET */
          <p className="text-sm text-slate-500">
            {hasTranscript
              ? 'Get a summary, key points, decisions and action items from this transcript.'
              : 'There is no transcript, so notes can’t be created for this meeting.'}
          </p>
        ) : (
          /* 5. NOTES (faded while regenerating) */
          <div className={`space-y-5 ${generate.isPending ? 'opacity-50' : ''}`}>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Summary</h3>
              <p className="mt-1 text-sm leading-6 text-slate-700">{notes.summary}</p>
            </div>

            <NotesList title="Key points" items={notes.keyPoints} empty="No key points." />
            <NotesList title="Decisions" items={notes.decisions} empty="No decisions were made." />

            <div>
              <h3 className="text-sm font-semibold text-slate-900">Action items</h3>
              {notes.actionItems.length === 0 ? (
                <p className="mt-1 text-sm text-slate-500">No action items.</p>
              ) : (
                <ul className="mt-1 space-y-1.5">
                  {notes.actionItems.map((item, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm text-slate-700">
                      <span aria-hidden className="mt-0.5">☐</span>
                      <span className="flex-1">{item.task}</span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                        {item.owner ?? 'Unassigned'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <p className="text-xs text-slate-400">
              Generated {new Date(notes.createdAt).toLocaleString()} · {notes.model} · AI can
              make mistakes, so check important details.
            </p>
          </div>
        )}
      </div>
    </section>
  )
}

/* Small helper: a titled bullet list with an empty message */
interface NotesListProps {
  title: string
  items: string[]
  empty: string
}

function NotesList({ title, items, empty }: NotesListProps) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-1 text-sm text-slate-500">{empty}</p>
      ) : (
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-700">
          {items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  )
}