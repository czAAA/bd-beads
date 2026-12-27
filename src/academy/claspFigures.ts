import { smoothPath, wobblyLine, wobblyShape, type Point } from './handDrawn'
import { heading, threaded } from './beadSketch'
import { CLASP_KINDS } from './claspKinds'
import { arrow, flatBead, LONG, rounded, strokes, thread, type ZipFigure, type ZipMark } from './zipFigures'

// The Drawings of "Add a clasp" (HandDrawn card). A band lies flat, its beads' holes up; the beads that stand out of its
// end are in the odd layers, unless it is `flush`, layer 0 being the top edge.

const BEAD = 46
/** From a bead's middle to its number, clear of the thread down it. */
const NUMBER_ASIDE = 13
/** The same, under a thread that runs across it. */
const NUMBER_UNDER = 14
/** How far past a bead's hole the thread turns. */
const CLEAR = 6

function oval(centre: Point, across: number, up: number, seed: number): string {
  return wobblyShape(Array.from({ length: 12 }, (_, at) => ({ x: centre.x + across * Math.cos((at * Math.PI) / 6), y: centre.y + up * Math.sin((at * Math.PI) / 6) })), seed, 0.35)
}

/** Straight-sided with round corners, whatever its size: a point every few px keeps the long sides from bulging. */
function box(left: number, top: number, width: number, height: number, seed: number): string {
  const soft = Math.min(5, Math.min(width, height) / 3)
  const [right, bottom, near] = [left + width, top + height, soft * 0.28]
  const side = (from: Point, to: Point): Point[] => {
    const steps = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / 8))
    return Array.from({ length: steps + 1 }, (_, at) => ({ x: from.x + ((to.x - from.x) * at) / steps, y: from.y + ((to.y - from.y) * at) / steps }))
  }
  const shape = [
    ...side({ x: left + soft, y: top }, { x: right - soft, y: top }), { x: right - near, y: top + near },
    ...side({ x: right, y: top + soft }, { x: right, y: bottom - soft }), { x: right - near, y: bottom - near },
    ...side({ x: right - soft, y: bottom }, { x: left + soft, y: bottom }), { x: left + near, y: bottom - near },
    ...side({ x: left, y: bottom - soft }, { x: left, y: top + soft }), { x: left + near, y: top + near },
  ]
  return wobblyShape(shape, seed, 0.3)
}

/** A band's end, `deep` beads of it, those furthest in faint. `edge` is the outer side of the beads that stand out, and
 * the band goes on to the left of it, or to the right. `flush`: its top edge has a bead that stands out. */
function bandEnd({ edge, top, bead, layers, deep, seed, goes = 'left', first, flush = false }: { edge: number; top: number; bead: number; layers: number; deep: number; seed: number; goes?: 'left' | 'right'; first?: number; flush?: boolean }) {
  const long = bead * LONG
  const side = goes === 'left' ? -1 : 1
  const standsOut = (layer: number) => (layer % 2 === 1) !== flush
  const middle = (layer: number, at = 0) => edge + side * bead * (at + (standsOut(layer) ? 0.5 : 1))
  const hole = (layer: number) => ({ top: { x: middle(layer), y: top + layer * long }, bottom: { x: middle(layer), y: top + (layer + 1) * long } })
  const marks = Array.from({ length: layers }, (_, layer) =>
    Array.from({ length: deep }, (_unused, at): ZipMark => ({
      ...flatBead(middle(layer, at), top + layer * long, bead, seed + layer * 40 + at * 3),
      color: at || !standsOut(layer) ? 'base' : layer === first ? 'this-one' : 'second',
      ...(at === deep - 1 && { tone: 'rest' }),
    })),
  ).flat()
  return { marks, hole, long }
}

