import { useEffect, useRef, useState } from 'react'
import { Pencil } from 'lucide-react'
import type { TranscriptSegment, TranscriptionStatus } from '../types'
import { getSpeakerColor, getSpeakerName } from '../lib/speakers'
import { formatTimestamp } from '../lib/formatTimestamp'

// STEP 1: what this component needs from its parent (RecordingSession)
interface LiveTranscriptProps {
  segments: TranscriptSegment[] // final lines from useDeepgramLive
  interimSegments?: TranscriptSegment[] // STEP 2: the current draft (may change)
  speakerNames: Record<number, string> // STEP 3: e.g. { 0: 'Sheilja', 1: 'Ahmed' }
  // STEP 4: from useDeepgramLive. Optional: a SAVED transcript has no live
  // connection, so no status badge (Phase 3, meeting detail page).
  status?: TranscriptionStatus
  heading?: string // Phase 3: 'Transcript' on the detail page
  // STEP 6: we don't own speakerNames, so we ASK the parent to change it
  onRenameSpeaker: (speaker: number, name: string) => void
  activeLineIndex?: number
  onSeek?: (time: number) => void
}

// STEP 4: status → label + colour. A lookup object instead of many if/else.
// Record<TranscriptionStatus, ...> forces us to handle EVERY status:
// add a new status to the type and TypeScript errors here until you add it.
const STATUS_BADGES: Record<
  TranscriptionStatus,
  { label: string; className: string } | null
> = {
  idle: null, // nothing to show
  connecting: { label: 'Connecting…', className: 'text-slate-400' },
  live: { label: '● Live', className: 'text-red-500' },
  closed: { label: 'Finished', className: 'text-emerald-600' },
  error: { label: 'Unavailable', className: 'text-amber-600' },
}

// A constant empty array, created ONCE. A default of `= []` would create a
// NEW array on every render, and the auto-scroll effect (which depends on
// interimSegments) would then run on every render.
const NO_SEGMENTS: TranscriptSegment[] = []

