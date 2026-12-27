import { heading, threaded, type SketchStroke } from './beadSketch'
import { smoothPath, wobblyLine, wobblyShape, type Point } from './handDrawn'

// The Drawings of "Zip the ends": a ring of peyote standing on a table, open and closed, its two ends face on, where the
// needle goes in to start back, and the knot that holds the thread's end.
// Every bead stands with its hole up, and the thread runs down the middle of it, where the hole is. The left end stands out in layers 1, 3 and 5, the right end in 0, 2 and 4; layer 0 is the top edge.

type Kind = 'body' | 'end' | 'hole' | 'table' | 'way' | 'casing' | 'thread' | 'long' | 'needle' | 'eye' | 'head' | 'knot'
type BeadColor = 'base' | 'second' | 'this-one'

interface ZipMark {
  kind: Kind
  d: string
  /** A bead's own, for its body and its end. */
  color?: BeadColor
  /** `far`: the inside of the ring's far wall. `rest`: the piece going on past what the Drawing is about. */
  tone?: 'far' | 'rest'
}

export interface ZipFigure {
  width: number
  height: number
  /** Back to front. */
  marks: ZipMark[]
  numbers: { label: string; at: Point }[]
}

const LAYERS = 6
/** A Delica 11/0's length for its width: 1.3 mm by 1.6 mm. */
const LONG = 1.3 / 1.6
/** How far above the table the reader's eye is. */
const TILT = (23 * Math.PI) / 180
const [SIN, COS] = [Math.sin(TILT), Math.cos(TILT)]
/** How round the thread turns. */
const CORNER = 7
/** How far past a bead's hole it turns, so it lies beside the bead's edge and never on it. */
const CLEAR = { above: 4, below: 5 }

const layers = Array.from({ length: LAYERS }, (_, layer) => layer)
const standsOut = (side: 'left' | 'right', layer: number) => (layer % 2 === 0) === (side === 'right')

/** A bead's top and bottom middle, where its thread goes in and comes out. */
interface Hole {
  top: Point
  bottom: Point
}

/** A line through its points, each turn rounded. */
function rounded(points: readonly Point[]): string {
  const towards = (from: Point, to: Point): Point => {
    const share = Math.min(CORNER / Math.hypot(to.x - from.x, to.y - from.y), 0.5)
    return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }
  }
  return points
    .map((point, at) => {
      const [before, after] = [points[at - 1], points[at + 1]]
      if (!before) return `M${point.x} ${point.y}`
      if (!after) return `L${point.x} ${point.y}`
      const [into, out] = [towards(point, before), towards(point, after)]
      return `L${into.x} ${into.y}Q${point.x} ${point.y} ${out.x} ${out.y}`
    })
    .join('')
}

/** In at each bead's top, down its middle and out at its bottom, then across to the next one's top. */
const zigzag = (holes: readonly Hole[]): Point[] =>
  holes.flatMap(({ top, bottom }, at) => [...(at ? [{ x: top.x, y: top.y - CLEAR.above }] : []), { x: bottom.x, y: bottom.y + CLEAR.below }])

/** Over the top edge, from the bead the thread comes out of to the first it goes into. */
const over = (from: Point, to: Point, rise: number): Point[] => [from, { x: from.x, y: from.y - rise }, { x: to.x, y: to.y - rise }]

/** On the thread at the top of its way over, pointing right. */
function head(from: Point, to: Point, rise: number): ZipMark {
  const at = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - rise }
  return { kind: 'head', d: `M${at.x - 4} ${at.y - 4.5}L${at.x + 5} ${at.y}L${at.x - 4} ${at.y + 4.5}Z` }
}

/** The thread over the beads, parted from them by a casing, along all of it unless `cased` says where. */
const thread = (d: string, cased: readonly string[] = [d]): ZipMark[] => [...cased.map((part): ZipMark => ({ kind: 'casing', d: part })), { kind: 'thread', d }]

