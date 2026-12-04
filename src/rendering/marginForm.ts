import { MARGIN_PX } from './marginSizes'

// The margin sheet's scale and forms (MarginSheet card, Zoom forms; tickets 0658, 0698, 1300): drawn at the drafting
// sheet's proportion to its band, held between 0.3 and 1.5. The layout is the same all the way down; under the floor
// the sheet is bare.

/** The full form, as built at 100%; bare, where the band is under the floor: nothing of the sheet is drawn but the
 * Move bar (ticket 0682). */
export type MarginForm = 'full' | 'bare'

/** What every px of the sheet (its controls, insets, corners and ruler numbers) is drawn at, for a band of `bandPx` on
 * screen: 1 where the band is the drafting sheet's 80px (ticket 0698), clamped to the scale's bounds. */
export function marginScale(bandPx: number): number {
  const { band, min, max } = MARGIN_PX.scale
  return Math.min(max, Math.max(min, bandPx / band))
}

/** The form a sheet whose narrowest band is `bandPx` on screen takes: full down to the scale's floor, bare under it. */
export function marginForm(bandPx: number): MarginForm {
  return bandPx >= MARGIN_PX.band.full * MARGIN_PX.scale.min ? 'full' : 'bare'
}
