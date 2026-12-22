// Each bead takes the picture's color at its centre, so the drawing is data the tests check, and the picture is made
// from the same data.

/** The eye's green ring, gold, teal, blue and deep blue pupil (`N`), a barb (`g`, green over the ground) or the
 * ground (`.`). */
export type PeacockPart = 'G' | 'D' | 'T' | 'B' | 'N' | 'g' | '.'

/** A bead of Delica 11/0, in mm, on the piece lying across. */
const BEAD_MM = { along: 1.6, across: 1.3 }

/** In beads: `lines` wide, `length` long, an eye every `period`. */
interface PeacockShape {
  lines: number
  length: number
  period: number
  barbs: boolean
}

/** Its beads as `lines` rows of parts, top to bottom, every other line half a bead on. */
export interface PeacockDrawing extends PeacockShape {
  rows: readonly string[]
}

function mod(value: number, by: number): number {
  return ((value % by) + by) % by
}

/** `x` mm along the piece lying across, `y` mm down it. */
export function peacockAt(x: number, y: number, { lines, period, barbs }: PeacockShape): PeacockPart {
  const height = lines * BEAD_MM.across
  const pitch = period * BEAD_MM.along
  const size = (barbs ? 0.41 : 0.5) * height
  const dx = mod(x, pitch) - pitch / 2
  const dy = y - 0.54 * height
  const d = Math.hypot(dx / 1.15, dy < 0 ? dy / 1.22 : dy) / size
  const inner = Math.hypot(dx / 1.15, dy - 0.14 * size) / size
  if (inner < 0.16) return 'N'
  if (inner < 0.34) return 'B'
  if (d < 0.52) return 'T'
  if (d < 0.7) return 'D'
  if (d < 0.86) return 'G'
  const angle = Math.atan2(dy, dx)
  return barbs && mod(Math.floor((angle * 18) / Math.PI), 3) === 0 && d < 1.3 ? 'g' : '.'
}

/** In mm on the piece lying across: odd lines lie half a bead on. */
export function peacockCentre(line: number, along: number): { x: number; y: number } {
  return { x: (along + 0.5 + (line % 2 ? 0.5 : 0)) * BEAD_MM.along, y: (line + 0.5) * BEAD_MM.across }
}

/** Every eye is read as the first, so they are the same bead for bead (the Mirror's Repeat lays one in all).
 * @internal Its test reads the pupil's bead through it. */
export function peacockPart({ line, along }: { line: number; along: number }, shape: PeacockShape): PeacockPart {
  const { x, y } = peacockCentre(line, along % shape.period)
  return peacockAt(x, y, shape)
}

function drawn(shape: PeacockShape): PeacockDrawing {
  const rows = Array.from({ length: shape.lines }, (_, line) => Array.from({ length: shape.length }, (_, along) => peacockPart({ line, along }, shape)).join(''))
  return { ...shape, rows }
}

/** Everything but the ground. */
function eyeBeads({ rows, period }: PeacockDrawing): number {
  return rows.reduce((sum, row) => sum + [...row.slice(0, period)].filter((part) => part !== '.').length, 0)
}

export const PEACOCK_RING: PeacockDrawing = drawn({ lines: 7, length: 36, period: 9, barbs: false })

export const PEACOCK_CUFF: PeacockDrawing = drawn({ lines: 23, length: 48, period: 16, barbs: true })

/** @internal Its test checks an eye's size against the ticket's counts. */
export const RING_EYE_BEADS = eyeBeads(PEACOCK_RING)
/** @internal As `RING_EYE_BEADS`. */
export const CUFF_EYE_BEADS = eyeBeads(PEACOCK_CUFF)