function strokes(from: readonly SketchStroke[], seed: number): ZipMark[] {
  return from.flatMap((stroke, at): ZipMark[] => {
    if (stroke.kind === 'thread') return [{ kind: stroke.long ? 'long' : 'thread', d: wobblyLine(stroke.points, seed + at, stroke.wobble) }]
    return [stroke.kind === 'shape' ? { kind: 'needle', d: wobblyShape(stroke.points, seed + at, 0.3) } : { kind: 'eye', d: smoothPath(stroke.points) }]
  })
}

/** The whole run: along `way`, out of the last bead, and on to the right to the needle. */
function toNeedle(way: readonly Point[], drop: number, degrees: number, seed: number, cased?: readonly string[]): ZipMark[] {
  const out = way.at(-1)!
  const corner = { x: out.x, y: out.y + drop }
  const { solid, long, strokes: needle } = threaded({ x: corner.x + drop, y: corner.y }, heading(degrees))
  return [...thread(rounded([...way.slice(0, -1), corner, solid]), cased), ...strokes([long, ...needle], seed)]
}

/** The thread left hanging once the zip is done. */
function looseEnd(exit: Point, drop: number): ZipMark[] {
  const y = exit.y + drop
  return [
    ...thread(`M${exit.x} ${exit.y}Q${exit.x} ${y} ${exit.x + drop} ${y}`),
    { kind: 'long', d: smoothPath([{ x: exit.x + drop, y }, { x: exit.x + drop + 24, y: y + 3 }, { x: exit.x + drop + 50, y: y - 2 }]) },
  ]
}

function arrow(x: number, y: number): ZipMark[] {
  return [
    { kind: 'way', d: wobblyLine([{ x, y }, { x: x + 17, y: y - 3 }, { x: x + 34, y }], 71, 0.5) },
    { kind: 'way', d: wobblyLine([{ x: x + 25, y: y - 7 }, { x: x + 35, y }, { x: x + 25, y: y + 7 }], 72, 0.4) },
  ]
}

const AROUND = 26

/** Standing on the table, seen from a little above. `gap` is the angle still open at the front, 0 once it is zipped. */
function ring({ x, ground, bead, gap, seed }: { x: number; ground: number; bead: number; gap: number; seed: number }) {
  const long = bead * LONG
  // Open, each layer is a whole number of beads and the layers stand half a bead apart.
  const turn = (2 * Math.PI - gap) / (gap ? AROUND + 0.5 : AROUND)
  const radius = bead / turn
  const place = (layer: number, at: number) => {
    const angle = gap / 2 + turn * (at + 0.5 + (layer % 2 ? 0.5 : 0))
    return { layer, at, angle, near: Math.cos(angle), up: (LAYERS - layer) * long }
  }
  type Place = ReturnType<typeof place>
  /** The middle of a bead's top end. */
  const top = ({ angle, near, up }: Place): Point => ({
    x: x + radius * Math.sin(angle),
    y: ground - radius * SIN + radius * near * SIN - up * COS,
  })
  const isEnd = ({ layer, at }: Place) => (layer % 2 ? at === AROUND - 1 : at === 0)

  const reach = radius + bead / 2 + 3
  const table = Array.from({ length: 9 }, (_, at): ZipMark => {
    const angle = Math.max(0.5, gap / 2 + 0.05) + at * 0.13
    const from = { x: x + reach * Math.sin(angle), y: ground - radius * SIN + reach * Math.cos(angle) * SIN }
    return { kind: 'table', d: wobblyLine([from, { x: from.x + 9 + at * 1.4, y: from.y + 1 }, { x: from.x + 20 + at * 2.4, y: from.y + 1.5 }], seed + 900 + at, 0.7) }
  })
  const beads = layers
    .flatMap((layer) => Array.from({ length: AROUND }, (_, at) => place(layer, at)))
    .sort((a, b) => Number(a.near >= 0) - Number(b.near >= 0) || a.up - b.up || a.near - b.near)
    .flatMap((one): ZipMark[] => {
      const { x: middle, y } = top(one)
      const [half, foot, soft] = [bead / 2 - 0.4, y + long * COS, Math.min(2.5, bead / 9)]
      const own: Pick<ZipMark, 'color' | 'tone'> = { color: isEnd(one) ? 'second' : 'base', ...(one.near < -0.05 && { tone: 'far' }) }
      const oval = (share: number, from: number) =>
        wobblyShape(Array.from({ length: 10 }, (_, at) => ({ x: middle + half * share * Math.cos((at * Math.PI) / 5), y: y + half * share * SIN * Math.sin((at * Math.PI) / 5) })), from, 0.25)
      const from = seed + one.layer * 100 + one.at
      const bottom = [-0.92, -0.5, 0, 0.5, 0.92].map((share) => ({ x: middle + half * share, y: foot + half * SIN * Math.sqrt(1 - share * share) }))
      const body = [{ x: middle - half, y }, { x: middle - half, y: foot - soft }, ...bottom, { x: middle + half, y: foot - soft }, { x: middle + half, y }, { x: middle, y: y - half * SIN }]
      return [
        { kind: 'body', d: wobblyShape(body, from, 0.35), ...own },
        { kind: 'end', d: oval(1, from + 7), ...own },
        { kind: 'hole', d: oval(0.5, from + 9) },
      ]
    })
  const last = AROUND - 1
  const hole = (layer: number, at: number): Hole => {
    const from = top(place(layer, at))
    return { top: from, bottom: { x: from.x, y: from.y + long * COS + (bead / 2) * SIN } }
  }
  return {
    marks: [...table, ...beads],
    out: top(place(0, last)),
    into: top(place(0, 0)),
    way: layers.map((layer) => hole(layer, standsOut('right', layer) ? 0 : last)),
  }
}

