import { foundRuns } from '../domain/convertBackground'
import type { Rect } from '../domain/canvas'
import { mix, toHex } from '../domain/color'
import { parseColor } from './beadLook'
import type { SurfaceView } from './surfaceView'

// A found bead is not drawn: its position is the bare board. Two ways in, one per look of the preview: colors for the
// draft look, whose image holds a bead a pixel, and paths over the drawn beads.

/** Row by row, 1 marks a bead; the fresh ones are those the slider's drag has just added. */
export interface FoundBeads {
  found: Uint8Array
  fresh?: Uint8Array
  columns: number
  rows: number
}

/** In CSS px. `view.beadBox` won't do: a block's leaves its stagger out and takes the room a shifted line needs,
 * half a bead too much for a run. */
export function runBox(view: Pick<SurfaceView, 'beadToPoint'>, { row, column, rows, columns }: Rect): { x: number; y: number; width: number; height: number } {
  const centre = view.beadToPoint({ row, column })
  const width = view.beadToPoint({ row, column: column + 1 }).x - centre.x
  const height = view.beadToPoint({ row: row + 1, column }).y - centre.y
  return { x: centre.x - width / 2, y: centre.y - height / 2, width: width * columns, height: height * rows }
}

/** `strength` from 0 to 1. */
export function freshColor(ink: string, strength: number, board: string): string {
  const top = parseColor(ink)
  const under = parseColor(board)
  if (!top || !under) return board
  return toHex(mix(under, top, strength))
}

/** `colors` is row by row. */
export function foundColors(
  colors: readonly (string | undefined)[],
  { found, fresh }: FoundBeads,
  board: string,
  tint: string,
): (string | undefined)[] {
  return colors.map((color, index) => (found[index] ? (fresh?.[index] ? tint : board) : color))
}

/** In bitmap px; `boxOf` is in CSS px. Edges are rounded to whole pixels so neighbouring runs leave no seam. */
export function beadsPath(
  mask: { found: Uint8Array; columns: number; rows: number },
  { boxOf, pixelRatio, down = false }: { boxOf: (run: Rect) => { x: number; y: number; width: number; height: number }; pixelRatio: number; down?: boolean },
): Path2D {
  const path = new Path2D()
  for (const run of foundRuns({ ...mask, down })) {
    const box = boxOf(run)
    const left = Math.round(box.x * pixelRatio)
    const top = Math.round(box.y * pixelRatio)
    path.rect(left, top, Math.round((box.x + box.width) * pixelRatio) - left, Math.round((box.y + box.height) * pixelRatio) - top)
  }
  return path
}
