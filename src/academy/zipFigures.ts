import { heading, threaded, type SketchStroke } from './beadSketch'
import { smoothPath, wobblyLine, wobblyShape, type Point } from './handDrawn'

// The two Drawings of "Zip the ends": a ring of peyote standing on a table, open and closed, and its two ends face on.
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
/** Where in a bead its thread turns over to the next, as a share of the bead from its top and its bottom. */
const BEND = 0.33
/** How round it turns. */
const CORNER = 6

const layers = Array.from({ length: LAYERS }, (_, layer) => layer)
const standsOut = (side: 'left' | 'right', layer: number) => (layer % 2 === 0) === (side === 'right')

/** A bead's top and bottom middle, where its thread goes in and comes out. */
interface Hole {
  top: Point
  bottom: Point
}

/** From `into`, where it enters the first bead: down the middle of each bead, then straight across to the next. It crosses a bead's side, never along its
 * top or bottom edge, so each bead keeps its outline. */
function zigzag(into: Point, holes: readonly Hole[]): string {
  const corners = holes.flatMap(({ top, bottom }, at): Point[] => {
    const bend = (bottom.y - top.y) * BEND
    return [...(at ? [{ x: top.x, y: top.y + bend }] : [into]), ...(at < holes.length - 1 ? [{ x: bottom.x, y: bottom.y - bend }] : [bottom])]
  })
  const towards = (from: Point, to: Point): Point => {
    const share = Math.min(CORNER / Math.hypot(to.x - from.x, to.y - from.y), 0.5)
    return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }
  }
  return corners
    .map((corner, at) => {
      const [before, after] = [corners[at - 1], corners[at + 1]]
      if (!before || !after) return `L${corner.x} ${corner.y}`
      const [into, out] = [towards(corner, before), towards(corner, after)]
      return `L${into.x} ${into.y}Q${corner.x} ${corner.y} ${out.x} ${out.y}`
    })
    .join('')
}

/** Over the top edge, from the bead the thread comes out of to the first it goes into. */
const over = (from: Point, to: Point, rise: number) => `M${from.x} ${from.y}C${from.x} ${from.y - rise} ${to.x} ${to.y - rise} ${to.x} ${to.y}`

/** On the thread at the top of its way over, pointing right. */
function head(from: Point, to: Point, rise: number): ZipMark {
  const at = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - rise * 0.75 }
  return { kind: 'head', d: `M${at.x - 4} ${at.y - 4.5}L${at.x + 5} ${at.y}L${at.x - 4} ${at.y + 4.5}Z` }
}

/** The thread over the beads, parted from them by its casing. */
const thread = (d: string): ZipMark[] => [{ kind: 'casing', d }, { kind: 'thread', d }]

function strokes(from: readonly SketchStroke[], seed: number): ZipMark[] {
  return from.flatMap((stroke, at): ZipMark[] => {
    if (stroke.kind === 'thread') return [{ kind: stroke.long ? 'long' : 'thread', d: wobblyLine(stroke.points, seed + at, stroke.wobble) }]
    return [stroke.kind === 'shape' ? { kind: 'needle', d: wobblyShape(stroke.points, seed + at, 0.3) } : { kind: 'eye', d: smoothPath(stroke.points) }]
  })
}