function zipRing(): ZipFigure {
  const open = ring({ x: 134, ground: 202, bead: 24, gap: 0.62, seed: 11 })
  const closed = ring({ x: 428, ground: 202, bead: 24, gap: 0, seed: 12 })
  return {
    width: 586,
    height: 240,
    marks: [
      ...open.marks,
      ...toNeedle([...over(open.out, open.into, 22), ...zigzag(open.way)], 6, 2, 81),
      head(open.out, open.into, 22),
      ...arrow(268, 122),
      ...closed.marks,
      ...thread(rounded([...over(closed.out, closed.into, 12), closed.into])),
      ...looseEnd(closed.way.at(-1)!.bottom, 10),
    ],
    numbers: [],
  }
}

const FLAT_BEAD = 46
/** From a bead's middle to its number, on the side away from the gap, clear of the thread. */
const NUMBER_ASIDE = 13

/** A bead face on, its hole up. `top` is its upper edge. */
function flatBead(at: number, top: number, bead: number, seed: number): ZipMark {
  const [l, r, t, b, soft, near] = [at - bead / 2 + 0.8, at + bead / 2 - 0.8, top + 0.8, top + bead * LONG - 0.8, 5, 1.4]
  const shape = [
    { x: at, y: t }, { x: r - soft, y: t }, { x: r - near, y: t + near }, { x: r, y: t + soft },
    { x: r, y: b - soft }, { x: r - near, y: b - near }, { x: r - soft, y: b }, { x: at, y: b },
    { x: l + soft, y: b }, { x: l + near, y: b - near }, { x: l, y: b - soft }, { x: l, y: t + soft },
    { x: l + near, y: t + near }, { x: l + soft, y: t },
  ]
  return { kind: 'body', d: wobblyShape(shape, seed, 0.5) }
}

