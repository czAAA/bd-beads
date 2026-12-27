import { smoothPath, wobblyShape, type Point } from './handDrawn'
import { arrow, LONG, type ZipFigure, type ZipMark } from './zipFigures'

// How a toggle and a button close, open and then closed (HandDrawn card, Add a clasp): seen from above and a little in front,
// so what goes through, over or under is seen. `x` is to the right, `y` towards the reader, `z` up, in px.

interface Spot {
  x: number
  y: number
  z: number
}

const TILT = (42 * Math.PI) / 180
const [SIN, COS] = [Math.sin(TILT), Math.cos(TILT)]
const BEAD = 17
const DEEP = BEAD * LONG
/** A band's own middle, lying on the table. */
const LIES = BEAD / 2

type Look = Pick<ZipMark, 'color' | 'tone'>
/** Where a scene's own origin stands in the Drawing. */
type Seen = (spot: Spot) => Point
const seenFrom = (left: number, ground: number): Seen => ({ x, y, z }) => ({ x: left + x, y: ground + y * SIN - z * COS })

/** The outline round all the points, every few px, so its long sides stay straight. */
function around(points: readonly Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y)
  const half = (from: readonly Point[]) => {
    const kept: Point[] = []
    for (const point of from) {
      while (kept.length > 1) {
        const [a, b] = [kept.at(-2)!, kept.at(-1)!]
        if ((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x) > 0) break
        kept.pop()
      }
      kept.push(point)
    }
    return kept.slice(0, -1)
  }
  const hull = [...half(sorted), ...half(sorted.reverse())]
  return hull.flatMap((from, at) => {
    const to = hull[(at + 1) % hull.length]!
    const steps = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 4))
    return Array.from({ length: steps }, (_, step) => ({ x: from.x + ((to.x - from.x) * step) / steps, y: from.y + ((to.y - from.y) * step) / steps }))
  })
}

/** A round thing along `way`, a unit vector: a bead with its hole, or a clasp's tube. */
function round(seen: Seen, middle: Spot, way: Spot, length: number, radius: number, seed: number, look?: Look, hole = 0.45): ZipMark[] {
  const flat = Math.hypot(way.x, way.y)
  const across: Spot = flat < 0.01 ? { x: 1, y: 0, z: 0 } : { x: -way.y / flat, y: way.x / flat, z: 0 }
  const up: Spot = { x: way.y * across.z - way.z * across.y, y: way.z * across.x - way.x * across.z, z: way.x * across.y - way.y * across.x }
  const end = (side: number, share: number) =>
    Array.from({ length: 14 }, (_, at): Point => {
      const [a, b] = [Math.cos((at * Math.PI) / 7) * radius * share, Math.sin((at * Math.PI) / 7) * radius * share]
      const along = (side * length) / 2
      return seen({ x: middle.x + way.x * along + across.x * a + up.x * b, y: middle.y + way.y * along + across.y * a + up.y * b, z: middle.z + way.z * along + across.z * a + up.z * b })
    })
  const facing = way.y * COS + way.z * SIN
  const kind = look ? 'body' : 'metal'
  const marks: ZipMark[] = [{ kind, d: wobblyShape(around([...end(-1, 1), ...end(1, 1)]), seed, 0.2), ...look }]
  if (Math.abs(facing) > 0.15) {
    const near = Math.sign(facing)
    marks.push({ kind: look ? 'end' : 'metal', d: wobblyShape(end(near, 1), seed + 1, 0.2), ...look })
    if (hole) marks.push({ kind: 'hole', d: wobblyShape(end(near, hole), seed + 2, 0.15), ...(look?.tone && { tone: look.tone }) })
  }
  return marks
}

const FRONT: Spot = { x: 0, y: 1, z: 0 }
const RIGHT: Spot = { x: 1, y: 0, z: 0 }
const UP: Spot = { x: 0, y: 0, z: 1 }

/** A band's end, its outer side at `edge`. `flush`: its first bead stands out. */
function end(seen: Seen, { edge, goes, layers, seed, flush = false }: { edge: number; goes: -1 | 1; layers: number; seed: number; flush?: boolean }): ZipMark[] {
  return Array.from({ length: layers }, (_, layer) => {
    const out = (layer % 2 === 1) !== flush
    return [1, 0].flatMap((at) =>
      round(seen, { x: edge + goes * BEAD * (at + (out ? 0.5 : 1)), y: (layer - (layers - 1) / 2) * DEEP, z: LIES }, FRONT, DEEP, BEAD / 2 - 0.4, seed + layer * 30 + at * 5, {
        color: out && !at ? 'second' : 'base',
        ...(at === 1 && { tone: 'pale' }),
      }),
    )
  }).flat()
}

