import { DELICA_BOX, FILL_OFFSET, type Point } from './handDrawn'

// The HandDrawn steps of weaving and finishing (ticket 1401; HandDrawn card, Drawings): Delicas from the side as a peyote
// band lies, the thread's path, a needle and a clasp. A sketch is data drawn by BeadSketch.vue: its box, its beads, and
// the strokes behind and in front of them. Every bead is the same upright pen; only its role (its color) changes.

/** A bead's role in a Drawing (Sea glass): most beads are `base`, the one the text is about is `this-one` (at most one
 * per Drawing), a second pattern color is `second`. */
type Role = 'base' | 'this-one' | 'second'

/** A Delica in a sketch: its box's top left (`DELICA_BOX`) and its role. */
interface SketchBead {
  at: Point
  color: Role
}

/** One run of the needle (a Thread loop; HandDrawn card, Sequence numbers): its beads in order, and its way through them.
 * A bead is the object in the sketch's `beads`, so one in two loops is one bead passed twice. Numbers, arrowheads and
 * crossing threads are worked out from the loops (`sequenceOf`, `crossings`), never placed by hand: add loops, nothing more. */
interface SketchLoop {
  beads: readonly SketchBead[]
  direction: 'left' | 'right'
}

/** A stroke of a sketch: a connecting line (thread; `wobble` is how far it wavers, 1.2px unless said), a shape's outline
 * over its marker fill (none: the outline alone), or an inner line describing form (a needle's eye). */
export type SketchStroke =
  | { kind: 'thread'; points: Point[]; wobble?: number; dashed?: boolean }
  | { kind: 'shape'; points: Point[]; color?: 'muted' }
  | { kind: 'inner'; points: Point[] }

export interface BeadSketchLayout {
  width: number
  height: number
  /** The sketch's own seed: its strokes take theirs from it. */
  seed: number
  /** Drawn behind the beads: the thread passes behind them and through their holes. */
  back: SketchStroke[]
  beads: SketchBead[]
  /** Drawn over the beads: the thread showing at each bead's ends, a needle, a thread wrapped round a clasp's loop. */
  front: SketchStroke[]
  /** The needle's runs through the beads, at most `MAX_LOOPS`, numbering at most `MAX_NUMBERED` beads. A sketch with none
   * (a clasp, a half-hitch) has no numbers. The thread in `back` still says where it bends between them; a test checks
   * it runs through each loop's beads in the loop's order and direction. */
  loops?: SketchLoop[]
}

/** The crowding cap of a Drawing's sequence (HandDrawn card): a longer sequence splits into two Drawings.
 * @internal Its test checks every sketch against it. */
export const MAX_LOOPS = 3
/** @internal Its test checks every sketch against it. */
export const MAX_NUMBERED = 12

/** A peyote band's step across and up (holes across the band): beads 46px apart, centre to centre (the bead and an 8px
 * gap where the thread shows; `--drawing-bead-pitch`), and a bead's height, a row's beads standing half a bead above or
 * below their neighbours. */
const PITCH = { x: 46, y: DELICA_BOX.height - 6 }
/** From a bead's box to its hole's middle, and from there to either end of the hole. */
const HOLE = { x: DELICA_BOX.width / 2, y: DELICA_BOX.height / 2, half: DELICA_BOX.width / 2 - DELICA_BOX.inset }
/** How much of the thread shows over a bead's fill, in from each end of its hole. */
const THREAD_IN = 6
/** Where two threads through one bead run: this far above and below the hole (x-ray), for two passes. */
const XRAY_GAP = 6
/** A loop's arrowhead: long, and wide across its base; its loop's number sits clear of every bead, beside the thread. */
const ARROW = { length: 9, width: 8 }
const NUMBER_CLEARANCE = 9
/** The needle: 94px long, its eye this far (`--drawing-needle-gap`) past the thread's last bead. */
const NEEDLE_LENGTH = 94
const NEEDLE_GAP = 76

/** Where a band's bead sits: `column` across from the band's left at `origin`, `half` half beads up from its bottom.
 * @internal Its test checks the band's pitch. */
export function bandBead(origin: Point, column: number, half: number): Point {
  return { x: origin.x + column * PITCH.x, y: origin.y - (half * PITCH.y) / 2 }
}

