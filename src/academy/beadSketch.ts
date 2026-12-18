import { DELICA_BOX, type Point } from './handDrawn'

// The HandDrawn steps of weaving and finishing (ticket 1401; HandDrawn card): Delicas from the side as a peyote band lies,
// the thread's path, a needle and a clasp. A sketch is data drawn by BeadSketch.vue: its box, its beads, the strokes
// behind and in front of them, and its own seed and tilt (HandDrawn card, No two the same).

/** A marker color: a role token. */
type Marker = 'accent' | 'accent-2' | 'ink' | 'muted'

/** A Delica in a sketch: its box's top left (`DELICA_BOX`), its marker, its own tilt. */
interface SketchBead {
  at: Point
  color: Marker
  tilt: number
}

/** A stroke of a sketch: a connecting line (thread), a shape's outline over its marker fill (none: the outline alone),
 * or an inner line describing form (a needle's eye). */
export type SketchStroke = { kind: 'thread'; points: Point[] } | { kind: 'shape'; points: Point[]; color?: Marker } | { kind: 'inner'; points: Point[] }

export interface BeadSketchLayout {
  width: number
  height: number
  /** The sketch's own seed: its beads and strokes take theirs from it. */
  seed: number
  /** The whole sketch's tilt, from −3° to +3°. */
  tilt: number
  /** Drawn behind the beads: the thread passes behind them and through their holes. */
  back: SketchStroke[]
  beads: SketchBead[]
  /** Drawn over the beads: a needle, a thread wrapped round a clasp's loop. */
  front: SketchStroke[]
}

/** A peyote band's step across and up (holes across the band): a bead's length, and its height, a row's beads standing
 * half a bead above or below their neighbours. 2px between beads lets the thread show. */
const PITCH = { x: DELICA_BOX.width - 4, y: DELICA_BOX.height - 6 }
/** From a bead's box to its hole's middle, and from there to either end of the hole. */
const HOLE = { x: DELICA_BOX.width / 2, y: DELICA_BOX.height / 2, half: DELICA_BOX.width / 2 - DELICA_BOX.inset }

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

/** A beading needle from its eye to its tip: a long thin body, a rounded eye end, its eye an inner line. */
function needle(eye: Point, tip: Point): SketchStroke[] {
  const length = Math.hypot(tip.x - eye.x, tip.y - eye.y)
  const [along, across] = [{ x: (tip.x - eye.x) / length, y: (tip.y - eye.y) / length }, { x: -(tip.y - eye.y) / length, y: (tip.x - eye.x) / length }]
  const point = (share: number, side: number) => ({ x: eye.x + along.x * share * length + across.x * side, y: eye.y + along.y * share * length + across.y * side })
  const body = [point(1, 0), point(0.7, -2.4), point(0.3, -3), point(0.06, -3.4), point(-0.02, 0), point(0.06, 3.4), point(0.3, 3), point(0.7, 2.4)]
  return [
    { kind: 'shape', points: body, color: 'muted' },
    { kind: 'inner', points: [point(0.05, -1.2), point(0.05 + 4 / length, 0), point(0.05, 1.2)] },
  ]
}

/** A loop of wire or a ring round `centre`: its key points, clockwise from the top. */
function ring(centre: Point, radius: number): Point[] {
  return Array.from({ length: 8 }, (_, at) => {
    const angle = (at * Math.PI) / 4 - Math.PI / 2
    return { x: centre.x + Math.cos(angle) * radius, y: centre.y + Math.sin(angle) * radius }
  })
}

/** A bead's own tilt in a sketch, from −1.5° to +1.5°: fixed by its place, so no two neighbours lean alike. */
const TILTS = [-1, 0.5, 1.5, -0.5, 1, -1.5, 0]
const tiltOf = (at: number) => TILTS[at % TILTS.length]!

/** Beads `{ column, half, color }` of a band at `origin`, each with its tilt. */
function band(origin: Point, beads: readonly (readonly [number, number, Marker])[]): SketchBead[] {
  return beads.map(([column, half, color], at) => ({ at: bandBead(origin, column, half), color, tilt: tiltOf(at) }))
}

/** A thread's path: its legs in turn, each a point it bends round or a bead's hole (`through`) it runs along. */
function path(...legs: (Point | Point[])[]): Point[] {
  return legs.flat()
}
const right = (bead: SketchBead) => through(bead.at, 'right')
const left = (bead: SketchBead) => through(bead.at, 'left')

