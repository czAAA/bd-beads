import type { Rotation } from './grid'

// Degrees clockwise. What is drawn turned by quarters (exports, sizes as seen, the rows as seen) reads the nearest
// quarter turn; only the view on screen leans off it.

const SNAP_DEGREES = 10

export function normalizedOrientation(degrees: number): number {
  const turned = ((degrees % 360) + 360) % 360
  // Float noise from adding up a twist's steps is no angle: 359.9999999 is upright.
  const rounded = Math.round(turned * 1e6) / 1e6
  return rounded === 360 ? 0 : rounded
}

/** Counter-clockwise when negative. */
export function turnedOrientation(orientation: number, by: number): number {
  return normalizedOrientation(orientation + by)
}

export function nearestQuarterTurn(orientation: number): Rotation {
  return ((Math.round(normalizedOrientation(orientation) / 90) * 90) % 360) as Rotation
}

/** Under 45 either way, clockwise positive. */
export function tiltOf(orientation: number): number {
  const lean = normalizedOrientation(orientation) - nearestQuarterTurn(orientation)
  return lean > 180 ? lean - 360 : lean
}

/** Snaps to the first of `bases`' quarter turns within reach, else stays. The Canvas's base is the screen; the
 * Frame's are the Canvas's angle, then the screen. */
export function settledOrientation(orientation: number, bases: readonly number[] = [0]): number {
  for (const base of bases) {
    const off = orientation - base
    if (Math.abs(tiltOf(off)) <= SNAP_DEGREES) return normalizedOrientation(base + nearestQuarterTurn(off))
  }
  return normalizedOrientation(orientation)
}

/** `shown` is unbounded. The shorter way round, half a turn clockwise, so a quarter turn from the button always goes
 * on clockwise (from 270 on to 360, never back to 0). */
export function shownTurnTowards(shown: number, orientation: number): number {
  const ahead = normalizedOrientation(orientation - shown)
  return shown + (ahead > 180 ? ahead - 360 : ahead)
}