/** A bead's hole, entered at one end and left at the other: `right` runs left to right.
 * @internal Its test checks the thread's way through. */
export function through(at: Point, direction: 'left' | 'right'): Point[] {
  const middle = { x: at.x + HOLE.x, y: at.y + HOLE.y }
  const [enter, leave] = [middle.x - HOLE.half, middle.x + HOLE.half]
  return direction === 'right' ? [{ x: enter, y: middle.y }, { x: leave, y: middle.y }] : [{ x: leave, y: middle.y }, { x: enter, y: middle.y }]
}

/** A bead's hole's middle. */
function holeOf(at: Point): Point {
  return { x: at.x + HOLE.x, y: at.y + HOLE.y }
}

/** A beading needle from its eye along `direction` (a unit vector): a long thin body, a rounded eye end, its eye an
 * inner line, and the thread through the eye with a short tail falling back along the underside. */
function needle(eye: Point, direction: Point): SketchStroke[] {
  const along = direction
  // `across` is the needle's underside, whichever way it points.
  const sign = along.x >= 0 ? 1 : -1
  const across = { x: -along.y * sign, y: along.x * sign }
  const point = (share: number, side: number) => ({
    x: eye.x + along.x * share * NEEDLE_LENGTH + across.x * side,
    y: eye.y + along.y * share * NEEDLE_LENGTH + across.y * side,
  })
  const body = [point(1, 0), point(0.7, -2.4), point(0.3, -3), point(0.06, -3.4), point(-0.02, 0), point(0.06, 3.4), point(0.3, 3), point(0.7, 2.4)]
  return [
    { kind: 'thread', points: [point(0.05, 0), point(-0.02, 1.5), point(-0.12, 6), point(-0.3, 10)], wobble: 0.4 },
    { kind: 'shape', points: body, color: 'muted' },
    { kind: 'inner', points: [point(0.05, -1.2), point(0.05 + 4 / NEEDLE_LENGTH, 0), point(0.05, 1.2)] },
  ]
}

/** What follows a thread that leaves its last bead at `exit` heading `direction` (a unit vector): bare thread to the
 * needle's eye (`approach`, to add to the thread's path) and the threaded needle. */
function threaded(exit: Point, direction: Point): { approach: Point[]; strokes: SketchStroke[] } {
  const at = (distance: number) => ({ x: exit.x + direction.x * distance, y: exit.y + direction.y * distance })
  return { approach: [at(NEEDLE_GAP / 2), at(NEEDLE_GAP)], strokes: needle(at(NEEDLE_GAP), direction) }
}

/** A unit vector `degrees` above the way right. */
const heading = (degrees: number): Point => ({ x: Math.cos((degrees * Math.PI) / 180), y: -Math.sin((degrees * Math.PI) / 180) })

/** The thread showing over each bead's fill, `THREAD_IN` in from each end of the hole it runs through: found where a
 * thread's path goes from one end of a bead's hole to the other. */
function stubs(back: readonly SketchStroke[], beads: readonly SketchBead[]): SketchStroke[] {
  const near = (a: Point, b: Point) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01
  return beads.flatMap(({ at }) => {
    const [start, end] = through(at, 'right') as [Point, Point]
    const stub = (from: Point, towards: number): SketchStroke => ({ kind: 'thread', points: [from, { x: from.x + towards * THREAD_IN, y: from.y }], wobble: 0 })
    return back.flatMap((stroke) => {
      if (stroke.kind !== 'thread') return []
      const runs = stroke.points.some((point, index) => {
        const next = stroke.points[index + 1]
        return next !== undefined && ((near(point, start) && near(next, end)) || (near(point, end) && near(next, start)))
      })
      return runs ? [stub(start, 1), stub(end, -1)] : []
    })
  })
}

/** How many times the needle goes through each bead of a sketch's loops, a bead in none counting 0 (it isn't there). */
function passesOf(loops: readonly SketchLoop[]): Map<SketchBead, number> {
  const passes = new Map<SketchBead, number>()
  for (const bead of loops.flatMap((loop) => loop.beads)) passes.set(bead, (passes.get(bead) ?? 0) + 1)
  return passes
}