// Start a peyote band: the stop bead, then rows 1 and 2 strung in one go. Six beads wide, even count.
const START = { x: 52, y: 30 }
const FIRST_STRING = band(START, [
  [0, 0, 'accent'],
  [1, 0, 'accent'],
  [2, 0, 'accent'],
  [3, 0, 'accent'],
  [4, 0, 'accent'],
  [5, 0, 'accent'],
])
const STOP_AT = bandBead(START, -1, 0)
const stopHole = holeOf(STOP_AT)

const PEYOTE_FIRST_STRING: BeadSketchLayout = {
  width: 340,
  height: 110,
  seed: 101,
  tilt: -1,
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
        { x: 306, y: stopHole.y - 8 },
      ),
    },
  ],
  beads: [{ at: STOP_AT, color: 'ink', tilt: 2 }, ...FIRST_STRING],
  front: needle({ x: 306, y: stopHole.y - 8 }, { x: 336, y: stopHole.y - 52 }),
}

// Row 3: pick up a bead, skip the last bead strung, go through the next. The skipped beads drop to row 1, those gone
// through rise to row 2, and row 3's beads sit on the dropped ones.
const ROW_BAND = { x: 50, y: 93 }
const rowsOneTwo = band(ROW_BAND, [
  [0, 1, 'accent'],
  [1, 0, 'accent'],
  [2, 1, 'accent'],
  [3, 0, 'accent'],
  [4, 1, 'accent'],
  [5, 0, 'accent'],
])
const rowThree = band(ROW_BAND, [
  [5, 2, 'accent-2'],
  [3, 2, 'accent-2'],
  [1, 2, 'accent-2'],
])
/** The stop bead, left of the first bead strung and hanging a little lower on the tail. */
const rowStop: SketchBead = { at: bandBead(ROW_BAND, -1, -1), color: 'ink', tilt: -2 }
const [b1, , b3, , b5, b6] = rowsOneTwo as [SketchBead, SketchBead, SketchBead, SketchBead, SketchBead, SketchBead]
const [r3a, r3b, r3c] = rowThree as [SketchBead, SketchBead, SketchBead]
/** Rows 1 and 2 from the tail, then row 3 back from the right: up round the last bead strung, through each new bead and
 * the risen bead after it, out of the first bead strung. */