/** The whole run: `start`, then out of the last bead, round towards the right, and on to the needle. */
function toNeedle(start: string, exit: Point, drop: number, degrees: number, seed: number): ZipMark[] {
  const corner = { x: exit.x + drop, y: exit.y + drop }
  const { solid, long, strokes: needle } = threaded(corner, heading(degrees))
  return [...thread(`${start}L${exit.x} ${exit.y}Q${exit.x} ${corner.y} ${corner.x} ${corner.y}L${solid.x} ${solid.y}`), ...strokes([long, ...needle], seed)]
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
  /** The middle of a bead's top end, `out` px further from the ring's middle. */
  const top = ({ angle, near, up }: Place, out = 0): Point => ({
    x: x + (radius + out) * Math.sin(angle),
    y: ground - radius * SIN + (radius + out) * near * SIN - up * COS,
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
  /** Down the front of a bead, in its middle. */
  const front = (layer: number, at: number): Hole => {
    const from = top(place(layer, at), bead / 2)
    return { top: from, bottom: { x: from.x, y: from.y + long * COS } }
  }
  return {
    marks: [...table, ...beads],
    out: top(place(0, last)),
    into: top(place(0, 0)),
    way: layers.map((layer) => front(layer, standsOut('right', layer) ? 0 : last)),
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
      ...toNeedle(over(open.out, open.into, 26) + zigzag(open.into, open.way), open.way.at(-1)!.bottom, 12, 2, 81),
      head(open.out, open.into, 26),
      ...arrow(268, 122),
      ...closed.marks,
      ...thread(over(closed.out, closed.into, 11)),
      ...looseEnd(closed.way.at(-1)!.bottom, 10),
    ],
    numbers: [],
  }
}

const FLAT_BEAD = 46
/** From a bead's middle to its number, on the side away from the gap, clear of the thread. */
const NUMBER_ASIDE = 13

/** The two ends face on, `open` px between them, two beads deep. */
function ends({ x, y, open, seed }: { x: number; y: number; open: number; seed: number }) {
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
        const [l, r, t, b, soft, near] = [at - FLAT_BEAD / 2 + 0.8, at + FLAT_BEAD / 2 - 0.8, y + layer * long + 0.8, y + (layer + 1) * long - 0.8, 5, 1.4]
        const shape = [
          { x: at, y: t }, { x: r - soft, y: t }, { x: r - near, y: t + near }, { x: r, y: t + soft },
          { x: r, y: b - soft }, { x: r - near, y: b - near }, { x: r - soft, y: b }, { x: at, y: b },
          { x: l + soft, y: b }, { x: l + near, y: b - near }, { x: l, y: b - soft }, { x: l, y: t + soft },
          { x: l + near, y: t + near }, { x: l + soft, y: t },
        ]
        const color = deep ? 'base' : side === 'left' && layer === 0 ? 'this-one' : standsOut(side, layer) ? 'second' : 'base'
        return { kind: 'body', d: wobblyShape(shape, seed + layer * 40 + deep * 3 + (side === 'left' ? 500 : 0), 0.5), color, ...(deep && { tone: 'rest' }) }
      }),
    ),
  )
  return { marks, long, out: hole('left', 0), way: layers.map((layer) => hole(standsOut('right', layer) ? 'right' : 'left', layer)) }
}

function peyoteZip(): ZipFigure {
  const open = ends({ x: 138, y: 44, open: 58, seed: 31 })
  const closed = ends({ x: 474, y: 44, open: 0, seed: 32 })
  // Seen from inside bead 1, which it comes up through.
  const start = `M${open.out.bottom.x} ${open.out.bottom.y - 6}L${open.out.top.x} ${open.out.top.y}${over(open.out.top, open.way[0]!.top, 34).replace('M', 'L')}${zigzag(open.way[0]!.top, open.way)}`
  const numbered = [{ ...open.out, side: -1 }, ...open.way.map((hole, at) => ({ ...hole, side: at % 2 ? -1 : 1 }))]
  return {
    width: 588,
    height: 312,
    marks: [
      ...open.marks,
      ...toNeedle(start, open.way.at(-1)!.bottom, 16, 4, 91),
      head(open.out.top, open.way[0]!.top, 34),
      ...arrow(308, 156),
      ...closed.marks,
      ...thread(over(closed.out.top, closed.way[0]!.top, 16)),
      ...looseEnd(closed.way.at(-1)!.bottom, 14),
    ],
    numbers: numbered.map(({ top, bottom, side }, at) => ({ label: String(at + 1), at: { x: top.x + side * NUMBER_ASIDE, y: (top.y + bottom.y) / 2 } })),
  }
}

/** By their `::drawing[name]`. */
export const ZIP_FIGURES = {
  'zip-ring': zipRing(),
  'peyote-zip': peyoteZip(),
} satisfies Record<string, ZipFigure>