/** Two or more threads through one bead, each shown over its fill (x-ray): the earlier pass below, the later above, 6px
 * apart (12px for three), each a solid `THREAD_IN` at either end and dashed between, so the bead's number fits between
 * the threads. They stand in for the single thread's ends of a bead passed once. */
function crossings(loops: readonly SketchLoop[]): SketchStroke[] {
  const passes = passesOf(loops)
  const seen = new Map<SketchBead, number>()
  return loops.flatMap((loop) =>
    loop.beads.flatMap((bead) => {
      const total = passes.get(bead)!
      if (total < 2) return []
      const pass = seen.get(bead) ?? 0
      seen.set(bead, pass + 1)
      const [start, end] = through(bead.at, 'right') as [Point, Point]
      const y = start.y + (((total - 1) / 2 - pass) * 2 * XRAY_GAP)
      const [a, b] = [THREAD_IN, end.x - start.x - THREAD_IN]
      const run = (from: number, to: number, dashed?: true): SketchStroke => ({ kind: 'thread', points: [{ x: start.x + from, y }, { x: start.x + to, y }], wobble: 0, ...(dashed && { dashed }) })
      return [run(0, a), run(a, b, true), run(b, end.x - start.x)]
    }),
  )
}

/** A sketch with the thread shown at its beads' ends, drawn over them: a bead the needle passes twice shows both threads
 * (`crossings`) instead of the one. */
function finished(layout: BeadSketchLayout): BeadSketchLayout {
  const passes = passesOf(layout.loops ?? [])
  const once = layout.beads.filter((bead) => (passes.get(bead) ?? 0) < 2)
  return { ...layout, front: [...stubs(layout.back, once), ...crossings(layout.loops ?? []), ...layout.front] }
}

/** What a sketch's loops say to draw (BeadSketch.vue), all of it worked out here. */
export interface Sequence {
  /** Each bead the needle goes through, numbered 1, 2, 3 in the order of its first pass, `at` the middle of its fill. */
  numbers: { label: string; at: Point }[]
  /** Each loop, numbered 1, 2, 3, its number beside where it starts and its arrowhead (three points, tip last) on the
   * thread there, along the loop's direction. */
  loops: { label: string; at: Point; arrow: Point[] }[]
}

/** Numbers, loop numbers and arrowheads of a sketch's loops (HandDrawn card, Drawings › Sequence numbers). A bead the
 * needle goes through again keeps the number of its first pass; a bead in no loop has none. */
export function sequenceOf(layout: BeadSketchLayout): Sequence {
  const numbered = new Map<SketchBead, number>()
  for (const bead of (layout.loops ?? []).flatMap((loop) => loop.beads)) {
    if (!layout.beads.includes(bead)) throw new Error('a loop names a bead the sketch does not have')
    if (!numbered.has(bead)) numbered.set(bead, numbered.size + 1)
  }
  const numbers = [...numbered].map(([bead, number]) => ({
    label: String(number),
    at: { x: bead.at.x + DELICA_BOX.width / 2 + FILL_OFFSET.x, y: bead.at.y + DELICA_BOX.height / 2 + FILL_OFFSET.y },
  }))
  const clear = (point: Point) =>
    point.x > 8 && point.y > 8 && point.x < layout.width - 8 && point.y < layout.height - 8 &&
    layout.beads.every(({ at }) => point.x < at.x + DELICA_BOX.inset - NUMBER_CLEARANCE || point.x > at.x + DELICA_BOX.width - DELICA_BOX.inset + NUMBER_CLEARANCE || point.y < at.y + DELICA_BOX.inset - NUMBER_CLEARANCE || point.y > at.y + DELICA_BOX.height - DELICA_BOX.inset + NUMBER_CLEARANCE)
  const loops = (layout.loops ?? []).map((loop, index) => {
    const way = loop.direction === 'right' ? 1 : -1
    const [from] = through(loop.beads[0]!.at, loop.direction) as [Point, Point]
    // Beside the thread where it starts: behind the start, above or below it, then further and straight over it.
    const candidates = [22, 32, 44].flatMap((reach) => [
      { x: from.x - way * reach * 0.6, y: from.y - reach },
      { x: from.x - way * reach * 0.6, y: from.y + reach },
      { x: from.x - way * reach, y: from.y - reach * 0.4 },
      { x: from.x + way * reach * 0.4, y: from.y - reach },
      { x: from.x + way * reach * 0.4, y: from.y + reach },
    ])
    const at = candidates.find(clear) ?? candidates[0]!
    const arrow = [
      { x: from.x, y: from.y - ARROW.width / 2 },
      { x: from.x, y: from.y + ARROW.width / 2 },
      { x: from.x + way * ARROW.length, y: from.y },
    ]
    return { label: String(index + 1), at, arrow }
  })
  return { numbers, loops }
}

