// Each wobble comes from a fixed seed, so a drawing is drawn the same each time.

export interface Point {
  x: number
  y: number
}

/** As marker laid under a pen line. */
export const FILL_OFFSET: Point = { x: 1.4, y: 1.2 }

/** A Delica 11/0 seen from the side, drawn 38 × 46px in this box, with room for the pen. */
export const DELICA_BOX = { width: 44, height: 52, inset: 3 }

export const THREAD_TAIL = 16

/** At most. */
const NUDGE = 0.6
const OUTLINE_GAP = 3.5
/** From this, plus up to `OVERSHOOT_SPREAD`. */
const OVERSHOOT = 4
const OVERSHOOT_SPREAD = 1
const HATCH_COUNT = 4
const HATCH_GAP = 5
const HATCH_LEAN = Math.tan((20 * Math.PI) / 180)

/** Numbers in [0, 1), the same run for the same seed (mulberry32). */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = state
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

/** In [-1, 1). */
const signed = (random: () => number) => random() * 2 - 1

const round = (value: number) => Math.round(value * 100) / 100
const at = ({ x, y }: Point) => `${round(x)} ${round(y)}`

/** Catmull-Rom as cubic Béziers. */
export function smoothPath(points: readonly Point[], closed = false): string {
  const count = points.length
  const point = (index: number) => (closed ? points[(index + count) % count]! : points[Math.min(Math.max(index, 0), count - 1)]!)
  const segments = closed ? count : count - 1
  let path = `M${at(points[0]!)}`
  for (let index = 0; index < segments; index++) {
    const [before, from, to, after] = [point(index - 1), point(index), point(index + 1), point(index + 2)]
    const first = { x: from.x + (to.x - before.x) / 6, y: from.y + (to.y - before.y) / 6 }
    const second = { x: to.x - (after.x - from.x) / 6, y: to.y - (after.y - from.y) / 6 }
    path += `C${at(first)} ${at(second)} ${at(to)}`
  }
  return closed ? `${path}Z` : path
}

/** `shape`'s points are in order round it. The outline stops `OUTLINE_GAP` short of where it began, open. */
export function sketchOutline(shape: readonly Point[], seed: number): string {
  const random = seededRandom(seed)
  const nudged = shape.map(({ x, y }) => ({ x: x + signed(random) * NUDGE, y: y + signed(random) * NUDGE }))
  const [start, last] = [nudged[0]!, nudged.at(-1)!]
  const length = Math.hypot(start.x - last.x, start.y - last.y)
  const short = Math.max(0, length - OUTLINE_GAP) / length
  return smoothPath([...nudged, { x: last.x + (start.x - last.x) * short, y: last.y + (start.y - last.y) * short }])
}

/** Each edge runs towards the corner at its second point, carried on past it. */
export function overshoots(edges: readonly (readonly [Point, Point])[], seed: number): string[] {
  const random = seededRandom(seed)
  const order = edges.map((edge) => ({ edge, key: random() })).sort((a, b) => a.key - b.key)
  return order.slice(0, 2 + Math.floor(random() * 2)).map(({ edge: [from, corner] }) => {
    const length = Math.hypot(corner.x - from.x, corner.y - from.y)
    const past = (OVERSHOOT + random() * OVERSHOOT_SPREAD) / length
    const start = { x: corner.x - (corner.x - from.x) * 0.5, y: corner.y - (corner.y - from.y) * 0.5 }
    const end = { x: corner.x + (corner.x - from.x) * past, y: corner.y + (corner.y - from.y) * past + signed(random) * NUDGE }
    return `M${at(start)}L${at(end)}`
  })
}

/** Each leans about 20° from vertical, a little different in place and length; a small bead has them closer. */
export function hatching(centre: number, top: number, bottom: number, seed: number, gap = HATCH_GAP): string {
  const random = seededRandom(seed)
  const first = centre - ((HATCH_COUNT - 1) * gap) / 2
  let path = ''
  for (let index = 0; index < HATCH_COUNT; index++) {
    const x = first + index * gap + signed(random) * 0.8
    const from = top + random() * 2
    const to = bottom - random() * 1.5
    path += `M${at({ x: x + (to - from) * HATCH_LEAN, y: from })}L${at({ x, y: to })}`
  }
  return path
}

/** By up to `amplitude` either way. */
export function wobblyLine(points: readonly Point[], seed: number, amplitude = NUDGE): string {
  const random = seededRandom(seed)
  return smoothPath(points.map(({ x, y }) => ({ x: x + signed(random) * amplitude, y: y + signed(random) * amplitude })))
}

const ARROW_HEAD = 4

/** Two-headed, level or upright, beside what it measures. */
export function sizeArrow(from: Point, to: Point, seed: number): string {
  const flat = from.y === to.y
  const head = ({ x, y }: Point, way: number) =>
    flat
      ? `M${x + way * ARROW_HEAD} ${y - ARROW_HEAD}L${x} ${y}L${x + way * ARROW_HEAD} ${y + ARROW_HEAD}`
      : `M${x - ARROW_HEAD} ${y + way * ARROW_HEAD}L${x} ${y}L${x + ARROW_HEAD} ${y + way * ARROW_HEAD}`
  const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
  return wobblyLine([from, middle, to], seed, 0.4) + head(from, 1) + head(to, -1)
}

/** A closed shape, its points in order round it, each nudged by up to `amplitude` either way. */
export function wobblyShape(points: readonly Point[], seed: number, amplitude = NUDGE): string {
  const random = seededRandom(seed)
  return smoothPath(points.map(({ x, y }) => ({ x: x + signed(random) * amplitude, y: y + signed(random) * amplitude })), true)
}

/** How far past its start the circle runs on, as a quick pen does, and how much wider it is by then. */
const CIRCLE_TURN = 1.08
const CIRCLE_DRIFT = 0.05
const CIRCLE_POINTS = 18

/** Round a box, in the box's own units: a long box gets a long loop, its sides nearly flat. It doesn't close. */
export function penCircle({ x, y, width, height }: { x: number; y: number; width: number; height: number }, seed: number): string {
  const random = seededRandom(seed)
  const points = Array.from({ length: CIRCLE_POINTS + 1 }, (_, index): Point => {
    const done = index / CIRCLE_POINTS
    const angle = -0.7 * Math.PI + done * CIRCLE_TURN * 2 * Math.PI
    const reach = 1 + done * CIRCLE_DRIFT + signed(random) * 0.01
    const side = (part: number) => Math.sign(part) * Math.sqrt(Math.abs(part))
    return { x: x + (width / 2) * (1 + side(Math.cos(angle)) * reach), y: y + (height / 2) * (1 + side(Math.sin(angle)) * reach) }
  })
  return smoothPath(points)
}
