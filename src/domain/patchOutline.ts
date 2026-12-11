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

export function patchOutline({ marked, columns, rows, down, shifts }: PatchBeads): OutlinePiece[] {
  const [lines, length] = down ? [columns, rows] : [rows, columns]
  const has = (line: number, index: number) =>
    line >= 0 && line < lines && index >= 0 && index < length && marked[down ? index * columns + line : line * columns + index] === 1
  const halves = length * 2 + 1
  const pieces: OutlinePiece[] = []

  // Across the lines: where a line goes from marked to not, joined with the same edge of the line before.
  const open = new Int32Array(halves + 1).fill(-1)
  for (let line = 0; line <= lines; line += 1) {
    const edges = new Uint8Array(halves + 1)
    if (line < lines) {
      for (let index = 0; index <= length; index += 1) {
        if (has(line, index - 1) !== has(line, index)) edges[index * 2 + shifts[line]!] = 1
      }
    }
    for (let at = 0; at <= halves; at += 1) {
      if (edges[at] && open[at] === -1) open[at] = line
      else if (!edges[at] && open[at] !== -1) {
        pieces.push({ cross: true, at, from: open[at]!, to: line })
        open[at] = -1
      }
    }
  }

  // Along the lines: where a half bead differs from the one in the line before.
  const covers = (line: number, half: number) => line >= 0 && line < lines && has(line, (half - shifts[line]!) >> 1)
  for (let edge = 0; edge <= lines; edge += 1) {
    let from = -1
    for (let half = 0; half <= halves; half += 1) {
      const differs = half < halves && covers(edge - 1, half) !== covers(edge, half)
      if (differs && from === -1) from = half
      else if (!differs && from !== -1) {
        pieces.push({ cross: false, at: edge, from, to: half })
        from = -1
      }
    }
  }
  return pieces
}