/** A loop of wire or a ring round `centre`: its key points, clockwise from the top. */
function ring(centre: Point, radius: number): Point[] {
  return Array.from({ length: 8 }, (_, at) => {
    const angle = (at * Math.PI) / 4 - Math.PI / 2
    return { x: centre.x + Math.cos(angle) * radius, y: centre.y + Math.sin(angle) * radius }
  })
}

/** Beads `{ column, half, role }` of a band at `origin`. */
function band(origin: Point, beads: readonly (readonly [number, number, Role])[]): SketchBead[] {
  return beads.map(([column, half, color]) => ({ at: bandBead(origin, column, half), color }))
}

/** A thread's path: its legs in turn, each a point it bends round or a bead's hole (`through`) it runs along. */
function path(...legs: (Point | Point[])[]): Point[] {
  return legs.flat()
}
const right = (bead: SketchBead) => through(bead.at, 'right')
const left = (bead: SketchBead) => through(bead.at, 'left')

// Start a peyote band: the stop bead, then rows 1 and 2 strung in one go. Six beads wide, even count.
const START = { x: 62, y: 30 }
const FIRST_STRING = band(START, [
  [0, 0, 'base'],
  [1, 0, 'base'],
  [2, 0, 'base'],
  [3, 0, 'base'],
  [4, 0, 'base'],
  [5, 0, 'this-one'],
])
const STOP_AT = bandBead(START, -1, 0)
const stopHole = holeOf(STOP_AT)
const firstStringNeedle = threaded(right(FIRST_STRING.at(-1)!)[1]!, heading(0))

const PEYOTE_FIRST_STRING = finished({
  width: 516,
  height: 110,
  seed: 101,
  back: [
    {
      kind: 'thread',
      points: path(
        { x: 0, y: stopHole.y + 26 },
        { x: stopHole.x - 24, y: stopHole.y + 4 },
        through(STOP_AT, 'right'),
        // Once more round and through the stop bead, the loop that holds it.
        { x: stopHole.x + 24, y: stopHole.y - 10 },
        { x: stopHole.x + 8, y: stopHole.y - 34 },
        { x: stopHole.x - 14, y: stopHole.y - 32 },
        { x: stopHole.x - 26, y: stopHole.y - 8 },
        through(STOP_AT, 'right'),
        FIRST_STRING.flatMap(right),
        firstStringNeedle.approach,
      ),
    },
  ],
  beads: [{ at: STOP_AT, color: 'second' }, ...FIRST_STRING],
  front: firstStringNeedle.strokes,
  // The stop bead is already on the thread: the numbers count the beads picked up.
  loops: [{ beads: FIRST_STRING, direction: 'right' }],
})

// Row 3: pick up a bead, skip the last bead strung, go through the next. The skipped beads drop to row 1, those gone
// through rise to row 2, and row 3's beads sit on the dropped ones.
const ROW_BAND = { x: 172, y: 113 }
const rowsOneTwo = band(ROW_BAND, [
  [0, 1, 'base'],
  [1, 0, 'base'],
  [2, 1, 'base'],
  [3, 0, 'base'],
  [4, 1, 'base'],
  [5, 0, 'base'],
])
const rowThree = band(ROW_BAND, [
  [5, 2, 'this-one'],
  [3, 2, 'second'],
  [1, 2, 'second'],
])
/** The stop bead, left of the first bead strung and hanging a little lower on the tail. */
const rowStop: SketchBead = { at: bandBead(ROW_BAND, -1, -1), color: 'second' }
const [b1, , b3, , b5, b6] = rowsOneTwo as [SketchBead, SketchBead, SketchBead, SketchBead, SketchBead, SketchBead]
const [r3a, r3b, r3c] = rowThree as [SketchBead, SketchBead, SketchBead]
/** Rows 1 and 2 from the tail, then row 3 back from the right: up round the last bead strung, through each new bead and
 * the risen bead after it, out of the first bead strung. */
