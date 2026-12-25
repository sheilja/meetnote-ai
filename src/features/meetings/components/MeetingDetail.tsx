import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CalendarDays, Clock3, RotateCcw } from 'lucide-react'
import { LiveTranscript } from '@/features/transcription/components/LiveTranscript'
import { useMeeting, meetingQueryKey } from '../hooks/useMeeting'
import { updateSpeakerName } from '../api/updateSpeakerName'
import type { MeetingDetail as MeetingDetailData } from '../api/getMeeting'
import { useRef, useState } from 'react'
import { findActiveLineIndex } from '@/features/transcription/lib/findActiveLineIndex'
import { MeetingNotes } from './MeetingNotes'

interface MeetingDetailProps {
  meetingId: string
  onBack: () => void
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}m ${remainingSeconds}s`
}

export function MeetingDetail({ meetingId, onBack }: MeetingDetailProps) {
  const { data: meeting, isPending, isError, error, refetch } = useMeeting(meetingId)

  const [currentTime, setCurrentTime] = useState(0)
  const audioRef = useRef<HTMLAudioElement>(null)
  // True while we jump to the end of the file to discover its length
  const probingDurationRef = useRef(false)
  const activeLineIndex=meeting?findActiveLineIndex(meeting.segments,currentTime):-1
  const queryClient = useQueryClient()

  // Rename a speaker on a SAVED meeting — optimistic update:
  // 1) change the cached data right away (screen updates instantly)
  // 2) save to the database
  // 3) if that fails, refetch so the screen shows the real (old) name again
  const renameSpeaker = (speaker: number, name: string) => {
    const key = meetingQueryKey(meetingId)

    queryClient.setQueryData<MeetingDetailData>(key, (old) =>
      old ? { ...old, speakerNames: { ...old.speakerNames, [speaker]: name } } : old,
    )

    updateSpeakerName(meetingId, speaker, name).catch(() => {
      void queryClient.invalidateQueries({ queryKey: key })
    })
  }

  const seekTo = (time:number)=>{
    const audio=audioRef.current
    if(!audio) return
    audio.currentTime=time
    audio.play().catch(()=>{})
  }

  return (
    <div className="mx-auto max-w-3xl">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900"
      >
        <ArrowLeft size={16} aria-hidden />
        All recordings
      </button>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10">
        {isPending ? (
          /* LOADING */
          <div className="animate-pulse space-y-4" aria-busy="true">
            <div className="h-7 w-1/2 rounded bg-slate-100" />
            <div className="h-4 w-1/3 rounded bg-slate-100" />
            <div className="h-12 rounded bg-slate-100" />
            <span className="sr-only">Loading meeting…</span>
          </div>
        ) : isError ? (
          /* ERROR (e.g. deleted meeting, no access, offline) */
          <div className="py-10 text-center">
            <p className="font-medium text-slate-800">Couldn't load this meeting</p>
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
        ) : (
          /* DATA */
          <>
            <h1 className="text-2xl font-bold text-slate-900">{meeting.title}</h1>

            <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={15} aria-hidden />
                {new Date(meeting.createdAt).toLocaleString()}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock3 size={15} aria-hidden />
                {formatDuration(meeting.durationSeconds)}
              </span>
            </div>

            {/* The private file, played through its temporary signed link */}
            <div className="mt-6">
              {meeting.audioUrl ? (
                <audio
                  controls
                  ref={audioRef}
                  src={meeting.audioUrl}
                  className="w-full"
                  onLoadedMetadata={(e) => {
                    const audio = e.currentTarget
                    probingDurationRef.current = audio.duration === Infinity
                    if (probingDurationRef.current) audio.currentTime = 1e101
                  }}
                  onTimeUpdate={(e) => {
                    const audio = e.currentTarget
                    if (probingDurationRef.current) {
                      if (Number.isFinite(audio.duration)) {
                        probingDurationRef.current = false
                        audio.currentTime = 0
                      }
                      return 
                    }
                    setCurrentTime(audio.currentTime)
                  }}
                />
              ) : (
                <p className="text-sm text-slate-500">
                  The audio for this meeting isn't available.
                </p>
              )}
            </div>
            <MeetingNotes
              meetingId={meeting.id}
              segments={meeting.segments}
              speakerNames={meeting.speakerNames}
            />

            {/* The SAME component as the live transcript, reused */}
            <LiveTranscript
              heading="Transcript"
              segments={meeting.segments}
              speakerNames={meeting.speakerNames}
              onRenameSpeaker={renameSpeaker}
              activeLineIndex={activeLineIndex}
              onSeek={meeting.audioUrl?seekTo:undefined}
            />
          </>
        )}
      </div>
    </div>
  )
}
