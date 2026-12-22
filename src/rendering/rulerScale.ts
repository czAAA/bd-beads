// So the lines, numbers and dots look alike at every zoom; 1 = base value.

/** A Frame's line, outside its outermost beads at zoom 1. */
const FRAME_OUTSET_PX = 7
/** A piece's rectangle, outside its outermost beads at zoom 1. */
const PIECE_OUTSET_PX = 5
/** Between a ruler number and the line it hangs from at zoom 1. */
const GAP_PX = 3
/** At zoom 1. */
const DOT_RADIUS_PX = 1
const FIFTH_DOT_RADIUS_PX = 1.75

/** Powers of 2: beyond these zooms (12.5% and 400%) the values stay. */
const FAR = -3
const NEAR = 2

/** `far` at 12.5% zoom and below, `one` at 100%, `near` at 400% and above, steady in between in the zoom's own
 * steps. */
function interpolateByZoom(zoom: number, far: number, one: number, near: number): number {
  const power = Math.min(NEAR, Math.max(FAR, Math.log2(Math.max(zoom, 1e-6))))
  return power <= 0 ? far + (one - far) * ((power - FAR) / -FAR) : one + (near - one) * (power / NEAR)
}

// Shared by the Frame, a piece and both kinds of dot.
const outsetShare = (zoom: number) => interpolateByZoom(zoom, 0.45, 1, 2)
const dotShare = (zoom: number) => interpolateByZoom(zoom, 1, 1, 2.5)

/** At one zoom, in viewport px. */
export interface RulerScale {
  /** The numbers' size. */
  fontPx: number
  frameOutset: number
  pieceOutset: number
  /** Between the numbers and the line they hang from; the dots keep it too. */
  gap: number
  dotRadius: number
  fifthDotRadius: number
}

/** Under bp-tablet (744px): a phone's screen. */
export const UNDER_TABLET_QUERY = '(max-width: 743px)'

/** At zoom 1. */
export function rulerFontAtFull(underTablet: boolean): number {
  return underTablet ? 12 : 11
}

/** Of the bead's pitch, held from 12px to 28px. */
const EXPANDED_NUMBER_SHARE = 0.4
const EXPANDED_NUMBER_LEAST_PX = 12
const EXPANDED_NUMBER_MOST_PX = 28

/** `pitch` is in px on screen. */
export function expandedNumberPx(pitch: number): number {
  return Math.min(EXPANDED_NUMBER_MOST_PX, Math.max(EXPANDED_NUMBER_LEAST_PX, Math.round(pitch * EXPANDED_NUMBER_SHARE)))
}

/** Off the Frame's beads: its handles and presses use it too. */
export function frameOutsetPx(zoom: number): number {
  return FRAME_OUTSET_PX * outsetShare(zoom)
}

/** `fontPx` is the numbers' size at zoom 1 (11, or 12 on a phone). */
export function rulerScale(zoom: number, fontPx: number): RulerScale {
  return {
    fontPx: fontPx * interpolateByZoom(zoom, 1.3, 1, 1.6),
    frameOutset: frameOutsetPx(zoom),
    pieceOutset: PIECE_OUTSET_PX * outsetShare(zoom),
    gap: GAP_PX * interpolateByZoom(zoom, 0.5, 1, 3),
    dotRadius: DOT_RADIUS_PX * dotShare(zoom),
    fifthDotRadius: FIFTH_DOT_RADIUS_PX * dotShare(zoom),
  }
}
