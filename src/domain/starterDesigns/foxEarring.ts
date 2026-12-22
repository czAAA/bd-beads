import { LOWER_ROW, SECOND_EARRING_COLUMN, type FrameLayout, type FringeSettings } from '../frameLayout'
import { ramp, type Role, type RoleBead } from './roles'

/** The strand beads are named from this row down (`fringeLayout`). */
const STRAND_ROW = 1000

/** What the Fox rule reads of a Fringe earring's settings. */
interface FoxSettings {
  topWidth: number
  topRows: number
  /** The longest strand of any fringe but a Looped one, which has none. */
  fringeLength?: number
  fringeStyle?: FringeSettings['fringeStyle']
}

/** The two dots on the top's middle line: where each sits up the top (a fraction of its height) and how wide it grows
 * toward the base (a fraction of the top's half width there). Under 9 wide they are smaller so they stay apart. */
function dotsFor(width: number) {
  return width < 9
    ? { amber: { at: 0.62, scale: 0.5 }, brown: { at: 0.25, scale: 0.45 } }
    : { amber: { at: 0.64, scale: 0.95 }, brown: { at: 0.3, scale: 0.6 } }
}

/** The ombré's stops across a Looped fringe's loops, the innermost first. */
const LOOP_STOPS = [[0, 'ground'], [0.2, 'ground'], [0.4, 'body'], [0.55, 'body'], [0.75, 'accent'], [0.85, 'accent'], [1, 'tip']] as const

/** The Fox Fringe earring (ticket 1336): a dark top with two round dots on its middle line, its dark carried down the
 * strands as a point, then an ombré along each strand's own length, so a V's bands follow the V, or loop by
 * loop from the innermost out (ticket 1436). Mirror-symmetric, read from bead centres, so every top and both earrings work. */
export function foxEarring(layout: FrameLayout, { topWidth: width, topRows, fringeLength = 0, fringeStyle }: FoxSettings): RoleBead[] {
  const mid = (width - 1) / 2
  const pairX = layout.pair?.x ?? 0
  // From the top alone: a Looped fringe's outermost loop reaches a hair past it.
  const x0 = Math.min(...layout.positions.filter((position) => position.column < SECOND_EARRING_COLUMN && position.row < STRAND_ROW).map((position) => position.x))
  // The layout is boxed, so y runs down from its top: heights are measured up from the top's lowest
  // row, so a diamond's dots stand one over its widest row and one under it (ticket 1433).
  const baseY = Math.max(...layout.positions.filter((position) => position.row < STRAND_ROW).map((position) => position.y))
  const lowerRows = new Set(layout.positions.flatMap(({ row }) => (row >= LOWER_ROW && row < STRAND_ROW ? [row] : []))).size
  const height = (Math.max(1, topRows) + lowerRows) * layout.beadDepth
  // Each strand between the fringe's two edges (`fringeLayout`), from its first bead's row to its last one's.
  const ends = new Map<number, { first: number; last: number }>()
  for (const { row, column } of layout.positions) if (row >= STRAND_ROW) ends.set(column, { first: ends.get(column)?.first ?? row, last: row })
  const dots = dotsFor(width)
  // An arrowhead's fringe is narrower than its Width, half a bead off its columns' names where its base is (ticket 1434).
  const strands = layout.panels.reduce((sum, { section, strand, loop }) => sum + (section === 1 && strand ? (loop ? 2 : 1) : 0), 0)
  const off = ((width - strands) / 2) % 1
  const inDot = (dx: number, h: number, { at, scale }: { at: number; scale: number }) => {
    const centre = at * height
    const radius = Math.max(0.55, scale * (width / 2) * (1 - centre / height))
    return Math.hypot(dx, h - centre) <= radius + 0.05
  }
  const looped = layout.panels.some(({ loop }) => loop)
  const slanted = fringeStyle === 'slanted'
  // How far down a strand the top's dark runs; a Slanted fringe's by the strand's own length, so short ones end in the tip.
  const reachOf = (length: number) => Math.max(1, Math.round(0.42 * (slanted ? length : fringeLength)))
  // A Looped fringe's rings on one side, its odd Width's middle strand the innermost.
  const rings = Math.ceil(strands / 2)
  return layout.positions.map(({ row, column, x, y }): RoleBead => {
    const second = column >= SECOND_EARRING_COLUMN
    const dx = (second ? x - pairX : x) - x0 - mid
    if (row < STRAND_ROW) {
      const role: Role = inDot(dx, baseY - y, dots.amber) ? 'accent' : inDot(dx, baseY - y, dots.brown) ? 'body' : 'ground'
      return { row, column, role }
    }
    const strand = column % SECOND_EARRING_COLUMN
    const out = Math.abs(strand + off - mid)
    if (looped) {
      const ring = Math.floor(out)
      return { row, column, role: ramp(LOOP_STOPS, rings === 1 ? 1 : ring / (rings - 1), ring, row - STRAND_ROW) }
    }
    const { first, last } = ends.get(column)!
    const k = row - first
    const half = Math.max(0, (strands / 2 - 1) * 0.75) * (1 - k / reachOf(last - first + 1))
    if (out <= half) return { row, column, role: 'ground' }
    const t = last === first ? 1 : k / (last - first)
    const stops = [[0, 'body'], [0.3, 'body'], [0.68, 'accent'], [0.74, 'accent'], [0.8, 'tip'], [1, 'tip']] as const
    // A Slanted fringe's second earring is the first's reflection, its dither too (ticket 1432).
    return { row, column, role: ramp(stops, t, second && slanted ? width - 1 - strand : strand, k) }
  })
}