/** A clasp's small loop. Its `front` is drawn over a thread that goes up through it, so the thread passes behind that half. */
function wireLoop(centre: Point, radius: number): { back: ZipMark; front: ZipMark } {
  const arc = (from: number, to: number) =>
    smoothPath(Array.from({ length: 7 }, (_, at) => {
      const angle = from + ((to - from) * at) / 6
      return { x: centre.x + radius * Math.cos(angle), y: centre.y + radius * Math.sin(angle) }
    }))
  return { back: { kind: 'wire', d: arc(0, Math.PI) }, front: { kind: 'wire', d: arc(Math.PI, 2 * Math.PI) } }
}

/** The threaded needle, moved so that its point or its eye is at `at`. */
function needleAt(at: Point, degrees: number, by: 'point' | 'eye', seed: number): { marks: ZipMark[]; eye: Point } {
  const { long, strokes: drawn } = threaded({ x: 0, y: 0 }, heading(degrees))
  const eye = long.points.at(-1)!
  const held = by === 'eye' ? eye : drawn.find(({ kind }) => kind === 'shape')!.points[0]!
  const move = ({ x, y }: Point): Point => ({ x: x - held.x + at.x, y: y - held.y + at.y })
  return { marks: strokes(drawn.map((stroke) => ({ ...stroke, points: stroke.points.map(move) })), seed), eye: move(eye) }
}

const beside = ({ top, bottom }: { top: Point; bottom: Point }, aside = -NUMBER_ASIDE): Point => ({ x: top.x + aside, y: (top.y + bottom.y) / 2 })

/** The thread's own start: its tail over the band's edge, then down through the beads to the one in `layer`. */
function start(hole: (layer: number) => { top: Point; bottom: Point }, layer: number, aside = 0): { tail: ZipMark; way: Point[] } {
  const { x, y } = hole(0).top
  return {
    tail: { kind: 'long', d: smoothPath([{ x: x - 9, y: y - 32 }, { x: x - 3, y: y - 22 }, { x, y: y - 6 }]) },
    way: [
      { x, y: y - 6 },
      ...Array.from({ length: layer }, (_, at) => [{ x: hole(at).bottom.x, y: hole(at).bottom.y + 4 }, { x: hole(at + 1).top.x + (at + 1 === layer ? aside : 0), y: hole(at + 1).top.y - 4 }]).flat(),
    ],
  }
}

/** The thin half going up into the wide one, then all the way in: both tubes lie flat, their loops out to the sides. */
function slideKind(): ZipFigure {
  const [bead, layers, top] = [20, 7, 8]
  const long = bead * LONG
  const high = layers * long
  const scene = (x: number, out: number, seed: number): ZipMark[] => {
    const loops = [1, 3, 5].map((layer) => top + (layer + 0.5) * long)
    const [wide, thin] = [10, 5.5]
    return [
      ...bandEnd({ edge: x - wide - 10, top, bead, layers, deep: 2, seed }).marks,
      ...bandEnd({ edge: x + wide + 10, top: top + out, bead, layers, deep: 2, seed: seed + 300, goes: 'right' }).marks,
      ...loops.flatMap((y) => Object.values(wireLoop({ x: x - wide - 5, y }, 5))),
      ...loops.flatMap((y, at): ZipMark[] => [
        { kind: 'wire', d: wobblyLine([{ x: x + thin, y: y + out }, { x: x + wide, y: y + out }], seed + 610 + at, 0.2) },
        ...Object.values(wireLoop({ x: x + wide + 5, y: y + out }, 5)),
      ]),
      { kind: 'metal', d: box(x - thin, top + out + 4, 2 * thin, high - 4, seed + 630) },
      { kind: 'metal', d: box(x - wide, top + out + high, 2 * wide, 7, seed + 631) },
      { kind: 'metal', d: box(x - wide, top, 2 * wide, high, seed + 632) },
      { kind: 'eye', d: wobblyLine([{ x: x + 5, y: top + 8 }, { x: x + 5, y: top + high / 2 }, { x: x + 5, y: top + high - 8 }], seed + 633, 0.3) },
    ]
  }
  const [open, up] = [73, top + high + 14]
  return {
    width: 342,
    height: 182,
    marks: [
      ...scene(open, 48, 1000),
      { kind: 'way', d: wobblyLine([{ x: open - 26, y: up + 32 }, { x: open - 27, y: up + 16 }, { x: open - 26, y: up }], 71, 0.4) },
      { kind: 'way', d: wobblyLine([{ x: open - 32, y: up + 8 }, { x: open - 26, y: up - 1 }, { x: open - 20, y: up + 8 }], 72, 0.4) },
      ...arrow(153, 76),
      ...scene(269, 0, 2000),
    ],
    numbers: [],
  }
}