const ROW_THREE_THREAD = path(
  { x: rowStop.at.x - 14, y: holeOf(rowStop.at).y + 24 },
  right(rowStop),
  rowsOneTwo.flatMap(right),
  { x: holeOf(b6.at).x + 26, y: holeOf(b6.at).y - 12 },
  left(r3a),
  left(b5),
  left(r3b),
  left(b3),
  left(r3c),
  left(b1),
)
const rowThreeNeedle = threaded(left(b1)[1]!, heading(180))

const PEYOTE_ROW_THREE = finished({
  width: 460,
  height: 192,
  seed: 201,
  back: [{ kind: 'thread', points: path(ROW_THREE_THREAD, rowThreeNeedle.approach) }],
  beads: [rowStop, ...rowsOneTwo, ...rowThree],
  front: rowThreeNeedle.strokes,
  // Loop 1 strings rows 1 and 2 (1 to 6); loop 2 picks up 7, skips 6, goes through 5, and so on back to 1.
  loops: [
    { beads: rowsOneTwo, direction: 'right' },
    { beads: [r3a, b5, r3b, b3, r3c, b1], direction: 'left' },
  ],
})

// Row 4: no step-up. Pick up a bead and go back through the last bead of row 3, the one standing up at this end.
const rowFourBead: SketchBead = { at: bandBead(ROW_BAND, 0, 3), color: 'this-one' }
const b1Hole = holeOf(b1.at)
const rowFourNeedle = threaded(right(r3c)[1]!, heading(30))
/** Row 3 again, with the new bead now the one the text is about. */
const rowThreeDone: SketchBead[] = rowThree.map((bead) => ({ ...bead, color: 'second' }))
const [d3a, d3b, d3c] = rowThreeDone as [SketchBead, SketchBead, SketchBead]

const PEYOTE_ROW_FOUR = finished({
  width: 460,
  height: 192,
  seed: 301,
  back: [
    {
      kind: 'thread',
      points: path(ROW_THREE_THREAD, { x: b1Hole.x - 28, y: b1Hole.y - 12 }, right(rowFourBead), right(r3c), rowFourNeedle.approach),
    },
  ],
  beads: [rowStop, ...rowsOneTwo, ...rowThreeDone, rowFourBead],
  front: rowFourNeedle.strokes,
  // Rows 1 to 3 as before (loops 1 and 2), then loop 3: pick up 10 and go through 9, row 3's last bead.
  loops: [
    { beads: rowsOneTwo, direction: 'right' },
    { beads: [d3a, b5, d3b, b3, d3c, b1], direction: 'left' },
    { beads: [rowFourBead, d3c], direction: 'right' },
  ],
})

// Following the pattern: six rows woven, row 7 begun from the right. The next bead is on the thread, lifted over the gap
// it settles into, and the needle goes on from it.
const FOLLOW_BAND = { x: 40, y: 190 }
/** Rows 1 to 6, with a stripe of `second` climbing across them along peyote's diagonal. */
const wovenRows = band(
  FOLLOW_BAND,
  [0, 1, 2, 3, 4, 5].flatMap((half) =>
    [0, 1, 2, 3, 4, 5].filter((column) => column % 2 !== half % 2).map((column) => [column, half, (((column - half) % 6) + 6) % 6 === 1 ? 'second' : 'base'] as const),
  ),
)
/** The woven bead `column` across and `half` half beads up. */
const wovenBead = (column: number, half: number): SketchBead => {
  const place = bandBead(FOLLOW_BAND, column, half)
  return wovenRows.find(({ at }) => at.x === place.x && at.y === place.y)!
}
const rowSevenFirst: SketchBead = { at: bandBead(FOLLOW_BAND, 5, 6), color: 'base' }
/** Lifted off the gap it settles into, up the thread. */
const onNeedle: SketchBead = { at: { x: bandBead(FOLLOW_BAND, 3, 6).x, y: bandBead(FOLLOW_BAND, 3, 6).y - 30 }, color: 'this-one' }
const [lastWovenEnd, pickedUpEnd] = [left(wovenBead(4, 5))[1]!, left(onNeedle)[0]!]
const followNeedle = threaded(left(onNeedle)[1]!, heading(180))

