import { useCallback, useEffect, useRef, useState } from 'react'
import { getAuthHeader } from '@/lib/supabase'
import { groupWordsIntoSegments } from '../lib/groupWordsIntoSegments'
import type {
  DeepgramResultsMessage,
  TranscriptSegment,
  TranscriptionStatus,
} from '../types'

// STEP 3: the Deepgram "listen" address + our settings as query parameters.
// wss:// = encrypted WebSocket (like https:// for normal requests)
const DEEPGRAM_URL =
  'wss://api.deepgram.com/v1/listen?' +
  new URLSearchParams({
    model: 'nova-3', // Deepgram's speech model
    language: 'en',
    diarize: 'true', // ← speaker identification (speaker 0, 1, 2...)
    smart_format: 'true', // punctuation, numbers, dates
    interim_results: 'true', // STEP 6: also send drafts (is_final: false) while people talk
  }).toString()

// STEP 7: Deepgram closes the socket after ~10s without audio.
// Send a tiny "I'm still here" message every 5s (half of 10s = safe margin).
const KEEP_ALIVE_MS = 5000

export function useDeepgramLive() {
  // 'idle' → 'connecting' → 'live' → 'closed'  (or 'error')
  const [status, setStatus] = useState<TranscriptionStatus>('idle')

  // STEP 5: the transcript lines shown on screen → useState (UI needs them)
  const [segments, setSegments] = useState<TranscriptSegment[]>([])

  // STEP 6: the current draft (may still change) → kept SEPARATE from final text
  const [interimSegments, setInterimSegments] = useState<TranscriptSegment[]>([])

  // STEP 9: a human-readable message the UI can show ('' = no error)
  const [error, setError] = useState('')

  // STEP 3: the open socket lives in a ref, not in state.
  // Changing a ref does NOT re-render the component.
  const socketRef = useRef<WebSocket | null>(null)

  // STEP 7: the timer id from setInterval → a ref (UI never shows it)
  const keepAliveRef = useRef<number | null>(null)

  // STEP 7: stop the KeepAlive timer (safe to call even if none is running)
  const clearKeepAlive = () => {
    if (keepAliveRef.current !== null) {
      window.clearInterval(keepAliveRef.current)
      keepAliveRef.current = null
    }
  }

  const connect = useCallback(async () => {
    setStatus('connecting')
    setError('') // STEP 9: clear the error from a previous attempt
    setSegments([]) // new recording → start with an empty transcript
    setInterimSegments([])
    clearKeepAlive() // never leave an old timer running from a previous recording

    // STEP 2: get a short-lived token from OUR server (the "ticket")
    let access_token: string
    let limitReached = false

    try {
      // fetch() THROWS only when the request can't be made at all
      // (offline, DNS failure, server not running, CORS...).
      const response = await fetch('/api/deepgram-token', {
        method: 'POST',
        headers: await getAuthHeader(), // proves to our server who is asking
      })

      // fetch() does NOT throw on 404 / 500 → check it ourselves
      if (!response.ok) {
        limitReached = response.status === 429 // our server's daily limit
        throw new Error('Could not get a transcription token.')
      }

      const data = (await response.json()) as { access_token: string }
      access_token = data.access_token
    } catch (err) {
      // ONE place handles every token failure: offline, 404, 500, bad JSON
      const message =
        err instanceof TypeError // fetch's network failures are TypeErrors
          ? 'No internet connection. Live transcription is unavailable.'
          : limitReached
            ? 'You have reached the daily live transcription limit.'
            : 'Could not get a transcription token.'

      setStatus('error') // fixes: status stuck on 'connecting' when offline
      setError(message) // STEP 9: for the UI
      throw new Error(message) // for the caller (RecordingSession's try/catch)
    }

    // STEP 3: open the pipe. The token goes in the WebSocket "subprotocol"
    // because browsers don't allow custom headers on WebSockets.
    const socket = new WebSocket(DEEPGRAM_URL, ['bearer', access_token])
    socketRef.current = socket

    // STEP 5: Deepgram pushes a message whenever it has text ready.
    socket.onmessage = (event: MessageEvent<string>) => {
      // Messages arrive as JSON text → turn into a JS object
      const message = JSON.parse(event.data) as { type: string }

      // Deepgram also sends other message types (Metadata, SpeechStarted...).
      // We only care about transcript results.
      if (message.type !== 'Results') return

      const result = message as DeepgramResultsMessage

      // alternatives[0] = Deepgram's best guess. Each word has
      // text, start/end time (seconds) and speaker number.
      const words = result.channel.alternatives[0]?.words ?? []

      // STEP 6: drafts and finals are handled differently
      if (result.is_final) {
        // FINAL → locked text. APPEND it to the transcript.
        if (words.length > 0) {
          // [hello(0), everyone(0), hi(1)] → ["Speaker 0: hello everyone", "Speaker 1: hi"]
          const newSegments = groupWordsIntoSegments(words, true)

          // Functional update: always appends to the LATEST list (no stale closure)
          setSegments((previous) => [...previous, ...newSegments])
        }

        // The draft for this audio is now replaced by the final → clear it.
        // (Done even when words is empty, so a leftover draft never sticks.)
        setInterimSegments([])
      } else {
        // DRAFT → a newer version of the same words. REPLACE the old draft.
        setInterimSegments(groupWordsIntoSegments(words, false))
      }
    }

    // STEP 8: runs whenever the pipe closes — normal finish, Deepgram timeout,
    // network drop, or failed connection. One place to clean up for all cases.
    socket.onclose = (event) => {
      clearKeepAlive() // stop the heartbeat (fixes the Step 7 leak)
      setInterimSegments([]) // a draft that never became final → remove it

      // Keep 'error' if that already happened, otherwise mark as finished
      setStatus((previous) => (previous === 'error' ? 'error' : 'closed'))

      // 1000 = normal close. Anything else is worth seeing in the console.
      if (event.code !== 1000) {
        console.warn('Deepgram closed:', event.code, event.reason)
      }
    }

    // `new WebSocket()` returns immediately, but the connection is NOT open yet.
    // Wrap the open/error events in a Promise so the caller can `await connect()`
    // and only start the recorder once the pipe is really ready.
    await new Promise<void>((resolve, reject) => {
      socket.onopen = () => {
        setStatus('live')

        // STEP 7: start the heartbeat as soon as the pipe is open
        keepAliveRef.current = window.setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            // A TEXT message (JSON), not audio → Deepgram knows it's a control message
            socket.send(JSON.stringify({ type: 'KeepAlive' }))
          }
        }, KEEP_ALIVE_MS)

        resolve()
      }

      socket.onerror = () => {
        const message = 'Live transcription connection failed.'
        setStatus('error')
        setError(message) // STEP 9: for the UI
        clearKeepAlive()
        reject(new Error(message))
        // NOTE: if this fires AFTER the socket was open (e.g. WiFi drop),
        // reject() does nothing — a Promise can only settle once. That's fine:
        // status + error state still update the UI.
      }
    })
  }, [])

  // STEP 4: push one audio chunk (from MediaRecorder) into the pipe.
  // Called every 250ms while recording.
  const sendAudio = useCallback((chunk: Blob) => {
    const socket = socketRef.current

    // Only send if the pipe is actually open and the chunk has data.
    // Sending on a closed/connecting socket throws or gets lost.
    if (socket?.readyState === WebSocket.OPEN && chunk.size > 0) {
      socket.send(chunk)
    }
  }, [])

  // STEP 8: tell Deepgram "no more audio is coming".
  // Deepgram then transcribes whatever audio it still has, sends the
  // last final results, and closes the socket itself → onclose runs.
  // Call this from recorder.onstop (after the LAST chunk was sent).
  const finish = useCallback(() => {
    const socket = socketRef.current

    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'CloseStream' }))
    }
  }, [])

  // STEP 9: when the component using this hook unmounts (user clicks Back,
  // navigates away), shut everything down so nothing keeps running/costing.
  useEffect(() => {
    return () => {
      clearKeepAlive()
      socketRef.current?.close()
    }
  }, [])

  return {
    status,
    error,
    segments,
    interimSegments,
    connect,
    sendAudio,
    finish,
  }
}