/** A flat ring lying level, from one angle to another: 0 is to the right, a quarter turn is the side near the reader. */
function hoop(seen: Seen, middle: Spot, radius: number, thick: number, from: number, to: number): ZipMark[] {
  const count = Math.ceil(Math.abs(to - from) / 0.2)
  const at = (angle: number) => seen({ x: middle.x + radius * Math.cos(angle), y: middle.y + radius * Math.sin(angle), z: middle.z })
  const side = (away: number) =>
    Array.from({ length: count + 1 }, (_, step): Point => {
      const angle = from + ((to - from) * step) / count
      const [here, next] = [at(angle), at(angle + 0.01)]
      const long = Math.hypot(next.x - here.x, next.y - here.y)
      return { x: here.x + ((next.y - here.y) / long) * away, y: here.y - ((next.x - here.x) / long) * away }
    })
  const [outer, inner] = [side(thick), side(-thick)]
  const line = (points: readonly Point[]) => `M${points.map(({ x, y }) => `${x} ${y}`).join('L')}`
  return [
    { kind: 'plate', d: `${line([...outer, ...inner.reverse()])}Z` },
    { kind: 'wire', d: smoothPath(outer) },
    { kind: 'wire', d: smoothPath(inner) },
  ]
}

/** The small loop between a band and its clasp. */
const smallLoop = (seen: Seen, x: number, y: number, z = LIES): ZipMark => ({
  kind: 'wire',
  d: smoothPath(Array.from({ length: 12 }, (_, at) => seen({ x: x + 5.5 * Math.cos((at * Math.PI) / 6), y: y + 5.5 * Math.sin((at * Math.PI) / 6), z })), true),
})

/** The bar goes up through the ring end first, then lies across it. */
function toggleKind(): ZipFigure {
  const [radius, thick, layers] = [21, 3.4, 5]
  const ring: Spot = { x: 0, y: 0, z: BEAD + thick }
  const [leftEdge, rightEdge] = [-radius - 14, 5 + 3 * DEEP]
  const scene = (left: number, closed: boolean, seed: number): ZipMark[] => {
    const seen = seenFrom(left, 82)
    const stem = [2, 1, 0].flatMap((at) => round(seen, { x: 5 + (at + 0.5) * DEEP, y: 0, z: LIES }, RIGHT, DEEP, BEAD / 2 - 0.6, seed + 500 + at * 5, { color: 'base' }))
    const whole = [...hoop(seen, ring, radius, thick, Math.PI, 2 * Math.PI), ...hoop(seen, ring, radius, thick, 0, Math.PI)]
    const thread = (to: Spot): ZipMark => ({ kind: 'thread', d: smoothPath([seen({ x: 6, y: 0, z: LIES }), seen(to)]) })
    const lean: Spot = { x: -0.34, y: 0, z: Math.sqrt(1 - 0.34 ** 2) }
    const middle: Spot = { x: 0, y: 0, z: BEAD * 0.75 }
    const bar = closed ? round(seen, { x: 0, y: 0, z: ring.z + thick + 4.5 }, FRONT, 64, 4.5, seed + 700, undefined, 0) : round(seen, middle, lean, 70, 4.5, seed + 700, undefined, 0)
    return [
      ...end(seen, { edge: leftEdge, goes: -1, layers, seed, flush: true }),
      smallLoop(seen, leftEdge + 6, 0, BEAD * 0.8),
      ...end(seen, { edge: rightEdge, goes: 1, layers, seed: seed + 300 }),
      ...stem,
      ...(closed
        ? [thread({ x: 0, y: 0, z: ring.z + thick }), ...whole, ...bar]
        : [...hoop(seen, ring, radius, thick, Math.PI, 2 * Math.PI), thread(middle), ...bar, ...hoop(seen, ring, radius, thick, 0, Math.PI)]),
    ]
  }
  return { width: 386, height: 136, marks: [...scene(82, false, 3000), ...arrow(177, 74), ...scene(296, true, 4000)], numbers: [] }
}

