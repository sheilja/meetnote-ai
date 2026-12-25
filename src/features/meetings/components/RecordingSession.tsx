
import { useEffect, useRef, useState } from 'react'
import {
  Mic,
  Pause,
  Play,
  Square,
  ShieldCheck,
  Lock,
  Download,
  ArrowLeft,
  AudioLines,
  LoaderCircle,
  CircleCheck,
  RotateCcw,
} from 'lucide-react'
import { useDeepgramLive } from '@/features/transcription/hooks/useDeepgramLive'
import { LiveTranscript } from '@/features/transcription/components/LiveTranscript'
import { getAudioExtension } from '../lib/audio'
import { useQueryClient } from '@tanstack/react-query'
import { saveMeeting } from '../api/saveMeeting'
import { meetingsQueryKey } from '../hooks/useMeetings'
import { updateSpeakerName } from '../api/updateSpeakerName'

// PHASE 3: where the save is up to (drives the status message in the UI)
type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

// After Stop, wait at most this long for Deepgram's last lines before saving
const TRANSCRIPT_WAIT_MS = 5000

interface RecordingSessionProps {
  title: string
  onBack: () => void
}

export function RecordingSession({
  title,
  onBack,
}: RecordingSessionProps) {
  const [isRecording, setIsRecording] = useState(false)
  const [isPaused, setIsPaused] = useState(false)
  const [isSecret, setIsSecret] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const [recordedUrl, setRecordedUrl] = useState('')

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])

  // The real format the browser recorded in (Chrome: audio/webm, Safari: audio/mp4).
  // A ref: only needed when downloading, never shown on screen.
  const recordedMimeTypeRef = useRef('audio/webm')

  // STEP 2: live transcription (token, WebSocket, results — all inside the hook)
  const transcription = useDeepgramLive()

  // STEP 2: custom speaker names, e.g. { 0: 'Sheilja', 1: 'Ahmed' }.
  // Lives HERE (not in LiveTranscript) because Phase 3 will save it to the
  // database and Phase 4 will give real names to the AI summary.
  const [speakerNames, setSpeakerNames] = useState<Record<number, string>>({})

  // ── PHASE 3: saving ───────────────────────────────────────
  // The finished audio file (set in recorder.onstop). State, not a ref:
  // the save effect below must RE-RUN when it appears.
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [saveError, setSaveError] = useState('')
  // Set once saved → later speaker renames go straight to the database
  const [savedMeetingId, setSavedMeetingId] = useState<string | null>(null)
  // Safety net: true if Deepgram didn't finish within TRANSCRIPT_WAIT_MS
  const [transcriptWaitOver, setTranscriptWaitOver] = useState(false)

  // STEP 6: access to the TanStack Query cache (to refresh All Recordings)
  const queryClient = useQueryClient()

  // STEP 2: called by LiveTranscript → SpeakerChip when the user saves a name
  const renameSpeaker = (speaker: number, name: string) => {
    // Functional update + new object: keep other names, replace just this one
    setSpeakerNames((previous) => ({ ...previous, [speaker]: name }))

    // PHASE 3: already saved? Update the database too.
    // "Optimistic": the screen updates instantly, the request runs after.
    if (savedMeetingId) {
      updateSpeakerName(savedMeetingId, speaker, name).catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Renaming failed.')
      })
    }
  }

  // PHASE 3: save the recording (also used by the Retry button)
  const saveRecording = async () => {
    if (!recordedBlob) return

    setSaveStatus('saving')
    setSaveError('')

    try {
      const meetingId = await saveMeeting({
        title,
        durationSeconds: elapsed,
        audio: recordedBlob,
        segments: transcription.segments, // FINAL lines only (drafts are cleared)
        speakerNames,
      })

      setSavedMeetingId(meetingId)
      setSaveStatus('saved')

      // STEP 6: "the meetings list in the cache is outdated" → All Recordings
      // refetches, so the new meeting appears without a page refresh.
      void queryClient.invalidateQueries({ queryKey: meetingsQueryKey })
    } catch (err) {
      setSaveStatus('error')
      setSaveError(err instanceof Error ? err.message : 'Saving failed.')
    }
  }

  // PHASE 3: is Deepgram done sending text? (not live, not still connecting)
  const isTranscriptDone =
    transcription.status !== 'live' && transcription.status !== 'connecting'

  // PHASE 3: start the 5-second safety timer once the audio is ready
  useEffect(() => {
    if (!recordedBlob) return

    const timer = window.setTimeout(
      () => setTranscriptWaitOver(true),
      TRANSCRIPT_WAIT_MS,
    )
    return () => window.clearTimeout(timer)
  }, [recordedBlob])

  // PHASE 3: AUTO-SAVE — runs when all three are true:
  //   audio is ready  +  not saved yet  +  transcript finished (or waited 5s)
  useEffect(() => {
    if (
      recordedBlob &&
      saveStatus === 'idle' &&
      (isTranscriptDone || transcriptWaitOver)
    ) {
      void saveRecording() // `void` = we don't await here; errors are handled inside
    }
    // saveRecording is intentionally not a dependency: we only want to
    // re-check when one of these three conditions changes.
  }, [recordedBlob, saveStatus, isTranscriptDone, transcriptWaitOver])

  useEffect(() => {
    if (!isRecording || isPaused) return

    const interval = window.setInterval(() => {
      setElapsed((previous) => previous + 1)
    }, 1000)

    return () => window.clearInterval(interval)
  }, [isRecording, isPaused])

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop())

      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl)
      }
    }
  }, [recordedUrl])

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const remainingSeconds = seconds % 60

    return [hours, minutes, remainingSeconds]
      .map((value) => String(value).padStart(2, '0'))
      .join(':')
  }

  const startRecording = async () => {
    // TODO: write your own
    try {
      setError('')

      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        throw new Error(
          'Audio recording is not supported in this browser. Please use a recent version of Chrome, Edge or Firefox.',
        )
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true, // removes speaker echo (laptop speakers → mic)
          noiseSuppression: true, // reduces fan / keyboard / AC noise
        },
      })

      // STEP 1 (bug fix): remember the stream so stopRecording() and the
      // unmount cleanup can turn the microphone OFF later.
      streamRef.current = stream
      chunksRef.current = []

      // STEP 3: open the Deepgram pipe BEFORE the recorder starts, so the
      // first audio chunk (with the WebM header) isn't lost.
      // If it fails, we still record audio — transcription is a bonus,
      // the recording is the important part.
      try {
        await transcription.connect()
      } catch (err) {
        const reason =
          err instanceof Error ? err.message : 'Live transcription is unavailable.'
        setError(`${reason} Recording audio only.`)
      }

      const mimeType = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
      ].find((type) => MediaRecorder.isTypeSupported(type))

      const recorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined,
      )

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data) // 1) keep for the saved file
          transcription.sendAudio(event.data) // 2) STEP 4: stream to Deepgram
        }
      }

      recorder.onstop = () => {
        // STEP 5: the LAST chunk has already been sent (ondataavailable fires
        // before onstop) → now tell Deepgram "no more audio, send the rest".
        transcription.finish()

        const mimeType = recorder.mimeType || 'audio/webm'
        recordedMimeTypeRef.current = mimeType // remember it for the download name

        const blob = new Blob(chunksRef.current, { type: mimeType })

        if (blob.size > 0) {
          const url = URL.createObjectURL(blob)
          setRecordedUrl(url)
          setRecordedBlob(blob) // PHASE 3: triggers the auto-save effect
        }
      }

      recorder.onerror = () => {
        setError('Something went wrong while recording audio.')
      }

      recorderRef.current = recorder
      // STEP 4: a chunk every 250ms (was 1000ms) → text appears faster
      recorder.start(250)

      setElapsed(0)
      setIsPaused(false)
      setIsSecret(false)
      setIsRecording(true)
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to access your microphone.'

      setError(message)
    }
  }

  const pauseRecording = () => {
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.pause()
      setIsPaused(true)
    }
  }

  const resumeRecording = () => {
    if (recorderRef.current?.state === 'paused') {
      recorderRef.current.resume()
      setIsPaused(false)
    }
  }

  const toggleSecretMode = () => {
    const recorder = recorderRef.current

    if (!recorder || isPaused) return

    if (isSecret) {
      if (recorder.state === 'paused') {
        recorder.resume()
      }
      setIsSecret(false)
    } else {
      if (recorder.state === 'recording') {
        recorder.pause()
      }
      setIsSecret(true)
    }
  }

  const stopRecording = () => {
    const recorder = recorderRef.current

    if (!recorder) return

    if (recorder.state !== 'inactive') {
      recorder.stop()
    }

    streamRef.current?.getTracks().forEach((track) => track.stop())

    setIsRecording(false)
    setIsPaused(false)
    setIsSecret(false)
    recorderRef.current = null
    streamRef.current = null
  }

  const downloadRecording = () => {
    if (!recordedUrl) return

    const link = document.createElement('a')
    link.href = recordedUrl
    const fileName = title.trim().replace(/[^a-z0-9-_]+/gi, '-') || 'meeting'
    link.download = `${fileName}.${getAudioExtension(recordedMimeTypeRef.current)}`
    link.click()
  }

  return (
    <div className="mx-auto max-w-3xl">
      <button
        onClick={onBack}
        // PHASE 3: don't leave mid-save (the upload would be cut short)
        disabled={isRecording || saveStatus === 'saving'}
        className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 disabled:opacity-40"
      >
        <ArrowLeft size={16} />
        Back
      </button>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
            <AudioLines size={28} />
          </div>

          <h1 className="mt-5 text-2xl font-bold text-slate-900">
            {title}
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            {isSecret
              ? 'Secret Mode is active. Audio is not being recorded.'
              : isPaused
                ? 'Recording is paused.'
                : isRecording
                  ? 'Your conversation is being recorded.'
                  : recordedUrl
                    ? 'Your recording is ready.'
                    : 'Your recording session is ready to start.'}
          </p>
        </div>

        <div className="my-10 text-center">
          <p className="font-mono text-5xl font-semibold tracking-wider text-slate-900 sm:text-6xl">
            {formatTime(elapsed)}
          </p>

          <div className="mt-5 flex items-center justify-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isSecret
                  ? 'bg-amber-500'
                  : isRecording && !isPaused
                    ? 'animate-pulse bg-red-500'
                    : isPaused
                      ? 'bg-amber-500'
                      : recordedUrl
                        ? 'bg-emerald-500'
                        : 'bg-slate-300'
              }`}
            />
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {isSecret
                ? 'Secret mode'
                : isPaused
                  ? 'Paused'
                  : isRecording
                    ? 'Recording'
                    : recordedUrl
                      ? 'Completed'
                      : 'Ready'}
            </span>
          </div>
        </div>

        <div className="flex h-16 items-center justify-center gap-1.5 overflow-hidden">
          {Array.from({ length: 35 }, (_, index) => (
            <div
              key={index}
              className={`w-1.5 rounded-full ${
                isSecret
                  ? 'bg-amber-200'
                  : isRecording && !isPaused
                    ? 'bg-violet-400'
                    : 'bg-slate-200'
              }`}
              style={{
                height: `${12 + ((index * 17 + 13) % 38)}px`,
              }}
            />
          ))}
        </div>

        {/* STEP 6: show while recording, and keep it after Stop if there's text */}
        {(isRecording || transcription.segments.length > 0) && (
          <LiveTranscript
            segments={transcription.segments}
            interimSegments={transcription.interimSegments}
            speakerNames={speakerNames}
            onRenameSpeaker={renameSpeaker}
            status={transcription.status}
          />
        )}

        {error && (
          <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
          {!isRecording && !recordedUrl && (
            <button
              onClick={startRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-7 py-3.5 text-sm font-semibold text-white hover:bg-violet-700"
            >
              <Mic size={18} />
              Start recording
            </button>
          )}

          {isRecording && !isPaused && !isSecret && (
            <button
              onClick={pauseRecording}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Pause size={17} />
              Pause
            </button>
          )}

          {isRecording && isPaused && (
            <button
              onClick={resumeRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-700"
            >
              <Play size={17} />
              Resume
            </button>
          )}

          {isRecording && (
            <>
              <button
                onClick={toggleSecretMode}
                disabled={isPaused}
                className={`inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  isSecret
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Lock size={17} />
                {isSecret ? 'End Secret Mode' : 'Secret Mode'}
              </button>

              <button
                onClick={stopRecording}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-700"
              >
                <Square size={16} />
                Stop
              </button>
            </>
          )}

          {recordedUrl && (
            <button
              onClick={downloadRecording}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-700"
            >
              <Download size={17} />
              Download recording
            </button>
          )}
        </div>

        {isRecording && (
          <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-start gap-3">
              <ShieldCheck size={19} className="mt-0.5 shrink-0 text-emerald-600" />
              <div>
                <p className="text-sm font-medium text-slate-800">
                  Recording privacy
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Secret Mode pauses both recording and live transcription.
                  Nothing said while it's on is saved or sent for
                  transcription. The timer keeps running, and your microphone
                  stays connected so you can resume instantly.
                </p>
              </div>
            </div>
          </div>
        )}

        {recordedUrl && (
          <div className="mt-8 border-t border-slate-100 pt-6">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">
              Recording preview
            </h2>
            <audio controls src={recordedUrl} className="w-full" />

            {/* PHASE 3: save status. role="status" → screen readers announce changes */}
            <div role="status" className="mt-3 text-sm">
              {saveStatus === 'idle' && (
                <p className="inline-flex items-center gap-2 text-slate-500">
                  <LoaderCircle size={15} className="animate-spin" aria-hidden />
                  Finishing transcript…
                </p>
              )}

              {saveStatus === 'saving' && (
                <p className="inline-flex items-center gap-2 text-slate-500">
                  <LoaderCircle size={15} className="animate-spin" aria-hidden />
                  Saving to All Recordings…
                </p>
              )}

              {saveStatus === 'saved' && (
                <p className="inline-flex items-center gap-2 text-emerald-700">
                  <CircleCheck size={15} aria-hidden />
                  Saved to All Recordings
                </p>
              )}

              {saveStatus === 'error' && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">
                  <p>{saveError}</p>
                  <p className="mt-1 text-xs">
                    Your recording is still here. Try again, or download it to
                    keep a copy.
                  </p>
                  <button
                    type="button"
                    onClick={() => void saveRecording()}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
                  >
                    <RotateCcw size={13} aria-hidden />
                    Retry
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