/** The end of the band with a slide clasp's two first loops, and the needle up through one of them. `sewn`: the first is
 * done, its two rounds pale, and only the way on to the next is in full. */
function slideSewing(sewn: boolean): ZipFigure {
  const [edge, top, layers] = [118, sewn ? 20 : 44, 5]
  const { marks, hole, long } = bandEnd({ edge, top, bead: BEAD, layers, deep: 2, seed: 51, first: 1 })
  const loops = [1, 3].map((layer) => ({ x: edge + 14, y: top + (layer + 0.5) * long }))
  const wires = loops.map((centre) => wireLoop(centre, 10))
  const [tubeLeft, tubeTop, tubeHigh] = [edge + 24, top + 8, layers * long - 16]
  const [one, two, three] = [hole(1), hole(2), hole(3)]
  const from = start(hole, 1)
  const round = (aside: number, clear: number): ZipMark => ({
    kind: 'thread',
    d: rounded([one.bottom, { x: one.bottom.x, y: one.bottom.y + clear }, { x: loops[0]!.x + aside, y: one.bottom.y + clear }, { x: loops[0]!.x + aside, y: one.top.y - clear }, { x: one.top.x, y: one.top.y - clear }, one.top]),
    tone: 'rest',
  })
  const way = sewn
    ? [{ x: one.top.x, y: one.top.y + 6 }, { x: one.bottom.x, y: one.bottom.y + 4 }, { x: two.top.x, y: two.top.y - 4 }, { x: two.bottom.x, y: two.bottom.y + 4 }, { x: three.top.x, y: three.top.y - 4 }, three.bottom]
    : [...from.way, one.bottom]
  const [out, last] = [sewn ? three.bottom : one.bottom, loops[sewn ? 1 : 0]!]
  const needle = needleAt({ x: last.x, y: last.y - (sewn ? 26 : 52) }, 90, 'point', 97)
  const slack = [out, { x: out.x + 2, y: out.y + 14 }, { x: (out.x + needle.eye.x) / 2, y: needle.eye.y + 14 }, { x: needle.eye.x - 2, y: needle.eye.y + 8 }, needle.eye]
  return {
    width: 190,
    height: sewn ? 258 : 250,
    marks: [
      ...marks,
      { kind: 'metal', d: box(tubeLeft, tubeTop, 26, tubeHigh, 61) },
      { kind: 'eye', d: wobblyLine([{ x: tubeLeft + 18, y: tubeTop + 12 }, { x: tubeLeft + 18, y: tubeTop + tubeHigh / 2 }, { x: tubeLeft + 18, y: tubeTop + tubeHigh - 12 }], 62, 0.5) },
      ...wires.map(({ back }) => back),
      ...(sewn ? [round(-3, 5), round(4, 12)] : [from.tail]),
      ...thread(rounded(way)),
      ...thread(smoothPath(slack)),
      ...needle.marks,
      ...wires.map(({ front }) => front),
    ],
    numbers: (sewn ? [one, two, three] : [one]).map((bead, at) => ({ label: String(at + 1), at: beside(bead) })),
  }
}

