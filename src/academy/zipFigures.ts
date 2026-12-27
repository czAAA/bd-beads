import { heading, threaded, type SketchStroke } from './beadSketch'
import { smoothPath, wobblyLine, wobblyShape, type Point } from './handDrawn'

// The Drawings of "Zip the ends": a ring of peyote standing on a table, open and closed, its two ends face on, and the
// thread's way back through the closed piece.
// Every bead stands with its hole up, and the thread runs down the middle of it, where the hole is. The left end stands out in layers 1, 3 and 5, the right end in 0, 2 and 4; layer 0 is the top edge.

type Kind = 'body' | 'end' | 'hole' | 'table' | 'way' | 'casing' | 'thread' | 'long' | 'needle' | 'eye' | 'head'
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

interface Ends {
  x: number
  y: number
  open: number
  seed: number
  /** How many beads deep each end is drawn; the last is the piece going on. */
  deep?: { left: number; right: number }
  /** The layer of the left end's bead the thread comes out of. */
  from?: number
}

/** The two ends face on, `open` px between them. */
function ends({ x, y, open, seed, deep: depth = { left: 2, right: 2 }, from = 0 }: Ends) {
  const long = FLAT_BEAD * LONG
  const middle = (side: 'left' | 'right', layer: number, deep: number) => {
    const aside = open / 2 + (standsOut(side, layer) ? 0 : FLAT_BEAD / 2) + (deep + 0.25) * FLAT_BEAD
    return side === 'right' ? x + aside : x - aside
  }
  const hole = (side: 'left' | 'right', layer: number, deep = 0): Hole => {
    const at = middle(side, layer, deep)
    return { top: { x: at, y: y + layer * long }, bottom: { x: at, y: y + (layer + 1) * long } }
  }
  const marks = layers.flatMap((layer) =>
    (['left', 'right'] as const).flatMap((side) =>
      Array.from({ length: depth[side] }, (_, deep): ZipMark => {
        const at = middle(side, layer, deep)
        const [l, r, t, b, soft, near] = [at - FLAT_BEAD / 2 + 0.8, at + FLAT_BEAD / 2 - 0.8, y + layer * long + 0.8, y + (layer + 1) * long - 0.8, 5, 1.4]
        const shape = [
          { x: at, y: t }, { x: r - soft, y: t }, { x: r - near, y: t + near }, { x: r, y: t + soft },
          { x: r, y: b - soft }, { x: r - near, y: b - near }, { x: r - soft, y: b }, { x: at, y: b },
          { x: l + soft, y: b }, { x: l + near, y: b - near }, { x: l, y: b - soft }, { x: l, y: t + soft },
          { x: l + near, y: t + near }, { x: l + soft, y: t },
        ]
        const color = deep ? 'base' : side === 'left' && layer === from ? 'this-one' : standsOut(side, layer) ? 'second' : 'base'
        return { kind: 'body', d: wobblyShape(shape, seed + layer * 40 + deep * 3 + (side === 'left' ? 500 : 0), 0.5), color, ...(deep === depth[side] - 1 && { tone: 'rest' }) }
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

/** Back up through the join, then down beside it, and cut: the thread inside the closed piece, and the piece once it is hidden. */
function hideThread(): ZipFigure {
  const [deep, from, rise] = [{ left: 2, right: 3 }, LAYERS - 1, 16]
  const closed = ends({ x: 112, y: 40, open: 0, seed: 33, deep, from })
  const hidden = ends({ x: 452, y: 40, open: 0, seed: 34, deep, from })
  const seven = closed.way.at(-1)!
  const eight = closed.hole('right', from)
  const join = closed.way.slice(0, -1)
  const beside = [0, 1, 2, 3].map((layer) => closed.hole('right', layer, 1))
  const [two, nine] = [join[0]!, beside[0]!]
  const under = seven.bottom.y + rise
  const start = { x: seven.bottom.x, y: seven.bottom.y - 12 }
  const way = [
    start,
    { x: seven.bottom.x, y: under },
    { x: eight.bottom.x, y: under },
    ...zigzag([...join, eight]).reverse().slice(1),
    ...over(two.top, nine.top, rise).slice(1),
    ...zigzag(beside),
  ]
  const inside = ({ top, bottom }: Hole) => rounded([{ x: top.x, y: top.y + 3 }, { x: bottom.x, y: bottom.y - 3 }])
  const number = (label: number, { top, bottom }: Hole, side: number) => ({ label: String(label), at: { x: top.x + side * NUMBER_ASIDE, y: (top.y + bottom.y) / 2 } })
  return {
    width: 612,
    height: 292,
    marks: [
      ...closed.marks,
      ...thread(rounded(way), [inside({ top: { x: start.x, y: start.y - 3 }, bottom: seven.bottom }), ...[eight, ...join, ...beside].map(inside)]),
      head(seven.bottom, eight.bottom, -rise),
      head(two.top, nine.top, rise),
      ...arrow(290, 152),
      ...hidden.marks,
      // Pulled snug, only its turns at the edges show.
      ...[
        [hidden.out.top, hidden.way[0]!.top, 5] as const,
        [hidden.way[0]!.top, hidden.hole('right', 0, 1).top, 5] as const,
        [hidden.way.at(-1)!.bottom, hidden.hole('right', from).bottom, -5] as const,
      ].flatMap(([out, into, by]) => thread(rounded([...over(out, into, by), into]))),
    ],
    numbers: [
      ...closed.way.map((hole, at) => number(at + 2, hole, at % 2 ? -1 : 1)),
      number(8, eight, 1),
      ...beside.map((hole, at) => number(at + 9, hole, at % 2 ? 1 : -1)),
    ],
  }
}

/** By their `::drawing[name]`. */
export const ZIP_FIGURES = {
  'zip-ring': zipRing(),
  'peyote-zip': peyoteZip(),
  'hide-thread': hideThread(),
} satisfies Record<string, ZipFigure>
