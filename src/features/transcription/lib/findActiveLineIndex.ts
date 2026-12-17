import type { TranscriptSegment } from '../types'

/**
 * PLAYBACK STEP 2: which line is being spoken at `time` seconds?
 * Returns the line's index, or -1 if no line has started yet.
 *
 * Lines are in time order, so the active line is
 * "the LAST line whose start time has already passed".
 */
export function findActiveLineIndex(segments: TranscriptSegment[],
  time: number,) {
  let activeIndex = -1

  for (let i = 0; i < segments.length; i++) {
    if (segments[i].start <= time) {
      activeIndex = i      // this line has started → best answer so far
    } else {
      break                // this line is in the future → stop
    }
  }

  return activeIndex
}