const PEYOTE_NEXT_BEAD = finished({
  width: 340,
  height: 250,
  seed: 401,
  back: [
    {
      kind: 'thread',
      // Row 6 ends out of row 5's bead at the edge, turns up into row 7's first bead and back through row 6's last, then
      // up into the bead picked up and on.
      points: path(
        right(wovenBead(4, 5)),
        right(wovenBead(5, 4)),
        { x: holeOf(wovenBead(5, 4).at).x + 30, y: holeOf(wovenBead(5, 4).at).y - 30 },
        left(rowSevenFirst),
        left(wovenBead(4, 5)),
        { x: lastWovenEnd.x - 6, y: lastWovenEnd.y - 8 },
        { x: pickedUpEnd.x + 6, y: pickedUpEnd.y + 24 },
        { x: pickedUpEnd.x + 7, y: pickedUpEnd.y + 8 },
        left(onNeedle),
        followNeedle.approach,
      ),
    },
  ],
  beads: [...wovenRows, rowSevenFirst, onNeedle],
  front: followNeedle.strokes,
  // Loop 1 comes out of row 6's last bead (1) and goes through row 5's edge bead (2); loop 2 picks up 3, skips 2, goes back
  // through 1 (two threads), and picks up 4, the bead on the needle. The woven beads the needle leaves alone have no number.
  loops: [
    { beads: [wovenBead(4, 5), wovenBead(5, 4)], direction: 'right' },
    { beads: [rowSevenFirst, wovenBead(4, 5), onNeedle], direction: 'left' },
  ],
})

// Zip the ends: the last row's beads standing up between the first row's, the thread zigzagging from one to the other.
const ZIP_END = { x: 30, y: 128 }
const ZIP_START = { x: 30, y: 46 }
const endEdge = band(ZIP_END, [
  [1, 0, 'base'],
  [3, 0, 'base'],
  [5, 0, 'base'],
  [0, 1, 'base'],
  [2, 1, 'base'],
  [4, 1, 'base'],
])
const startEdge = band(ZIP_START, [
  [1, 0, 'second'],
  [3, 0, 'second'],
  [5, 0, 'this-one'],
  [0, 1, 'second'],
  [2, 1, 'second'],
  [4, 1, 'second'],
])
const [e0, e2, e4] = endEdge.slice(3) as [SketchBead, SketchBead, SketchBead]
const [s1, s3, s5] = startEdge.slice(0, 3) as [SketchBead, SketchBead, SketchBead]
const zipNeedle = threaded(right(s5)[1]!, heading(0))

const PEYOTE_ZIP = finished({
  width: 482,
  height: 200,
  seed: 501,
  back: [
    {
      kind: 'thread',
      points: path({ x: 0, y: holeOf(e0.at).y + 20 }, right(e0), right(s1), right(e2), right(s3), right(e4), right(s5), zipNeedle.approach),
    },
  ],
  beads: [...startEdge, ...endEdge],
  front: zipNeedle.strokes,
  // One loop, the zigzag: 1 (last row, at the edge), 2 (row 1), 3, 4, 5 and 6 (row 1's last, the one the text is about).
  loops: [{ beads: [e0, s1, e2, s3, e4, s5], direction: 'right' }],
})

// Weave in a tail: back through beads the thread already runs through, here along a row's zigzag to the band's edge.
const WEAVE_BAND = { x: 175, y: 140 }
const wovenIn = band(WEAVE_BAND, [
  [5, 2, 'this-one'],
  [4, 1, 'second'],
  [3, 2, 'second'],
  [2, 1, 'second'],
  [1, 2, 'second'],
  [0, 1, 'second'],
])
const weaveRest = band(WEAVE_BAND, [
  [1, 0, 'base'],
  [3, 0, 'base'],
  [5, 0, 'base'],
  [0, 3, 'base'],
  [2, 3, 'base'],
  [4, 3, 'base'],
])
const tailEnters = holeOf(wovenIn[0]!.at)
const weaveNeedle = threaded(left(wovenIn.at(-1)!)[1]!, heading(180))

