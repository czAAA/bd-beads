import type { GridPosition } from './grid'

// A Looped fringe's geometry (ticket 1436): concentric loops, each hung from two beads of the top's base row, outermost
// first. Measured in bead widths from the base row's first bead across and from the loops' top edge down.

/** One bead of a loop: `row` counts from the top of its own side, `column` is the base bead that side hangs from, so a
 * bead keeps its name as Width or Loop drop change. Its centre, and the angle it is turned to follow the loop. */
interface LoopBead extends GridPosition {
  x: number
  y: number
  angle: number
}

/** A loop from its left base bead round to its right one, its beads in the order they are strung. An odd Width's middle
 * base bead has no partner: its short strand is the last, `from` and `to` the same. */
export interface FringeLoop {
  from: number
  to: number
  beads: LoopBead[]
}

/** A rounding error's worth: what a count or an angle may miss its whole by. */
const ROUNDING = 1e-9

/** How many beads a half circle holds: each turned to it, they meet at their inner corners. */
function beadsRound(radius: number, depth: number): number {
  return Math.max(1, Math.floor(Math.PI / (2 * Math.atan(depth / 2 / (radius - 0.5))) + ROUNDING))
}

/** How far each loop hangs from the middle line, the innermost first: a bead's width outside the one in it and the hair
 * more that clears that one's outer corners. */
export function loopRadii(width: number, depth: number): number[] {
  const radii = [width % 2 === 1 ? 1 : 0.5]
  while (radii.length < Math.floor(width / 2)) radii.push(Math.hypot(radii.at(-1)! + 0.5, depth / 2) + 0.5)
  return radii
}

/** The loops of a fringe: a half circle each, over `drop` straight beads a side. What a half circle has over whole beads
 * is shared out evenly between them, never stretching one. */
export function nestedLoops(width: number, drop: number, depth: number): FringeLoop[] {
  const middle = (width - 1) / 2
  const odd = width % 2 === 1
  const radii = loopRadii(width, depth)
  // With no drop the middle strand's one bead reaches into the innermost half circle only so far, so all hang lower.
  const room = 0.5 * Math.tan(Math.PI / beadsRound(radii[0]!, depth) / 4)
  const lead = odd && drop === 0 ? Math.max(0, depth - room) : 0
  const centre = lead + drop * depth

  const loops = radii.map((radius, inner): FringeLoop => {
    const from = radii.length - 1 - inner
    const to = width - 1 - from
    const round = beadsRound(radius, depth)
    const total = round + 2 * drop
    const beads = Array.from({ length: total }, (_unused, at): LoopBead => {
      const fromRight = total - 1 - at
      const left = at <= fromRight
      const named = { row: Math.min(at, fromRight), column: left ? from : to }
      if (named.row < drop) return { ...named, x: middle + (left ? -radius : radius), y: (named.row + 0.5) * depth, angle: 0 }
      const round0 = Math.PI * (1 - (at - drop + 0.5) / round)
      return { ...named, x: middle + radius * Math.cos(round0), y: centre + radius * Math.sin(round0), angle: round0 > Math.PI / 2 + ROUNDING ? round0 - Math.PI : round0 }
    })
    return { from, to, beads }
  }).reverse()
  if (!odd) return loops
  const strand = Array.from({ length: Math.max(1, drop) }, (_unused, row): LoopBead => ({ row, column: middle, x: middle, y: (row + 0.5) * depth, angle: 0 }))
  return [...loops, { from: middle, to: middle, beads: strand }]
}