/** The two ends face on, `open` px between them, two beads deep. */
function ends({ x, y, open, seed, marked = { side: 'left', layer: 0 } }: { x: number; y: number; open: number; seed: number; marked?: { side: 'left' | 'right'; layer: number } }) {
  const long = FLAT_BEAD * LONG
  const middle = (side: 'left' | 'right', layer: number, deep: number) => {
    const from = open / 2 + (standsOut(side, layer) ? 0 : FLAT_BEAD / 2) + (deep + 0.25) * FLAT_BEAD
    return side === 'right' ? x + from : x - from
  }
  const hole = (side: 'left' | 'right', layer: number): Hole => {
    const at = middle(side, layer, 0)
    return { top: { x: at, y: y + layer * long }, bottom: { x: at, y: y + (layer + 1) * long } }
  }
  const marks = layers.flatMap((layer) =>
    (['left', 'right'] as const).flatMap((side) =>
      [0, 1].map((deep): ZipMark => {
        const at = middle(side, layer, deep)
        const color = deep ? 'base' : side === marked.side && layer === marked.layer ? 'this-one' : standsOut(side, layer) ? 'second' : 'base'
        return { ...flatBead(at, y + layer * long, FLAT_BEAD, seed + layer * 40 + deep * 3 + (side === 'left' ? 500 : 0)), color, ...(deep && { tone: 'rest' }) }
      }),
    ),
  )
  return { marks, hole, out: hole('left', 0), way: layers.map((layer) => hole(standsOut('right', layer) ? 'right' : 'left', layer)) }
}

function peyoteZip(): ZipFigure {
  const open = ends({ x: 138, y: 44, open: 58, seed: 31 })
  const closed = ends({ x: 474, y: 44, open: 0, seed: 32 })
  // Seen from inside bead 1, which it comes up through.
  const start = { x: open.out.bottom.x, y: open.out.bottom.y - 6 }
  const way = [start, ...over(open.out.top, open.way[0]!.top, 24).slice(1), ...zigzag(open.way)]
  // Only inside the beads: between them it lies close by their edges, which a casing would hide.
  const cased = [open.out, ...open.way].map(({ top, bottom }, at) => rounded([{ x: top.x, y: top.y + 3 }, { x: bottom.x, y: bottom.y - (at ? 3 : 6) }]))
  const numbered = [{ ...open.out, side: -1 }, ...open.way.map((hole, at) => ({ ...hole, side: at % 2 ? -1 : 1 }))]
  return {
    width: 588,
    height: 312,
    marks: [
      ...open.marks,
      ...toNeedle(way, 15, 3, 91, cased),
      head(open.out.top, open.way[0]!.top, 24),
      ...arrow(308, 156),
      ...closed.marks,
      ...thread(rounded([...over(closed.out.top, closed.way[0]!.top, 16), closed.way[0]!.top])),
      ...looseEnd(closed.way.at(-1)!.bottom, 14),
    ],
    numbers: numbered.map(({ top, bottom, side }, at) => ({ label: String(at + 1), at: { x: top.x + side * NUMBER_ASIDE, y: (top.y + bottom.y) / 2 } })),
  }
}

/** The closed piece, its thread out of bead 7 and the needle at the hole of 8, the way back's first bead. */
function zipBack(): ZipFigure {
  const layer = LAYERS - 1
  const { marks, hole, way } = ends({ x: 118, y: 14, open: 0, seed: 32, marked: { side: 'right', layer } })
  const [seven, eight] = [way.at(-1)!, hole('right', layer)]
  const { long, strokes: needle } = threaded({ x: 0, y: 0 }, heading(98))
  // Drawn from nowhere, then moved so its point is at the hole.
  const point = needle.find(({ kind }) => kind === 'shape')!.points[0]!
  const by = { x: eight.bottom.x - point.x, y: eight.bottom.y + 3 - point.y }
  const move = ({ x, y }: Point): Point => ({ x: x + by.x, y: y + by.y })
  const eye = move(long.points.at(-1)!)
  const from = seven.bottom
  const loop = [from, { x: from.x, y: from.y + 26 }, { x: from.x + 4, y: eye.y - 4 }, { x: (from.x + eye.x) / 2, y: eye.y + 20 }, { x: eye.x - 3, y: eye.y + 13 }, eye]
  return {
    width: 236,
    height: 380,
    marks: [...marks, { kind: 'thread', d: smoothPath(loop) }, ...strokes(needle.map((stroke) => ({ ...stroke, points: stroke.points.map(move) })), 93)],
    numbers: [...way, eight].map(({ top, bottom }, at) => ({ label: String(at + 2), at: { x: top.x, y: (top.y + bottom.y) / 2 } })),
  }
}

