import type { LayoutPoint } from '../domain/frameLayout'
import type { Box } from '../domain/weaveGeometry'

// What a canvas clips to or casts a shadow from, in time that grows with the area's edge, never with the boxes in it. A
// loop runs clockwise on screen round the area and the other way round a hole.

export type Loop = LayoutPoint[]

/** A turned Frame's boxes meet with float noise between them. */
export const SAME_PX = 1e-3

/** The share of each side a straight cut takes off a corner of radius 1: the cut touches the arc at its middle, so
 * it never reaches into the bead. */
const CUT = 2 - Math.SQRT2

interface Edge {
  from: LayoutPoint
  to: LayoutPoint
  across: boolean
  /** 1 rightwards or downwards, -1 the other way. */
  way: number
}

function snapper(values: number[]): (value: number) => number {
  const snapped = new Map<number, number>()
  let kept = -Infinity
  for (const value of values.sort((a, b) => a - b)) {
    if (value - kept > SAME_PX) kept = value
    snapped.set(value, kept)
  }
  return (value) => snapped.get(value)!
}

/** Where a box's side starts (`+way`) and ends (`-way`) along each line of the lattice. */
type Lines = Map<number, Map<number, number>>

function addSide(lines: Lines, line: number, from: number, to: number, way: number): void {
  let steps = lines.get(line)
  if (!steps) lines.set(line, (steps = new Map()))
  steps.set(from, (steps.get(from) ?? 0) + way)
  steps.set(to, (steps.get(to) ?? 0) - way)
}

function edgesOf(lines: Lines, across: boolean): Edge[] {
  const edges: Edge[] = []
  for (const [line, steps] of lines) {
    let way = 0
    let start = 0
    let sum = 0
    for (const at of [...steps.keys()].sort((a, b) => a - b)) {
      sum += steps.get(at)!
      const now = Math.sign(sum)
      if (now === way) continue
      if (way !== 0) {
        const [first, last] = way > 0 ? [start, at] : [at, start]
        const point = (along: number) => (across ? { x: along, y: line } : { x: line, y: along })
        edges.push({ from: point(first), to: point(last), across, way })
      }
      way = now
      start = at
    }
  }
  return edges
}

/** The boxes must not overlap. */
export function outlineOf(boxes: readonly Box[]): Loop[] {
  const x = snapper(boxes.flatMap((box) => [box.x, box.x + box.width]))
  const y = snapper(boxes.flatMap((box) => [box.y, box.y + box.height]))
  const rows: Lines = new Map()
  const columns: Lines = new Map()
  for (const box of boxes) {
    const [left, right] = [x(box.x), x(box.x + box.width)]
    const [top, bottom] = [y(box.y), y(box.y + box.height)]
    // Clockwise round the box: rightwards along its top, down its right, back along its bottom, up its left.
    addSide(rows, top, left, right, 1)
    addSide(rows, bottom, left, right, -1)
    addSide(columns, right, top, bottom, 1)
    addSide(columns, left, top, bottom, -1)
  }
  const key = ({ x, y }: LayoutPoint) => `${x},${y}`
  const leaving = new Map<string, Edge[]>()
  const edges = [...edgesOf(rows, true), ...edgesOf(columns, false)]
  for (const edge of edges) {
    const at = leaving.get(key(edge.from))
    if (at) at.push(edge)
    else leaving.set(key(edge.from), [edge])
  }
  const taken = new Set<Edge>()
  const loops: Loop[] = []
  for (const first of edges) {
    if (taken.has(first)) continue
    const loop: Loop = []
    let edge: Edge | undefined = first
    while (edge && !taken.has(edge)) {
      taken.add(edge)
      loop.push(edge.from)
      const next: Edge[] = leaving.get(key(edge.to)) ?? []
      // Where two boxes touch by a corner alone two edges leave it: the right turn stays round the same box.
      const right: number = edge.across ? edge.way : -edge.way
      edge = next.find((one) => one.way === right) ?? next[0]
    }
    loops.push(loop)
  }
  return loops
}

export function boxLoop({ x, y, width, height }: Box): Loop {
  return [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }]
}

function stepTo(from: LayoutPoint, to: LayoutPoint): { x: number; y: number; length: number } {
  const length = Math.abs(to.x - from.x) + Math.abs(to.y - from.y)
  return { x: Math.sign(to.x - from.x), y: Math.sign(to.y - from.y), length }
}

/** For loops of straight-across and straight-down edges only. `by` may differ by edge, each named by where it starts. */
export function grownLoop(loop: Loop, by: number | ((edge: number) => number)): Loop {
  const grown = typeof by === 'number' ? () => by : by
  return loop.map((point, at) => {
    const into = stepTo(loop.at(at - 1)!, point)
    const out = stepTo(point, loop[(at + 1) % loop.length]!)
    const [before, after] = [grown((at || loop.length) - 1), grown(at)]
    // Clockwise on screen, outwards of an edge running (x, y) is (y, -x).
    return { x: point.x + before * into.y + after * out.y, y: point.y - before * into.x - after * out.x }
  })
}

/** Cuts straight each corner that points out of the area, standing in for one rounded to `radius`; never more than
 * half an edge from each end. With `edges` the cut is that many along the rounded corner itself, for a line drawn there. */
export function cutCorners(loop: Loop, radius: number, edges = 1): Loop {
  return loop.flatMap((point, at) => {
    const into = stepTo(loop.at(at - 1)!, point)
    const out = stepTo(point, loop[(at + 1) % loop.length]!)
    const cut = Math.min(radius * CUT, into.length / 2, out.length / 2)
    // A corner that turns right going round clockwise points outwards.
    if (cut <= 0 || into.x * out.y - into.y * out.x <= 0) return [point]
    if (edges > 1) {
      const round = Math.min(radius, into.length / 2, out.length / 2)
      return Array.from({ length: edges + 1 }, (_, step) => {
        const angle = (step / edges) * (Math.PI / 2)
        const [back, on] = [round * (1 - Math.sin(angle)), round * (1 - Math.cos(angle))]
        return { x: point.x - into.x * back + out.x * on, y: point.y - into.y * back + out.y * on }
      })
    }
    return [
      { x: point.x - into.x * cut, y: point.y - into.y * cut },
      { x: point.x + out.x * cut, y: point.y + out.y * cut },
    ]
  })
}
