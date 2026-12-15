export interface TranscriptWord {
  word: string
  punctuated_word?: string
  start: number // seconds from the start of the audio
  end: number
  confidence: number
  speaker?: number // 0, 1, 2... only present when diarize=true
}

export interface TranscriptSegment {
  id: string
  speaker: number
  start: number
  end: number
  text: string
  isFinal: boolean
  words: TranscriptWord[] // kept for Phase 5 (word-level playback highlight)
}

export type TranscriptionStatus =
  | 'idle'
  | 'connecting'
  | 'live'
  | 'closed'
  | 'error'

export interface DeepgramResultsMessage {
  type: 'Results'
  is_final: boolean
  speech_final: boolean
  start: number
  duration: number
  channel: {
    alternatives: { transcript: string; words: TranscriptWord[] }[]
  }
}