export function LiveTranscript({
  segments,
  interimSegments = NO_SEGMENTS, // default: no drafts (saved transcripts)
  speakerNames,
  status,
  heading = 'Live transcript',
  onRenameSpeaker,
  activeLineIndex = -1,
  onSeek
}: LiveTranscriptProps) {
  // STEP 2: finals first, then the draft at the bottom (it's the newest speech).
  // A NEW array — we never modify the props themselves.
  const allSegments = [...segments, ...interimSegments]
  const badge = status ? STATUS_BADGES[status] : null

  // STEP 6: every speaker heard so far, once each, in order: [0, 1, 2]
  // Set removes duplicates; sort so chips don't jump around.
  const speakers = [...new Set(allSegments.map((s) => s.speaker))].sort(
    (a, b) => a - b,
  )

  // STEP 5: a ref pointing at the real scrollable <div> in the DOM
  const scrollRef = useRef<HTMLDivElement>(null)

  // STEP 5: is the user currently at (or near) the bottom?
  // A ref, not state: changing it must NOT re-render (scroll fires very often).
  const isNearBottomRef = useRef(true)

  // STEP 5: runs on every scroll — remember whether the user is near the bottom
  const handleScroll = () => {
    const el = scrollRef.current
    if (!el) return

    // Total height − how far scrolled − visible height = pixels left below
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    isNearBottomRef.current = distanceFromBottom < 40 // 40px tolerance
  }

  // STEP 5: after new text renders, jump to the bottom —
  // but ONLY if the user was already there (not reading older lines)
  useEffect(() => {
    // Phase 3: a SAVED transcript (no status) should open at the TOP,
    // so only follow new text while there's a live session.
    if (!status) return

    const el = scrollRef.current
    if (el && isNearBottomRef.current) {
      el.scrollTop = el.scrollHeight
    }
  }, [segments, interimSegments, status])

  // PLAYBACK STEP 5: when a NEW line starts playing, scroll it into view
  useEffect(() => {
    // -1 = nothing playing (or the live screen) → don't scroll
    if (activeLineIndex < 0) return

    // The box, and the playing line inside it (marked with data-active)
    const box = scrollRef.current
    const line = box?.querySelector<HTMLElement>('[data-active="true"]')
    if (!box || !line) return // not on the page yet → nothing to scroll

    box.scrollTo({
      top: line.offsetTop - box.clientHeight / 3,
      behavior: 'smooth',
    })
  }, [activeLineIndex])

  return (
    <section className="mt-8 border-t border-slate-100 pt-6">
      {/* STEP 4: title on the left, status badge on the right */}
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">
          {heading}
        </h2>

        {badge && (
          <span
            className={`text-xs font-medium uppercase tracking-wider ${badge.className}`}
          >
            {badge.label}
          </span>
        )}
      </div>

      {/* STEP 6: one chip per speaker — click to rename */}
      {speakers.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Speakers:</span>
          {speakers.map((speaker) => (
            <SpeakerChip
              key={speaker}
              speaker={speaker}
              name={getSpeakerName(speaker, speakerNames)}
              onRename={onRenameSpeaker}
            />
          ))}
        </div>
      )}

      {/* STEP 5: ref connects scrollRef to this element; onScroll tracks position */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="relative max-h-80 overflow-y-auto rounded-xl bg-slate-50 p-4"
      >
        {/* STEP 4: empty state — tell the user what to expect */}
        {allSegments.length === 0 ? (
          <p className="text-sm text-slate-400">
            {!status
              ? 'No transcript was captured for this meeting.' // saved meeting
              : status === 'error'
                ? 'Live transcription is unavailable. Your audio is still being recorded.'
                : 'Start speaking. The transcript will appear here.'}
          </p>
        ) : (
          <ol className="space-y-1">
            {allSegments.map((segment, index) => {
              // STEP 3: show the speaker name only when the speaker CHANGES,
              // like a chat app — not on every line.
              const previous = allSegments[index - 1]
              const isNewSpeaker = previous?.speaker !== segment.speaker
              const isActive = index === activeLineIndex

              return (
                <li
                  key={segment.id}
                  data-active={isActive} // PLAYBACK STEP 5: lets the scroll effect find this line
                  className={`flex gap-3 ${isNewSpeaker ? 'pt-3' : ''} ${isActive ? 'bg-violet-100' : ''}`}
                >
                  {/* STEP 3: when this line was said (seconds → "01:05") */}
                  {onSeek ? (
                    <button
                      type="button"
                      onClick={() => onSeek(segment.start)}
                      aria-label={`Play from ${formatTimestamp(segment.start)}`}
                      className="w-12 shrink-0 self-start pt-0.5 text-left font-mono text-xs text-violet-600 hover:underline"
                    >
                      {formatTimestamp(segment.start)}
                    </button>) : (<span className="w-12 shrink-0 pt-0.5 font-mono text-xs text-slate-400">
                      {formatTimestamp(segment.start)}
                    </span>)}

                  <div className="min-w-0">
                    {/* STEP 3: speaker number → display name + colour */}
                    {isNewSpeaker && (
                      <p
                        className={`text-xs font-semibold ${getSpeakerColor(segment.speaker).text}`}
                      >
                        {getSpeakerName(segment.speaker, speakerNames)}
                      </p>
                    )}

                    {/* STEP 2: final = solid black, draft = grey italic */}
                    <p
                      className={`text-sm leading-6 ${segment.isFinal ? 'text-slate-800' : 'italic text-slate-400'
                        }`}
                    >
                      {segment.text}
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </div>
    </section>
  )
}

// ─────────────────────────────────────────────────────────────
// STEP 6: a small component for ONE speaker chip.
// Shows a button ("Speaker 1 ✎"); click → turns into a text input.
// Enter / click away = save, Escape = cancel.
// ─────────────────────────────────────────────────────────────
interface SpeakerChipProps {
  speaker: number
  name: string
  onRename: (speaker: number, name: string) => void
}

function SpeakerChip({ speaker, name, onRename }: SpeakerChipProps) {
  const [isEditing, setIsEditing] = useState(false)

  // What the user is typing. Local state: the rest of the app only
  // needs the FINAL name, not every keystroke.
  const [draft, setDraft] = useState(name)

  // Escape → blur → onBlur runs save(). This flag tells save() to skip.
  const cancelledRef = useRef(false)

  const color = getSpeakerColor(speaker)

  const save = () => {
    if (!cancelledRef.current) {
      const trimmed = draft.trim()
      // Ignore empty names and "no change"
      if (trimmed && trimmed !== name) onRename(speaker, trimmed)
    }
    cancelledRef.current = false
    setIsEditing(false)
  }

  if (isEditing) {
    return (
      <input
        autoFocus
        value={draft} // controlled input: React state is the source of truth
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save} // clicking away saves
        onKeyDown={(e) => {
          // blur() → triggers onBlur → save() : one save path for all cases
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') {
            cancelledRef.current = true
            e.currentTarget.blur()
          }
        }}
        aria-label={`Rename ${name}`}
        className="w-32 rounded-full border border-violet-300 px-3 py-1 text-xs outline-none focus:ring-2 focus:ring-violet-200"
      />
    )
  }

  return (
    <button
      type="button"
      title="Click to rename"
      onClick={() => {
        setDraft(name) // start from the CURRENT name each time
        setIsEditing(true)
      }}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${color.chip}`}
    >
      {name}
      <Pencil size={11} aria-hidden />
    </button>
  )
}
