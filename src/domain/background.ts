import { normalizeHex } from './color'
import type { Background } from './project'

/** The highest position a layer can hold. */
export const BACKGROUND_POSITIONS = 3

/** The highest position an earlier build stored. */
const EARLIER_POSITIONS = 5

/** One map for both themes: Linen to Stone, Midnight to Ink, Fog to Studio, Ash to Night; Stone, Ink, Pebble and
 * Slate keep their color. */
const NEAREST_KEPT: readonly number[] = [1, 2, 2, 1, 3]

export function nearestKept(earlier: number): number {
  return NEAREST_KEPT[earlier - 1] ?? 1
}

function isPosition(stored: number, positions: number): boolean {
  return Number.isInteger(stored) && stored >= 1 && stored <= positions
}

/** `earlier`: from the list of five an earlier build stored, moved to its nearest kept one. */
export function readPosition(stored: number, earlier = false): number | undefined {
  if (!earlier) return isPosition(stored, BACKGROUND_POSITIONS) ? stored : undefined
  return isPosition(stored, EARLIER_POSITIONS) ? nearestKept(stored) : undefined
}

/** A Custom color is `#rrggbb` and never moved. None for anything else, which shows as a layer saved before it had
 * one. */
export function readBackground(stored: unknown, earlier = false): Background | undefined {
  if (typeof stored === 'number') return readPosition(stored, earlier)
  return typeof stored === 'string' ? normalizeHex(stored) : undefined
}
