// The HandDrawn style (ticket 1394; HandDrawn card, The recipe): its strokes as SVG path data, each wobble from a fixed
// seed, so a drawing is drawn the same each time and no two alike. Each drawing (HandDrawnDelica, the stage path's
// thread) lays out its subject from them; stroke widths and colors are in its CSS.

export interface Point {
  x: number
  y: number
}

/** How far the marker fill sits off the ink, as marker laid under a pen line. */
export const FILL_OFFSET: Point = { x: 1.4, y: 1.2 }

/** A Delica 11/0 seen from the side, about 1.6 × 1.3 mm: drawn 38 × 46px in this box, with room for the pen. */
export const DELICA_BOX = { width: 44, height: 52, inset: 3 }

/** How far a connecting line's loose tails run past the first and the last subject. */
export const THREAD_TAIL = 16

/** How far each key point of an outline is nudged, at most. */
const NUDGE = 0.6
/** How far short of its start an outline stops. */
const OUTLINE_GAP = 3.5
/** How far an overshoot runs past the shape: from this, plus up to `OVERSHOOT_SPREAD`. */
const OVERSHOOT = 4
const OVERSHOOT_SPREAD = 1
/** Hatching: 4 to 6 strokes about this far apart, leaning this far from vertical. */
const HATCH_GAP = 5
const HATCH_LEAN = Math.tan((20 * Math.PI) / 180)

/** A pen's wavering: numbers in [0, 1), the same run for the same seed (mulberry32). */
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

/** A number in [-1, 1) from `random`. */
const signed = (random: () => number) => random() * 2 - 1

const round = (value: number) => Math.round(value * 100) / 100
const at = ({ x, y }: Point) => `${round(x)} ${round(y)}`

/** A smooth curve through `points` (Catmull-Rom as cubic Béziers); `closed` joins the last back to the first. */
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

/** A shape's outline as a quick pen draws it: through `shape`'s key points (in order round it), each nudged, smoothed,
 * and stopping `OUTLINE_GAP` short of where it began, open. */
export function sketchOutline(shape: readonly Point[], seed: number): string {
  const random = seededRandom(seed)
  const nudged = shape.map(({ x, y }) => ({ x: x + signed(random) * NUDGE, y: y + signed(random) * NUDGE }))
  const [start, last] = [nudged[0]!, nudged.at(-1)!]
  const length = Math.hypot(start.x - last.x, start.y - last.y)
  const short = Math.max(0, length - OUTLINE_GAP) / length
  return smoothPath([...nudged, { x: last.x + (start.x - last.x) * short, y: last.y + (start.y - last.y) * short }])
}

/** Strokes that run past the shape at a corner, as a quick pen's do: two or three of `edges`, each a straight edge
 * from its first point towards the corner at its second, carried on past it. */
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

/** The shadow side's hatching: 4 to 6 short strokes about `HATCH_GAP` apart, centred on `centre` across, each leaning
 * about 20° from vertical and a little different in place and length, between `top` and `bottom`. */
export function hatching(centre: number, top: number, bottom: number, seed: number): string {
  const random = seededRandom(seed)
  const count = 4 + Math.floor(random() * 3)
  const first = centre - ((count - 1) * HATCH_GAP) / 2
  let path = ''
  for (let index = 0; index < count; index++) {
    const x = first + index * HATCH_GAP + signed(random) * 0.8
    const from = top + random() * 2
    const to = bottom - random() * 1.5
    path += `M${at({ x: x + (to - from) * HATCH_LEAN, y: from })}L${at({ x, y: to })}`
  }
  return path
}

/** A line that wavers as a hand's does: through `points`, each nudged by up to `amplitude` either way, smoothed. */
export function wobblyLine(points: readonly Point[], seed: number, amplitude = NUDGE): string {
  const random = seededRandom(seed)
  return smoothPath(points.map(({ x, y }) => ({ x: x + signed(random) * amplitude, y: y + signed(random) * amplitude })))
}
