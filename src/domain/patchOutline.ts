// The outline round the beads of one color (ConvertImage card, Color by color's outer rim; ticket 1356): every edge
// between a marked bead and one that isn't. So a patch joined by sides or only by corners gets one line, a hole its own.

/** The Frame's marked beads as the Weave lays them. A "line" is a row, or a column where the columns stagger (`down`),
 * and `shifts` says which lines stand half a bead along. */
export interface PatchBeads {
  /** Row by row, 1 marks a bead. */
  marked: Uint8Array
  columns: number
  rows: number
  down: boolean
  shifts: Uint8Array
}

/** One straight piece of the outline: along the lines it counts half beads, across them whole lines. A `cross` piece
 * runs across the lines at the half bead `at`; the others run along them at the line edge `at`. */
export interface OutlinePiece {
  cross: boolean
  at: number
  from: number
  to: number
}

/** One pass over the lines on typed arrays: a hover asks it of up to 1280 × 720 beads. */
export function patchOutline({ marked, columns, rows, down, shifts }: PatchBeads): OutlinePiece[] {
  const [lines, length] = down ? [columns, rows] : [rows, columns]
  const [toNext, toLine] = down ? [columns, 1] : [1, columns]
  const halves = length * 2 + 1
  const pieces: OutlinePiece[] = []
  // Which half beads a line and the one before it cover; where each cross piece still running began.
  let before = new Uint8Array(halves + 1)
  let here = new Uint8Array(halves + 1)
  const open = new Int32Array(halves + 1).fill(-1)
  for (let line = 0; line <= lines; line += 1) {
    here.fill(0)
    if (line < lines) {
      for (let index = 0, half = shifts[line]!; index < length; index += 1, half += 2) {
        if (marked[line * toLine + index * toNext] === 1) here[half] = here[half + 1] = 1
      }
    }
    let from = -1
    for (let half = 0, left = 0; half <= halves; half += 1) {
      const now = here[half] ?? 0
      // Across the lines: where this one goes from marked to not, joined with the same edge of the line before.
      if (now !== left) {
        if (open[half] === -1) open[half] = line
      } else if (open[half] !== -1) {
        pieces.push({ cross: true, at: half, from: open[half]!, to: line })
        open[half] = -1
      }
      left = now
      // Along the lines: where a half bead differs from the one in the line before.
      if (now !== (before[half] ?? 0)) {
        if (from === -1) from = half
      } else if (from !== -1) {
        pieces.push({ cross: false, at: line, from, to: half })
        from = -1
      }
    }
    ;[before, here] = [here, before]
  }
  return pieces
}