const ROW_THREE_THREAD = path(
  { x: 0, y: holeOf(rowStop.at).y + 24 },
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
const b1Hole = holeOf(b1.at)

const PEYOTE_ROW_THREE: BeadSketchLayout = {
  width: 320,
  height: 172,
  seed: 201,
  tilt: 1,
  back: [{ kind: 'thread', points: path(ROW_THREE_THREAD, { x: b1Hole.x - 30, y: b1Hole.y - 14 }) }],
  beads: [rowStop, ...rowsOneTwo, ...rowThree],
  front: needle({ x: b1Hole.x - 30, y: b1Hole.y - 14 }, { x: 4, y: b1Hole.y - 70 }),
}

// Row 4: no step-up. Pick up a bead and go back through the last bead of row 3, the one standing up at this end.
const rowFourBead: SketchBead = { at: bandBead(ROW_BAND, 0, 3), color: 'accent', tilt: 1.5 }
const r3cHole = holeOf(r3c.at)

const PEYOTE_ROW_FOUR: BeadSketchLayout = {
  width: 320,
  height: 172,
  seed: 301,
  tilt: -1.5,
  back: [
    {
      kind: 'thread',
      points: path(ROW_THREE_THREAD, { x: b1Hole.x - 28, y: b1Hole.y - 12 }, right(rowFourBead), right(r3c), { x: r3cHole.x + 30, y: r3cHole.y - 22 }),
    },
  ],
  beads: [rowStop, ...rowsOneTwo, ...rowThree, rowFourBead],
  front: needle({ x: r3cHole.x + 30, y: r3cHole.y - 22 }, { x: r3cHole.x + 90, y: r3cHole.y - 66 }),
}

// Following the pattern: six rows woven, row 7 begun from the right. The next bead is on the needle, over the gap it
// settles into, and the needle goes on into the next bead standing up.
const FOLLOW_BAND = { x: 40, y: 190 }
/** Rows 1 to 6, with a stripe of `accent-2` climbing across them along peyote's diagonal. */
const wovenRows = band(
  FOLLOW_BAND,
  [0, 1, 2, 3, 4, 5].flatMap((half) =>
    [0, 1, 2, 3, 4, 5].filter((column) => column % 2 !== half % 2).map((column) => [column, half, (((column - half) % 6) + 6) % 6 === 1 ? 'accent-2' : 'accent'] as const),
  ),
)
/** The woven bead `column` across and `half` half beads up. */
const wovenBead = (column: number, half: number): SketchBead => {
  const place = bandBead(FOLLOW_BAND, column, half)
  return wovenRows.find(({ at }) => at.x === place.x && at.y === place.y)!
}
const rowSevenFirst: SketchBead = { at: bandBead(FOLLOW_BAND, 5, 6), color: 'accent', tilt: -1 }
/** Lifted a little off the gap it settles into, up the needle. */
const onNeedle: SketchBead = { at: { x: bandBead(FOLLOW_BAND, 3, 6).x + 7, y: bandBead(FOLLOW_BAND, 3, 6).y - 8 }, color: 'accent', tilt: 2.5 }
/** The needle's tip at the next up bead's end, its eye on past the bead it carries. */
const nextUpEnd = through(wovenBead(2, 5).at, 'left')[0]!
const carried = holeOf(onNeedle.at)
const followEye = { x: carried.x + (carried.x - nextUpEnd.x) * 1.6, y: carried.y + (carried.y - nextUpEnd.y) * 1.6 }

const PEYOTE_NEXT_BEAD: BeadSketchLayout = {
  width: 320,
  height: 250,
  seed: 401,
  tilt: 1.5,
  back: [
    {
      kind: 'thread',
      // Row 6 ends out of row 5's bead at the edge, turns up into row 7's first bead and back through row 6's last.
      points: path(right(wovenBead(4, 5)), right(wovenBead(5, 4)), { x: holeOf(wovenBead(5, 4).at).x + 30, y: holeOf(wovenBead(5, 4).at).y - 30 }, left(rowSevenFirst), left(wovenBead(4, 5)), followEye),
    },
  ],
  beads: [...wovenRows, rowSevenFirst, onNeedle],
  front: needle(followEye, nextUpEnd),
}

// Zip the ends: the last row's beads standing up between the first row's, the thread zigzagging from one to the other.
const ZIP_END = { x: 30, y: 128 }
const ZIP_START = { x: 30, y: 46 }
const endEdge = band(ZIP_END, [
  [1, 0, 'accent'],
  [3, 0, 'accent'],
  [5, 0, 'accent'],
  [0, 1, 'accent'],
  [2, 1, 'accent'],
  [4, 1, 'accent'],
])
const startEdge = band(ZIP_START, [
  [1, 0, 'accent-2'],
  [3, 0, 'accent-2'],
  [5, 0, 'accent-2'],
  [0, 1, 'accent-2'],
  [2, 1, 'accent-2'],
  [4, 1, 'accent-2'],
])
const [e0, e2, e4] = endEdge.slice(3) as [SketchBead, SketchBead, SketchBead]
const [s1, s3, s5] = startEdge.slice(0, 3) as [SketchBead, SketchBead, SketchBead]
const s5Hole = holeOf(s5.at)

const PEYOTE_ZIP: BeadSketchLayout = {
  width: 320,
  height: 200,
  seed: 501,
  tilt: -0.5,
  back: [
    {
      kind: 'thread',
      points: path(
        { x: 0, y: holeOf(e0.at).y + 20 },
        right(e0),
        right(s1),
        right(e2),
        right(s3),
        right(e4),
        right(s5),
        { x: s5Hole.x + 30, y: s5Hole.y + 10 },
      ),
    },
  ],
  beads: [...startEdge, ...endEdge],
  front: needle({ x: s5Hole.x + 30, y: s5Hole.y + 10 }, { x: s5Hole.x + 56, y: s5Hole.y + 66 }),
}

// Weave in a tail: back through beads the thread already runs through, here along a row's zigzag to the band's edge.
const WEAVE_BAND = { x: 90, y: 140 }
const wovenIn = band(WEAVE_BAND, [
  [5, 2, 'accent-2'],
  [4, 1, 'accent-2'],
  [3, 2, 'accent-2'],
  [2, 1, 'accent-2'],
  [1, 2, 'accent-2'],
  [0, 1, 'accent-2'],
])
const weaveRest = band(WEAVE_BAND, [
  [1, 0, 'muted'],
  [3, 0, 'muted'],
  [5, 0, 'muted'],
  [0, 3, 'muted'],
  [2, 3, 'muted'],
  [4, 3, 'muted'],
])
const tailEnters = holeOf(wovenIn[0]!.at)
const tailLeaves = holeOf(wovenIn.at(-1)!.at)

const WEAVE_IN_TAIL: BeadSketchLayout = {
  width: 340,
  height: 200,
  seed: 601,
  tilt: 1,
  back: [
    {
      kind: 'thread',
      points: path({ x: 340, y: tailEnters.y + 46 }, { x: tailEnters.x + 34, y: tailEnters.y + 6 }, wovenIn.flatMap(left), { x: tailLeaves.x - 30, y: tailLeaves.y - 6 }),
    },
  ],
  beads: [...weaveRest, ...wovenIn],
  front: needle({ x: tailLeaves.x - 30, y: tailLeaves.y - 6 }, { x: tailLeaves.x - 76, y: tailLeaves.y - 64 }),
}

// A half-hitch: the needle under the thread between two beads, then through the loop it makes.
const HITCH_LEFT = { x: 14, y: 34 }
const HITCH_RIGHT = { x: 196, y: 34 }
const hitchLeft = holeOf(HITCH_LEFT)
const hitchRight = holeOf(HITCH_RIGHT)
/** Where the tail wraps the thread between the beads. */
const KNOT = { x: (hitchLeft.x + hitchRight.x) / 2, y: hitchLeft.y }

/** The loop the tail makes below the thread, which the needle goes through. */
const LOOP = { x: KNOT.x - 4, y: KNOT.y + 30 }
const hitchEye = { x: LOOP.x - 40, y: LOOP.y - 10 }

const HALF_HITCH: BeadSketchLayout = {
  width: 280,
  height: 150,
  seed: 701,
  tilt: -1,
  back: [
    // The work's thread, from one bead to the next.
    { kind: 'thread', points: path({ x: 0, y: hitchLeft.y + 2 }, through(HITCH_LEFT, 'right'), { x: KNOT.x, y: KNOT.y + 1 }, through(HITCH_RIGHT, 'right'), { x: 280, y: hitchRight.y - 2 }) },
    // The tail comes up from the row below, behind the thread.
    { kind: 'thread', points: [{ x: KNOT.x - 34, y: 148 }, { x: KNOT.x - 14, y: KNOT.y + 24 }, { x: KNOT.x - 6, y: KNOT.y + 2 }, { x: KNOT.x - 2, y: KNOT.y - 10 }] },
  ],
  beads: [
    { at: HITCH_LEFT, color: 'accent', tilt: -1.5 },
    { at: HITCH_RIGHT, color: 'accent', tilt: 1 },
  ],
  front: [
    // Over the thread, down in front of it and round into a loop, to the needle's eye.
    {
      kind: 'thread',
      points: [
        { x: KNOT.x - 2, y: KNOT.y - 10 },
        { x: KNOT.x + 7, y: KNOT.y - 7 },
        { x: KNOT.x + 9, y: KNOT.y + 8 },
        { x: LOOP.x + 14, y: LOOP.y + 4 },
        { x: LOOP.x + 2, y: LOOP.y + 15 },
        { x: LOOP.x - 13, y: LOOP.y + 6 },
        { x: LOOP.x - 12, y: LOOP.y - 9 },
        { x: LOOP.x - 26, y: LOOP.y - 12 },
        hitchEye,
      ],
    },
    ...needle(hitchEye, { x: LOOP.x + 74, y: LOOP.y + 26 }),
  ],
}

// A slide clasp: its tube across the band's end, each loop sewn to a bead standing up in the last row.
const CLASP_BAND = { x: 40, y: 128 }
const claspEnd = band(CLASP_BAND, [
  [1, 0, 'accent'],
  [3, 0, 'accent'],
  [5, 0, 'accent'],
  [0, 1, 'accent'],
  [2, 1, 'accent'],
  [4, 1, 'accent'],
  [1, 2, 'accent-2'],
  [3, 2, 'accent-2'],
  [5, 2, 'accent-2'],
])
const lastRow = claspEnd.slice(6)
const TUBE = { left: 34, right: 292, top: 14, bottom: 38 }
const loops = lastRow.map((bead) => ({ x: holeOf(bead.at).x, y: TUBE.bottom + 10 }))

const SLIDE_CLASP: BeadSketchLayout = {
  width: 320,
  height: 190,
  seed: 801,
  tilt: 0.5,
  back: [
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
  front: lastRow.map((bead, at): SketchStroke => {
    // Out of the bead's end, up through its loop, and back into its other end.
    const [from, to] = through(bead.at, 'right') as [Point, Point]
    const loop = loops[at]!
    return { kind: 'thread', points: [to, { x: to.x + 2, y: loop.y + 14 }, { x: loop.x + 3, y: loop.y - 6 }, { x: loop.x - 3, y: loop.y - 6 }, { x: from.x - 2, y: loop.y + 14 }, from] }
  }),
}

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
