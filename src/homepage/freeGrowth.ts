// All in the plans section's own px.

/** Measured with the page at the plans. */
export interface FreeListMeasure {
  /** The "screen" the tile grows down. */
  viewport: number
  /** From the room's top. */
  top: number
  /** All the tile shows before the page is scrolled. */
  start: number
  full: number
  below: number
}

/** Under the tile, at the screen's foot. @internal Exported for the browser test, which checks the tile's foot keeps
 * it. */
export const FOOT_ROOM = 40
/** `--free-growth`: times as fast as the page, until the tile's foot reaches the screen's. */
export const FREE_GROWTH = 2.5
/** `--free-start-rows`. */
export const FREE_START_ROWS = 4

/** Before the page is scrolled. */
export type FreeListPlace = Pick<FreeListMeasure, 'viewport' | 'top' | 'below'>

/** As many whole rows as fit above the screen's foot, never fewer than `least`. `rowBottoms` are each row's foot,
 * from the list's top. */
export function freeStartRows(place: FreeListPlace, rowBottoms: readonly number[], least = FREE_START_ROWS): number {
  const room = place.viewport - FOOT_ROOM - place.top - place.below
  const fit = rowBottoms.findIndex((bottom) => bottom > room + 0.5)
  return Math.min(rowBottoms.length, Math.max(least, fit === -1 ? rowBottoms.length : fit))
}

function gapBelow(m: FreeListMeasure): number {
  return Math.max(0, m.viewport - FOOT_ROOM - m.top - m.start - m.below)
}

/** `growth` times as fast as the page while its foot runs down the screen, then as fast as the page, so it stays
 * screen-tall, until the whole list is out. */
export function freeListHeight(m: FreeListMeasure, scroll: number, growth = FREE_GROWTH): number {
  const gap = gapBelow(m)
  const s = Math.max(0, scroll)
  const grown = s <= gap / (growth - 1) ? growth * s : gap + s
  return Math.min(m.full, m.start + grown)
}

/** Until the whole list is out and the tile's foot stands clear of the screen's. */
export function freeListRoom(m: FreeListMeasure): number {
  return Math.max(0, m.top + m.full + m.below + FOOT_ROOM - m.viewport)
}