/** One half of a slide clasp beside the band's end: the loops at 1 and 3 are sewn, the needle goes up through the one at 5. */
function slideClasp(): ZipFigure {
  const [edge, top, layers] = [162, 14, 7]
  const { marks, hole, long } = bandEnd({ edge, top, bead: BEAD, layers, deep: 3, seed: 51, first: 1 })
  const loops = [1, 3, 5].map((layer) => ({ x: edge + 14, y: top + (layer + 0.5) * long }))
  const wires = loops.map((centre) => wireLoop(centre, 10))
  const [tubeLeft, tubeTop, tubeHigh] = [edge + 24, top + 8, layers * long - 16]
  const way = [1, 2, 3, 4, 5].map(hole)
  // Out at a bead's bottom, up through its loop, and in again at its top.
  const wraps = [0, 2].map((at) => {
    const { top: into, bottom: out } = way[at]!
    const { x } = loops[at / 2]!
    return thread(rounded([{ x: out.x, y: out.y - 8 }, { x: out.x, y: out.y + CLEAR }, { x, y: out.y + CLEAR }, { x, y: into.y - CLEAR }, { x: into.x, y: into.y - CLEAR }, { x: into.x, y: into.y + 8 }]))
  }).flat()
  const run = way.flatMap(({ top: into, bottom: out }, at) => [...(at ? [{ x: into.x, y: into.y - 4 }] : [{ x: into.x, y: into.y + 4 }]), { x: out.x, y: out.y + 4 }])
  const last = loops[2]!
  const needle = needleAt({ x: last.x, y: last.y + 3 }, 90, 'point', 97)
  const out = way.at(-1)!.bottom
  const slack = [out, { x: out.x, y: out.y + 40 }, { x: out.x + 6, y: needle.eye.y + 4 }, { x: (out.x + needle.eye.x) / 2 + 3, y: needle.eye.y + 18 }, { x: needle.eye.x - 2, y: needle.eye.y + 10 }, needle.eye]
  return {
    width: 234,
    height: 356,
    marks: [
      ...marks,
      { kind: 'metal', d: box(tubeLeft, tubeTop, 26, tubeHigh, 61) },
      { kind: 'eye', d: wobblyLine([{ x: tubeLeft + 18, y: tubeTop + 12 }, { x: tubeLeft + 18, y: tubeTop + tubeHigh / 2 }, { x: tubeLeft + 18, y: tubeTop + tubeHigh - 12 }], 62, 0.5) },
      ...wires.map(({ back }) => back),
      ...[...thread(rounded(run)), ...wraps].sort((a, b) => Number(a.kind === 'thread') - Number(b.kind === 'thread')),
      { kind: 'thread', d: smoothPath(slack) },
      ...needle.marks,
      ...wires.map(({ front }) => front),
    ],
    numbers: way.map((bead, at) => ({ label: String(at + 1), at: beside(bead) })),
  }
}

/** A bead whose hole runs across, on a stem. */
function stemBead(left: number, y: number, bead: number, seed: number): ZipMark {
  return { kind: 'body', d: box(left + 0.8, y - bead / 2 + 0.8, bead * LONG - 1.6, bead - 1.6, seed), color: 'base' }
}

/** Out of bead 1, through a stem of three beads and the small loop at its end, the needle turned back; bead 5 is the way
 * in again. `side` is where the stem points from the band's end. */
