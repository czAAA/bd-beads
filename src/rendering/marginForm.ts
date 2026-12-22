import { MARGIN_PX } from './marginSizes'

/** `bare`: under the scale's floor nothing of the sheet is drawn but the Move bar. */
export type MarginForm = 'full' | 'bare'

/** `bandPx` is on screen: the scale is 1 where the band is the drafting sheet's 80px. */
export function marginScale(bandPx: number): number {
  const { band, min, max } = MARGIN_PX.scale
  return Math.min(max, Math.max(min, bandPx / band))
}

/** `bandPx` is the sheet's narrowest band on screen. */
export function marginForm(bandPx: number): MarginForm {
  return bandPx >= MARGIN_PX.band.full * MARGIN_PX.scale.min ? 'full' : 'bare'
}