const KNOT_BEAD = 56

/** Beads along the piece's edge: the thread out of bead 1 goes under the short thread beside it and back through its own
 * loop, then the knot is pulled tight and the thread goes into bead 2. */
function halfHitch(): ZipFigure {
  const top = 122
  const edge = (x: number, seed: number) => {
    const row = (from: number, y: number, count: number, rest: readonly number[]) =>
      Array.from({ length: count }, (_, at): ZipMark => ({
        ...flatBead(from + at * KNOT_BEAD, y, KNOT_BEAD, seed + y + at * 7),
        color: y === top && at === 2 ? 'this-one' : 'base',
        ...(rest.includes(at) && { tone: 'rest' }),
      }))
    const [a, b, one, two] = [0, 1, 2, 3].map((at) => ({ x: x + at * KNOT_BEAD, y: top })) as [Point, Point, Point, Point]
    return { a, b, one, two, beads: [...row(x + KNOT_BEAD / 2, top + KNOT_BEAD * LONG, 3, [0, 1, 2]), ...row(x, top, 4, [])] }
  }
  const [loose, tight] = [edge(40, 41), edge(400, 42)]
  const { b, one } = loose
  const { long, strokes: needle } = threaded({ x: 0, y: 0 }, heading(0))
  const [low, high, eye] = [top - 32, top - 66, long.points.at(-1)!]
  const at = { x: one.x + 34, y: low }
  const move = ({ x, y }: Point): Point => ({ x: x - eye.x + at.x, y: y - eye.y + at.y })
  // Under and over by turns: over itself, behind the short thread, before it, then behind itself.
  const up = [one, { x: one.x, y: high }, { x: b.x + 4, y: high }]
  const behind = [{ x: b.x + 8, y: high }, { x: b.x - 22, y: high }, { x: b.x - 22, y: low }, { x: b.x - 8, y: low }]
  const before = [{ x: b.x - 8, y: low }, at]
  const line = (points: readonly Point[]): ZipMark => ({ kind: 'thread', d: rounded(points) })
  /** The thread already in the piece, quiet beside the reader's own. */
  const short = (points: readonly Point[]) => thread(rounded(points)).map((mark): ZipMark => (mark.kind === 'thread' ? { ...mark, tone: 'rest' } : mark))
  const knot = { x: tight.b.x + 8, y: top - 7 }
  return {
    width: 612,
    height: 214,
    marks: [
      ...loose.beads,
      line(behind),
      ...short([loose.a, { x: loose.a.x, y: top - 92 }, { x: b.x, y: top - 92 }, b]),
      ...thread(rounded(before)),
      ...strokes(needle.map((stroke) => ({ ...stroke, points: stroke.points.map(move) })), 95),
      ...thread(rounded(up)),
      ...arrow(292, 122),
      ...tight.beads,
      ...short([tight.a, { x: tight.a.x, y: knot.y }, { x: tight.b.x, y: knot.y }, tight.b]),
      ...thread(rounded([tight.one, { x: tight.one.x, y: knot.y }, knot])),
      ...thread(rounded([knot, { x: knot.x + 6, y: top - 20 }, { x: tight.two.x, y: top - 20 }, tight.two])),
      { kind: 'knot', d: wobblyShape(Array.from({ length: 8 }, (_, turn) => ({ x: knot.x + 6 * Math.cos((turn * Math.PI) / 4), y: knot.y + 5 * Math.sin((turn * Math.PI) / 4) })), 96, 0.4) },
    ],
    numbers: [loose, tight].flatMap((side) => [side.one, side.two].map(({ x, y }, index) => ({ label: String(index + 1), at: { x, y: y + (KNOT_BEAD * LONG) / 2 } }))),
  }
}

/** By their `::drawing[name]`. */
export const ZIP_FIGURES = {
  'zip-ring': zipRing(),
  'peyote-zip': peyoteZip(),
  'zip-back': zipBack(),
  'half-hitch': halfHitch(),
} satisfies Record<string, ZipFigure>