const WEAVE_IN_TAIL = finished({
  width: 490,
  height: 200,
  seed: 601,
  back: [
    {
      kind: 'thread',
      points: path({ x: 490, y: tailEnters.y + 46 }, { x: tailEnters.x + 34, y: tailEnters.y + 6 }, wovenIn.flatMap(left), weaveNeedle.approach),
    },
  ],
  beads: [...weaveRest, ...wovenIn],
  front: weaveNeedle.strokes,
  // One loop: in at 1, along the zigzag, the needle ending it at 6.
  loops: [{ beads: wovenIn, direction: 'left' }],
})

// A half-hitch: the tail comes out of bead 1 and goes under the thread between two beads, then through the loop it makes
// and on into bead 2.
const HITCH_LEFT = { x: 10, y: 34 }
const HITCH_RIGHT = { x: 140, y: 34 }
const hitchLeft = holeOf(HITCH_LEFT)
const hitchRight = holeOf(HITCH_RIGHT)
/** Where the tail wraps the thread between the beads. */
const KNOT = { x: (hitchLeft.x + hitchRight.x) / 2, y: hitchLeft.y }
/** The beads the tail comes out of (1) and goes into (2), in the row below the work's thread. */
const hitchOut: SketchBead = { at: { x: HITCH_LEFT.x, y: 104 }, color: 'base' }
const hitchIn: SketchBead = { at: { x: HITCH_RIGHT.x, y: 104 }, color: 'this-one' }
/** Where the tail enters bead 2. */
const hitchInEnter = through(hitchIn.at, 'right')[0]!
const hitchNeedle = threaded(right(hitchIn)[1]!, heading(0))

const HALF_HITCH = finished({
  width: 360,
  height: 180,
  seed: 701,
  back: [
    // The work's thread, from one bead to the next.
    { kind: 'thread', points: path({ x: 0, y: hitchLeft.y + 2 }, through(HITCH_LEFT, 'right'), { x: KNOT.x, y: KNOT.y + 1 }, through(HITCH_RIGHT, 'right'), { x: 360, y: hitchRight.y - 2 }) },
    // The tail out of bead 1, up and under the thread.
    {
      kind: 'thread',
      points: path({ x: 0, y: holeOf(hitchOut.at).y + 4 }, right(hitchOut), { x: KNOT.x - 28, y: KNOT.y + 62 }, { x: KNOT.x - 10, y: KNOT.y + 30 }, { x: KNOT.x - 4, y: KNOT.y + 2 }, { x: KNOT.x - 2, y: KNOT.y - 10 }),
    },
    // Into bead 2 and on to the needle.
    { kind: 'thread', points: path(right(hitchIn), hitchNeedle.approach) },
  ],
  beads: [{ at: HITCH_LEFT, color: 'base' }, { at: HITCH_RIGHT, color: 'base' }, hitchOut, hitchIn],
  front: [
    // Over the thread, down in front of it, round into a loop and through it, to bead 2.
    {
      kind: 'thread',
      points: [
        { x: KNOT.x - 2, y: KNOT.y - 10 },
        { x: KNOT.x + 7, y: KNOT.y - 7 },
        { x: KNOT.x + 9, y: KNOT.y + 8 },
        { x: KNOT.x + 12, y: KNOT.y + 24 },
        { x: KNOT.x + 3, y: KNOT.y + 36 },
        { x: KNOT.x - 10, y: KNOT.y + 30 },
        { x: KNOT.x - 8, y: KNOT.y + 17 },
        { x: KNOT.x + 8, y: KNOT.y + 22 },
        { x: KNOT.x + 20, y: KNOT.y + 46 },
        { x: hitchInEnter.x - 10, y: hitchInEnter.y - 2 },
        hitchInEnter,
      ],
    },
    ...hitchNeedle.strokes,
  ],
  // Loop 1 is the tail out of bead 1 and under the thread; loop 2 goes through the loop it made, into bead 2.
  loops: [
    { beads: [hitchOut], direction: 'right' },
    { beads: [hitchIn], direction: 'right' },
  ],
})

