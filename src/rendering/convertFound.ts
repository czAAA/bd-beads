import { foundRuns } from '../domain/convertBackground'
import type { Rect } from '../domain/canvas'
import { mix, toHex } from '../domain/color'
import { parseColor } from './beadLook'

// Convert image's found background on the beads (ConvertImage card, step 4; ticket 1355): a found bead is not drawn, its
// position is the bare board, and while How much to take moves the beads it has just added are tinted. Two ways in, one
// per look of the preview: colors for the draft look, whose image holds a bead a pixel, and paths over the drawn beads.

/** The found beads of the Frame, and those the slider's drag has just added: row by row, 1 marks a bead. */
export interface FoundBeads {
  found: Uint8Array
  fresh?: Uint8Array
  columns: number
  rows: number
}

/** The tint of a freshly found bead: `ink` at `strength` (0 to 1) over the board. */
export function freshColor(ink: string, strength: number, board: string): string {
  const top = parseColor(ink)
  const under = parseColor(board)
  if (!top || !under) return board
  return toHex(mix(under, top, strength))
}

/** The draft look's colors with every found bead the board's, a fresh one the tint's. `colors` is the lattice's, row by
 * row, and the Frame's block lies at `frameRow`, `frameColumn` of it. */
export function foundColors(
  colors: readonly (string | undefined)[],
  lattice: { columns: number; frameRow: number; frameColumn: number },
  { found, fresh, columns, rows }: FoundBeads,
  board: string,
  tint: string,
): (string | undefined)[] {
  const shown = colors.slice()
  for (let row = 0; row < rows; row += 1) {
    const from = (row + lattice.frameRow) * lattice.columns + lattice.frameColumn
    for (let column = 0; column < columns; column += 1) {
      const index = row * columns + column
      if (found[index]) shown[from + column] = fresh?.[index] ? tint : board
    }
  }
  return shown
}

/** The marked beads as one path in bitmap px, from each run's box (`boxOf`, in CSS px). Edges are rounded to whole
 * pixels so neighbouring runs leave no seam. */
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