function onStem({ edge, top, bead, side, first, aside, under, rise, lift, seed }: { edge: number; top: number; bead: number; side: -1 | 1; first?: number; aside: number; under: number; rise: number; lift: number; seed: number }) {
  const { marks, hole, long } = bandEnd({ edge, top, bead, layers: 5, deep: side > 0 ? 3 : 2, seed, goes: side > 0 ? 'left' : 'right', first })
  const y = top + 2.5 * long
  const stem = [0, 1, 2].map((at) => edge + side * (4 + (at + 0.5) * long))
  const loop = { x: edge + side * (18 + 3 * long), y }
  const wire = wireLoop(loop, 10)
  const [one, five] = [hole(1), hole(3)]
  const from = start(hole, 1)
  const needle = needleAt({ x: loop.x - side * rise, y: y - bead / 2 - lift }, side > 0 ? 180 : 0, 'eye', seed + 27)
  return {
    y,
    /** Where the loop meets what it holds. */
    holds: loop.x + side * 10,
    marks: [
      ...marks,
      ...stem.map((x, at) => stemBead(x - long / 2, y, bead, seed + 10 + at)),
      wire.back,
      from.tail,
      ...thread(rounded([...from.way, { x: one.bottom.x, y }, { x: loop.x, y }, { x: loop.x, y: needle.eye.y }, needle.eye])),
      ...needle.marks,
      wire.front,
    ],
    numbers: [
      { label: '1', at: beside(one, -side * aside) },
      ...stem.map((x, at) => ({ label: String(at + 2), at: { x, y: y + under } })),
      { label: '5', at: { x: five.top.x, y: (five.top.y + five.bottom.y) / 2 } },
    ],
  }
}

/** The band's two ends, facing: the ring sewn to the middle bead of one, the bar on the other's stem. */
function toggleClasp(): ZipFigure {
  const [bead, top, edge] = [34, 40, 87]
  const { marks, hole, long } = bandEnd({ edge, top, bead, layers: 5, deep: 2, seed: 71, first: 2, flush: true })
  const { top: into, bottom: out } = hole(2)
  const y = top + 2.5 * long
  const loop = { x: edge + 13, y }
  const wire = wireLoop(loop, 9)
  const ring = { x: loop.x + 9 + 26, y }
  const from = start(hole, 2)
  const bar = onStem({ edge: 297, top, bead, side: -1, aside: 10, under: 10, rise: 8, lift: 34, seed: 74 })
  return {
    width: 384,
    height: 198,
    marks: [
      ...marks,
      { kind: 'wire', d: oval(ring, 26, 26, 70) },
      { kind: 'wire', d: oval(ring, 20.5, 20.5, 71) },
      wire.back,
      from.tail,
      ...thread(rounded([...from.way, { x: out.x, y: out.y + CLEAR }, { x: loop.x, y: out.y + CLEAR }, { x: loop.x, y: into.y - CLEAR }, { x: into.x, y: into.y - CLEAR }, { x: into.x, y }])),
      wire.front,
      ...bar.marks,
      { kind: 'metal', d: box(bar.holds - 11, bar.y - 42, 11, 84, 63) },
    ],
    numbers: bar.numbers,
  }
}

/** A button seen from its side, on its stem. */
function claspButton(): ZipFigure {
  const { marks, numbers, holds: x, y } = onStem({ edge: 162, top: 40, bead: BEAD, side: 1, first: 1, aside: NUMBER_ASIDE, under: NUMBER_UNDER, rise: 34, lift: 24, seed: 71 })
  const dome = [[0, -62], [9, -58], [22, -34], [27, 0], [22, 34], [9, 58], [0, 62], [-1, 30], [-1, 0], [-1, -30]] as const
  return {
    width: 332,
    height: 238,
    marks: [
      ...marks,
      { kind: 'metal', d: wobblyShape(dome.map(([across, down]) => ({ x: x + across, y: y + down })), 64, 0.4) },
      { kind: 'eye', d: wobblyLine([{ x: x + 9, y: y - 44 }, { x: x + 14, y: y - 22 }, { x: x + 16, y }], 65, 0.4) },
    ],
    numbers,
  }
}

