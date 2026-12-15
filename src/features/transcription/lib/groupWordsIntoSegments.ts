import type { TranscriptSegment, TranscriptWord } from '../types'

export function groupWordsIntoSegments(
  words: TranscriptWord[],
  isFinal: boolean,
): TranscriptSegment[] {
  const segments: TranscriptSegment[] = []

  for (const word of words) {
    const speaker = word.speaker ?? 0
    const text = word.punctuated_word ?? word.word
    const last = segments.at(-1)

    if (last && last.speaker === speaker) {
      last.text += ` ${text}`
      last.end = word.end
      last.words.push(word)
    } else {
      segments.push({
        id: `${isFinal ? 'f' : 'i'}-${speaker}-${word.start.toFixed(2)}`,
        speaker,
        start: word.start,
        end: word.end,
        text,
        isFinal,
        words: [word],
      })
    }
  }

  return segments
}