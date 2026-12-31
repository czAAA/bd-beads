import type { GridPosition } from './grid'

/** In the drawing's px: finer than the smallest bead on screen. */
const STROKE_SAMPLE_PX = 2

interface Point {
  x: number
  y: number
}

/** Holes and empty background neither end a stroke nor need a bead to resume. */
export interface Stroke {
  /** The last sample of the pointer. */
  from: Point
  /** The last bead crossed: none while the stroke has been over empty background only. */
  last: GridPosition | undefined
}

export function isSameBead(a: GridPosition | undefined, b: GridPosition | undefined): boolean {
  return a?.row === b?.row && a?.column === b?.column && a?.layer === b?.layer
}

/** Every bead on the straight line from the stroke's last sample to `to`, in order. `start` is the bead a stroke
 * begun on empty background starts at, and is not among the `crossed`. */
export function strokeTo(stroke: Stroke, to: Point, beadAt: (point: Point) => GridPosition | undefined): { stroke: Stroke; start?: GridPosition; crossed: GridPosition[] } {
  const { x, y } = stroke.from
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - x, to.y - y) / STROKE_SAMPLE_PX))
  let last = stroke.last
  let start: GridPosition | undefined
  const crossed: GridPosition[] = []
  for (let step = 1; step <= steps; step++) {
    const bead = beadAt({ x: x + ((to.x - x) * step) / steps, y: y + ((to.y - y) * step) / steps })
    if (!bead || isSameBead(bead, last)) continue
    if (last === undefined) start = bead
    else crossed.push(bead)
    last = bead
  }
  return { stroke: { from: to, last }, start, crossed }
}
