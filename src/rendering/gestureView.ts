import { CELL_SIZE_PX, type Size } from './cellSize'
import type { Region, Scroll, SurfaceView } from './surfaceView'
import type { TableTurnView } from './tableTurnView'

export interface DrawnView {
  surface: Pick<SurfaceView, 'gridToPoint'>
  tableView: Pick<TableTurnView, 'toScreen' | 'offset'>
}

/** As CSS `matrix(a, b, c, d, e, f)` takes it: x' = ax + cy + e, y' = bx + dy + f. */
export interface Affine {
  a: number
  b: number
  c: number
  d: number
  e: number
  f: number
}

/** Origin the drawing's top-left. The grid points (0, 0), (1, 0) and (0, 1) fix it: both views map the grid by a
 * quarter turn, a zoom and a scroll, and the screen turns the second by its lean. */
export function twistTransform(from: DrawnView, to: DrawnView): Affine {
  const drawn = (x: number, y: number): Scroll => from.surface.gridToPoint(x, y)
  const shown = (x: number, y: number): Scroll => to.tableView.toScreen(to.surface.gridToPoint(x, y))
  const [p0, p1, p2] = [drawn(0, 0), drawn(1, 0), drawn(0, 1)]
  const [s0, s1, s2] = [shown(0, 0), shown(1, 0), shown(0, 1)]
  // M = B · A⁻¹, A the drawn grid axes, B the shown ones.
  const A = { a: p1.x - p0.x, b: p1.y - p0.y, c: p2.x - p0.x, d: p2.y - p0.y }
  const B = { a: s1.x - s0.x, b: s1.y - s0.y, c: s2.x - s0.x, d: s2.y - s0.y }
  const det = A.a * A.d - A.b * A.c
  const inverse = { a: A.d / det, b: -A.b / det, c: -A.c / det, d: A.a / det }
  const a = B.a * inverse.a + B.c * inverse.b
  const b = B.b * inverse.a + B.d * inverse.b
  const c = B.a * inverse.c + B.c * inverse.d
  const d = B.b * inverse.c + B.d * inverse.d
  // The drawing's box sits `offset` above and left of the screen, so the screen point is measured from there.
  const e = s0.x - (a * p0.x + c * p0.y) + from.tableView.offset.x
  const f = s0.y - (b * p0.x + d * p0.y) + from.tableView.offset.y
  return { a, b, c, d, e, f }
}

/** `scroll` is in displayed px. */
export interface View {
  zoom: number
  scroll: { x: number; y: number }
}

// In square beads in view: past it a redraw can't keep up with a pan or pinch, so the drawn bitmap is moved and scaled,
// and redrawn sharp when the gesture settles. A loom Canvas at 100% on a 1900 × 1200 screen (about 5,000 beads) is
// drawn live.
export const GESTURE_BEAD_LIMIT = 8_000

/** From the last pan or zoom step to the sharp redraw. */
export const SETTLE_MS = 120

/** From the fingers' lift to the quarter turn a twist snaps to: the design system's base duration, which the
 * drawing's transition uses too (shorter under reduced motion, where the sharp redraw waits the rest). */
export const SNAP_MS = 200

export const INTO_VIEW_MS = SNAP_MS

/** At most what fits the surface, each counted as `cost` square beads (a rounded one is three, `draftCost`). An
 * estimate. */
export function beadsToDraw(stored: number, frameBeads: number, surface: { width: number; height: number }, zoom: number, cost = 1): number {
  const cell = CELL_SIZE_PX * zoom
  return Math.min((surface.width / cell) * (surface.height / cell), stored + frameBeads) * cost
}

// Origin top-left. A point drawn at p was at p + scroll: scale it at the new zoom, then take the new scroll off. Same
// for every rotation. `box` is where the bitmap lies on the drawing area, which the translation is measured from.
export function gestureTransform(from: View, to: View, box: { x: number; y: number } = { x: 0, y: 0 }): { scale: number; x: number; y: number } {
  const scale = to.zoom / from.zoom
  return { scale, x: (from.scroll.x + box.x) * scale - to.scroll.x - box.x, y: (from.scroll.y + box.y) * scale - to.scroll.y - box.y }
}

/** Where the moved bitmap doesn't, a pan or pinch has uncovered beads it never drew. */
export function coversArea(box: Region, move: { scale: number; x: number; y: number }, size: Size): boolean {
  const [left, top] = [box.x + move.x, box.y + move.y]
  return left <= 0 && top <= 0 && left + box.width * move.scale >= size.width && top + box.height * move.scale >= size.height
}

/** In times the last redraw's length: redraws then take at most a quarter of a long pan, which still moves its
 * bitmap the frames between. */
const REDRAW_SPACING = 3

/** The last draw ended `at` after taking `ms`. */
export function mayRedrawMidGesture(now: number, last: { at: number; ms: number }): boolean {
  return now - last.at >= last.ms * REDRAW_SPACING
}

/** In drawing areas, on every side: in the draft look a bead is a pixel of one image, so drawing wider is cheap, and
 * a pan of half a screen or a zoom out to about 60% uncovers nothing before the sharp redraw. */
const DRAFT_OVERSCAN = 0.5

/** Safari on iOS leaves a canvas larger than 4096 × 4096 blank. */
const MOST_BITMAP_PIXELS = 4096 * 4096

/** The drawing area itself in the full look, where a bead costs real work; DRAFT_OVERSCAN more on every side in the
 * draft look, less where the bitmap would pass MOST_BITMAP_PIXELS. Whole px, so the bitmap stays on the screen's
 * pixels. */
export function bitmapBox(size: Size, draft: boolean, pixelRatio: number): Region {
  if (!draft) return { x: 0, y: 0, width: size.width, height: size.height }
  const widest = Math.sqrt(MOST_BITMAP_PIXELS / Math.max(1, size.width * size.height * pixelRatio * pixelRatio))
  const reach = Math.max(0, Math.min(DRAFT_OVERSCAN, (widest - 1) / 2))
  const x = Math.floor(size.width * reach)
  const y = Math.floor(size.height * reach)
  return { x: -x, y: -y, width: size.width + 2 * x, height: size.height + 2 * y }
}