/** A ring of beads that starts and ends at `mouth`, on the side the band is, and how their thread runs. */
function beadLoop({ mouth, centre, radius, bead, seed }: { mouth: readonly [Point, Point]; centre: Point; radius: number; bead: number; seed: number }) {
  const side = Math.sign(mouth[0].x - centre.x)
  const open = 0.42
  const round = Array.from({ length: 25 }, (_, at): Point => {
    const angle = open + ((2 * Math.PI - 2 * open) * at) / 24
    return { x: centre.x + side * radius * Math.cos(angle), y: centre.y - radius * Math.sin(angle) }
  })
  const line = [mouth[0], ...round, mouth[1]]
  const lengths = line.map((point, at) => (at ? Math.hypot(point.x - line[at - 1]!.x, point.y - line[at - 1]!.y) : 0))
  const whole = lengths.reduce((sum, length) => sum + length, 0)
  const along = (distance: number) => {
    let [at, left] = [1, distance]
    while (at < line.length - 1 && left > lengths[at]!) left -= lengths[at++]!
    const [from, to] = [line[at - 1]!, line[at]!]
    const share = left / lengths[at]!
    return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, turn: Math.atan2(to.y - from.y, to.x - from.x) }
  }
  // A little bare thread at either end, where the two would lie on each other.
  const bare = bead * 0.4
  const count = Math.round((whole - 2 * bare) / (bead * LONG))
  const [half, wide] = [(bead * LONG) / 2 - 0.6, bead / 2 - 0.6]
  const beads = Array.from({ length: count }, (_, at): ZipMark => {
    const { x, y, turn } = along(bare + ((whole - 2 * bare) * (at + 0.5)) / count)
    const corner = (a: number, b: number) => ({ x: x + a * Math.cos(turn) - b * Math.sin(turn), y: y + a * Math.sin(turn) + b * Math.cos(turn) })
    const soft = bead / 9
    const shape = [corner(-half + soft, -wide), corner(half - soft, -wide), corner(half, -wide + soft), corner(half, wide - soft), corner(half - soft, wide), corner(-half + soft, wide), corner(-half, wide - soft), corner(-half, -wide + soft)]
    return { kind: 'body', d: wobblyShape(shape, seed + at, 0.3), color: 'base' }
  })
  return { beads, line }
}

/** The loop at the band's other end, the button's place dashed in it. */
function claspLoop(): ZipFigure {
  const [edge, top, layers, bead] = [120, 48, 5, 34]
  const { marks, hole, long } = bandEnd({ edge, top, bead, layers, deep: 3, seed: 73, first: 1 })
  const [one, two] = [hole(1), hole(3)]
  const y = top + 2.5 * long
  const centre = { x: edge + 104, y }
  const ring = { mouth: [{ x: edge + 5, y: y - long / 2 + 5 }, { x: edge + 5, y: y + long / 2 - 5 }] as const, centre, radius: 78, bead, seed: 101 }
  const loop = beadLoop(ring)
  const { line } = loop
  const from = start(hole, 1)
  const needle = needleAt({ x: two.bottom.x + 44, y: two.bottom.y + 44 }, -20, 'eye', 99)
  return {
    width: 322,
    height: 236,
    marks: [
      ...marks,
      { kind: 'gap', d: oval(centre, 54, 54, 66) },
      ...loop.beads,
      from.tail,
      ...thread(rounded([...from.way, { x: one.bottom.x, y: line[0]!.y }, line[0]!])),
      ...thread(smoothPath(line)),
      ...thread(rounded([line.at(-1)!, { x: two.top.x, y: line.at(-1)!.y }, { x: two.top.x, y: two.top.y + 4 }])),
      { kind: 'thread', d: smoothPath([two.bottom, { x: two.bottom.x + 3, y: two.bottom.y + 24 }, { x: two.bottom.x + 20, y: two.bottom.y + 40 }, needle.eye]) },
      ...needle.marks,
    ],
    numbers: [one, two].map((bead, at) => ({ label: String(at + 1), at: beside(bead, at ? 0 : -10) })),
  }
}

/** By their `::drawing[name]`. */
export const CLASP_FIGURES = {
  'slide-kind': slideKind(),
  ...CLASP_KINDS,
  'slide-first': slideSewing(false),
  'slide-next': slideSewing(true),
  // Only in the translations, until they follow the English again.
  'slide-clasp': slideClasp(),
  'toggle-clasp': toggleClasp(),
  'clasp-button': claspButton(),
  'clasp-loop': claspLoop(),
} satisfies Record<string, ZipFigure>
