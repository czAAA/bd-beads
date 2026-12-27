import { smoothPath, wobblyLine, wobblyShape, type Point } from './handDrawn'
import { heading, threaded } from './beadSketch'
import { flatBead, LONG, rounded, strokes, thread, type ZipFigure, type ZipMark } from './zipFigures'

// The Drawings of "Add a clasp" (HandDrawn card). A band lies flat, its beads' holes up; the beads that stand out of its
// end are in the odd layers, layer 0 being the top edge.

const BEAD = 46
/** From a bead's middle to its number, clear of the thread down it. */
const NUMBER_ASIDE = 13
/** The same, under a thread that runs across it. */
const NUMBER_UNDER = 14
/** How far past a bead's hole the thread turns. */
const CLEAR = 6

const standsOut = (layer: number) => layer % 2 === 1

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
 * the band goes on to the left of it, or to the right. */
function bandEnd({ edge, top, bead, layers, deep, seed, goes = 'left', first }: { edge: number; top: number; bead: number; layers: number; deep: number; seed: number; goes?: 'left' | 'right'; first?: number }) {
  const long = bead * LONG
  const side = goes === 'left' ? -1 : 1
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

/** The bar of a toggle or a button seen from its side, on a stem of three beads: the thread out of 1, through the stem and
 * the small loop, the needle turned back. */
function onStem(what: 'bar' | 'button'): ZipFigure {
  const [edge, top, layers] = [162, 14, 5]
  const { marks, hole, long } = bandEnd({ edge, top, bead: BEAD, layers, deep: 3, seed: 71, first: 1 })
  const y = top + 2.5 * long
  const stem = [0, 1, 2].map((at) => edge + 4 + at * long)
  const loop = { x: edge + 4 + 3 * long + 14, y }
  const wire = wireLoop(loop, 10)
  const [one, five] = [hole(1), hole(3)]
  const right = loop.x + 10
  const piece: ZipMark[] = what === 'bar'
    ? [{ kind: 'metal', d: box(right, y - 80, 14, 160, 63) }]
    : [
        { kind: 'metal', d: wobblyShape([{ x: right, y: y - 62 }, { x: right + 9, y: y - 58 }, { x: right + 22, y: y - 34 }, { x: right + 27, y }, { x: right + 22, y: y + 34 }, { x: right + 9, y: y + 58 }, { x: right, y: y + 62 }, { x: right - 1, y: y + 30 }, { x: right - 1, y }, { x: right - 1, y: y - 30 }], 64, 0.4) },
        { kind: 'eye', d: wobblyLine([{ x: right + 9, y: y - 44 }, { x: right + 14, y: y - 22 }, { x: right + 16, y }], 65, 0.4) },
      ]
  const needle = needleAt({ x: loop.x - 34, y: y - BEAD / 2 - 24 }, 180, 'eye', 98)
  return {
    width: 332,
    height: 212,
    marks: [
      ...marks,
      ...stem.map((left, at) => stemBead(left, y, BEAD, 81 + at)),
      ...piece,
      wire.back,
      ...thread(rounded([{ x: one.top.x, y: one.top.y + 4 }, { x: one.bottom.x, y }, { x: loop.x, y }, { x: loop.x, y: needle.eye.y }, needle.eye])),
      ...needle.marks,
      wire.front,
    ],
    numbers: [
      { label: '1', at: beside(one) },
      ...stem.map((left, at) => ({ label: String(at + 2), at: { x: left + long / 2, y: y + NUMBER_UNDER } })),
      { label: '5', at: { x: five.top.x, y: (five.top.y + five.bottom.y) / 2 } },
    ],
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
  const needle = needleAt({ x: two.bottom.x + 44, y: two.bottom.y + 44 }, -20, 'eye', 99)
  return {
    width: 322,
    height: 236,
    marks: [
      ...marks,
      { kind: 'gap', d: oval(centre, 54, 54, 66) },
      ...loop.beads,
      ...thread(rounded([{ x: one.bottom.x, y: one.bottom.y - 4 }, { x: one.bottom.x, y: line[0]!.y }, line[0]!])),
      ...thread(smoothPath(line)),
      ...thread(rounded([line.at(-1)!, { x: two.top.x, y: line.at(-1)!.y }, { x: two.top.x, y: two.top.y + 4 }])),
      { kind: 'thread', d: smoothPath([two.bottom, { x: two.bottom.x + 3, y: two.bottom.y + 24 }, { x: two.bottom.x + 20, y: two.bottom.y + 40 }, needle.eye]) },
      ...needle.marks,
    ],
    numbers: [one, two].map((bead, at) => ({ label: String(at + 1), at: { x: bead.top.x, y: (bead.top.y + bead.bottom.y) / 2 } })),
  }
}

/** The three clasps, closed, each between the two ends of its band: the first on a wide band, the others on a narrow one. */
function claspKinds(): ZipFigure {
  const [bead, deep, y] = [17, 3, 54]
  const long = bead * LONG
  const strip = bead * (deep + 0.5)
  const apart = 34
  const between = (left: number, right: number, layers: number, seed: number) => {
    const top = y - (layers * long) / 2
    return [
      ...bandEnd({ edge: left, top, bead, layers, deep, seed }).marks,
      ...bandEnd({ edge: right, top, bead, layers, deep, seed: seed + 9, goes: 'right' }).marks,
    ]
  }
  const circle = (centre: Point, radius: number, seed = 67): ZipMark => ({ kind: 'wire', d: oval(centre, radius, radius, seed) })
  const stem = (from: number, count: number, seed: number) => Array.from({ length: count }, (_, at) => stemBead(from + at * long, y, bead, seed + at))

  const slide = strip + 1
  const slideRight = slide + 38
  const loops = [-2, 0, 2].flatMap((layer) => [slide + 5, slideRight - 5].map((x) => circle({ x, y: y + layer * long }, 4.5)))
  const high = 7 * long - 6

  // The bar lies across its ring, its stem over the ring's edge.
  const toggle = slideRight + strip + apart + strip
  const ring = { x: toggle + 21, y }
  const toggleRight = ring.x + 5 + 3 * long - 6

  const button = toggleRight + strip + apart + strip
  const middle = { x: button + 42, y }
  const buttonRight = middle.x + 44
  const holder = beadLoop({ mouth: [{ x: buttonRight + 7, y: y - long / 4 }, { x: buttonRight + 7, y: y + long / 4 }], centre: middle, radius: 30, bead, seed: 121 })

  return {
    width: Math.ceil(buttonRight + strip + 2),
    height: 146,
    marks: [
      ...between(slide, slideRight, 7, 201),
      ...loops,
      { kind: 'metal', d: box(slide + 9, y - high / 2, 20, high, 68) },
      { kind: 'eye', d: wobblyLine([{ x: slide + 19, y: y - high / 2 + 5 }, { x: slide + 19, y }, { x: slide + 19, y: y + high / 2 - 5 }], 69, 0.4) },
      ...between(toggle, toggleRight, 5, 301),
      circle({ x: toggle - 3, y }, 4.5),
      circle(ring, 20, 70),
      circle(ring, 15.5, 71),
      ...stem(ring.x + 5, 3, 131),
      { kind: 'metal', d: box(ring.x - 4, y - 32, 8, 64, 72) },
      ...between(button, buttonRight, 5, 401),
      ...stem(button - 6, 2, 141),
      { kind: 'thread', d: smoothPath(holder.line) },
      ...holder.beads,
      { kind: 'metal', d: oval(middle, 20, 20, 74) },
      { kind: 'eye', d: smoothPath([{ x: middle.x - 12, y: y - 4 }, { x: middle.x - 7, y: y - 11 }, { x: middle.x + 1, y: y - 14 }]) },
    ],
    numbers: [(slide + slideRight) / 2, (toggle + toggleRight) / 2, (button + buttonRight) / 2].map((x, at) => ({ label: String(at + 1), at: { x, y: 130 } })),
  }
}

/** By their `::drawing[name]`. */
export const CLASP_FIGURES = {
  'clasp-kinds': claspKinds(),
  'slide-clasp': slideClasp(),
  'toggle-bar': onStem('bar'),
  'clasp-button': onStem('button'),
  'clasp-loop': claspLoop(),
} satisfies Record<string, ZipFigure>