/** The bead loop beside the button, then round its stem, under it. */
function buttonKind(): ZipFigure {
  const [layers, radius, wide] = [5, 25, 18.5]
  const button = (seen: Seen, x: number, seed: number): ZipMark[] => {
    const disc = (share: number, z: number) => Array.from({ length: 20 }, (_, at) => seen({ x: x + wide * share * Math.cos((at * Math.PI) / 10), y: wide * share * Math.sin((at * Math.PI) / 10), z }))
    const low = BEAD * 2.35
    return [
      { kind: 'metal', d: wobblyShape(around([...disc(1, low), ...disc(0.97, low + 4), ...disc(0.75, low + 9), ...disc(0.4, low + 12)]), seed, 0.25) },
      { kind: 'eye', d: smoothPath(disc(0.98, low + 3).slice(1, 10)) },
      { kind: 'eye', d: smoothPath(disc(0.55, low + 10).slice(11, 16)) },
    ]
  }
  /** Its stem: one bead out of the band's end, two standing. */
  const post = (seen: Seen, x: number, seed: number) => [0.55, 1.4].flatMap((up, at) => round(seen, { x, y: 0, z: BEAD * up }, UP, DEEP, BEAD / 2 - 1.5, seed + at * 5, { color: 'base' }))
  const loop = (seen: Seen, x: number, edge: number, z: number, seed: number) => {
    const open = 0.5
    const line = [
      { x: edge + 8, y: -5 },
      ...Array.from({ length: 41 }, (_, at) => {
        const angle = -open - ((2 * Math.PI - 2 * open) * at) / 40
        return { x: x + radius * Math.cos(angle), y: radius * Math.sin(angle) }
      }),
      { x: edge + 8, y: 5 },
    ]
    const steps = line.slice(1).map((to, at) => Math.hypot(to.x - line[at]!.x, to.y - line[at]!.y))
    const bare = 9
    const whole = steps.reduce((sum, step) => sum + step, 0) - 2 * bare
    const count = Math.round(whole / DEEP)
    const beads = Array.from({ length: count }, (_, bead) => {
      let [at, left] = [0, bare + (whole * (bead + 0.5)) / count]
      while (at < steps.length - 1 && left > steps[at]!) left -= steps[at++]!
      const [from, to] = [line[at]!, line[at + 1]!]
      const way = { x: (to.x - from.x) / steps[at]!, y: (to.y - from.y) / steps[at]!, z: 0 }
      const middle = { x: from.x + way.x * left, y: from.y + way.y * left, z }
      return { y: middle.y, marks: round(seen, middle, way, DEEP, BEAD / 2 - 1, seed + bead * 5, { color: 'second' }) }
    })
    return { thread: { kind: 'thread', d: smoothPath(line.map((point) => seen({ ...point, z }))) } satisfies ZipMark, beads: beads.sort((a, b) => a.y - b.y) }
  }
  const open = seenFrom(0, 84)
  const closed = seenFrom(254, 84)
  const edge = 46
  const post1 = edge + DEEP + BEAD / 2
  const loop1 = post1 + wide + radius + 12
  const out = (seen: Seen, seed: number) => round(seen, { x: edge + DEEP / 2 + 0.5, y: 0, z: LIES }, RIGHT, DEEP, BEAD / 2 - 0.6, seed, { color: 'base' })
  const right1 = loop1 + radius + 11
  const right2 = post1 + radius + 11
  const flat = loop(open, loop1, right1, LIES, 5700)
  const round2 = loop(closed, post1, right2, BEAD * 1.35, 6700)
  return {
    width: 254 + right2 + 46,
    height: 132,
    marks: [
      ...end(open, { edge, goes: -1, layers, seed: 5000 }),
      ...out(open, 5500),
      ...post(open, post1, 5510),
      ...button(open, post1, 5600),
      ...end(open, { edge: right1, goes: 1, layers, seed: 5300 }),
      flat.thread,
      ...flat.beads.flatMap(({ marks }) => marks),
      ...arrow(right1 + 48, 74),
      ...end(closed, { edge, goes: -1, layers, seed: 6000 }),
      ...end(closed, { edge: right2, goes: 1, layers, seed: 6300 }),
      ...out(closed, 6500),
      round2.thread,
      ...round2.beads.filter(({ y }) => y < 0).flatMap(({ marks }) => marks),
      ...post(closed, post1, 6510),
      ...round2.beads.filter(({ y }) => y >= 0).flatMap(({ marks }) => marks),
      ...button(closed, post1, 6600),
    ],
    numbers: [],
  }
}

/** By their `::drawing[name]`. */
export const CLASP_KINDS = {
  'toggle-kind': toggleKind(),
  'button-kind': buttonKind(),
} satisfies Record<string, ZipFigure>
