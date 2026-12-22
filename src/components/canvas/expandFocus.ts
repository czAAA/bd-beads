import type { FrameId } from '../../domain/grid'

// Expand the Frame and Back to the Canvas are one control in two places: the keyboard goes with it from the expanded
// rails back to the Frame's sheet, which takes it once it is shown.
let waiting: FrameId | undefined

/** Called as the rails go while they held the focus. */
export function handBackExpandFocus(frame: FrameId): void {
  waiting = frame
}

/** Asked once: true clears it. */
export function takeExpandFocus(frame: FrameId): boolean {
  if (waiting !== frame) return false
  waiting = undefined
  return true
}