// A slide clasp: its tube across the band's end, each loop sewn to a bead standing up in the last row.
const CLASP_BAND = { x: 40, y: 128 }
const claspEnd = band(CLASP_BAND, [
  [1, 0, 'base'],
  [3, 0, 'base'],
  [5, 0, 'base'],
  [0, 1, 'base'],
  [2, 1, 'base'],
  [4, 1, 'base'],
  [1, 2, 'second'],
  [3, 2, 'second'],
  [5, 2, 'this-one'],
])
const lastRow = claspEnd.slice(6)
const [claspOne, claspTwo, claspThree] = lastRow as [SketchBead, SketchBead, SketchBead]
/** The beads of the middle row (`claspEnd`'s 4th and 5th: columns 2 and 4) the needle weaves through between two looped beads. */
const [claspBetweenOne, claspBetweenTwo] = [claspEnd[4]!, claspEnd[5]!]
/** How many of the clasp's loops are sewn already: the needle comes to the next. */
const SEWN = 2
const claspNeedle = threaded(right(claspThree)[1]!, heading(0))
const TUBE = { left: 34, right: 320, top: 14, bottom: 38 }
const loops = lastRow.map((bead) => ({ x: holeOf(bead.at).x, y: TUBE.bottom + 10 }))

const SLIDE_CLASP = finished({
  width: 490,
  height: 190,
  seed: 801,
  back: [
    {
      kind: 'thread',
      // Out of the first looped bead, down through the bead below and up through the second looped bead, on down and up to
      // the third, the next one to sew.
      points: path(
        { x: through(claspOne.at, 'right')[0]!.x - 24, y: holeOf(claspOne.at).y + 20 },
        right(claspOne),
        right(claspBetweenOne),
        right(claspTwo),
        right(claspBetweenTwo),
        right(claspThree),
        claspNeedle.approach,
      ),
    },
    {
      kind: 'shape',
      color: 'muted',
      points: [
        { x: (TUBE.left + TUBE.right) / 2, y: TUBE.top },
        { x: TUBE.right - 8, y: TUBE.top },
        { x: TUBE.right, y: (TUBE.top + TUBE.bottom) / 2 },
        { x: TUBE.right - 8, y: TUBE.bottom },
        { x: (TUBE.left + TUBE.right) / 2, y: TUBE.bottom },
        { x: TUBE.left + 8, y: TUBE.bottom },
        { x: TUBE.left, y: (TUBE.top + TUBE.bottom) / 2 },
        { x: TUBE.left + 8, y: TUBE.top },
      ],
    },
    ...loops.map((centre): SketchStroke => ({ kind: 'shape', points: ring(centre, 9) })),
  ],
  beads: claspEnd,
  // The first two loops are sewn, each wrapped twice (the thread round it, back into the bead). The needle comes out of the
  // third bead's row: 1 is the first looped bead, 2 the bead below, 3 the second looped bead, 4 and 5 the next two, and 5
  // is the bead the step is about. The beads the needle leaves alone have no number.
  loops: [
    { beads: [claspOne, claspBetweenOne, claspTwo], direction: 'right' },
    { beads: [claspBetweenTwo, claspThree], direction: 'right' },
  ],
  front: [...lastRow.slice(0, SEWN).map((bead, at): SketchStroke => {
    // Out of the bead's end, up through its loop, and back into its other end.
    const [from, to] = through(bead.at, 'right') as [Point, Point]
    const loop = loops[at]!
    return { kind: 'thread', points: [to, { x: to.x + 2, y: loop.y + 14 }, { x: loop.x + 3, y: loop.y - 6 }, { x: loop.x - 3, y: loop.y - 6 }, { x: from.x - 2, y: loop.y + 14 }, from] }
  }), ...claspNeedle.strokes],
})

/** The sketches an Article may name, by their `::drawing[name]`. */
export const BEAD_SKETCHES = {
  'peyote-first-string': PEYOTE_FIRST_STRING,
  'peyote-row-three': PEYOTE_ROW_THREE,
  'peyote-row-four': PEYOTE_ROW_FOUR,
  'peyote-next-bead': PEYOTE_NEXT_BEAD,
  'peyote-zip': PEYOTE_ZIP,
  'weave-in-tail': WEAVE_IN_TAIL,
  'half-hitch': HALF_HITCH,
  'slide-clasp': SLIDE_CLASP,
} satisfies Record<string, BeadSketchLayout>
