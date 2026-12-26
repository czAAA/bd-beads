import { DELICA_BOX, FILL_OFFSET, type Point } from './handDrawn'

// Every bead is the same upright pen; only its role (its color) changes.

/** Most beads are `base`; `this-one` is the bead the text is about, at most one per Drawing; `second` is a second
 * pattern color. */
type Role = 'base' | 'this-one' | 'second'

/** `at` is its box's top left (`DELICA_BOX`). */
interface SketchBead {
  at: Point
  color: Role
}

/** One run of the needle. A bead is the object in the sketch's `beads`, so one in two loops is one bead passed
 * twice. Numbers, arrowheads and crossing threads are worked out from the loops, never placed by hand. */
interface SketchLoop {
  beads: readonly SketchBead[]
  direction: 'left' | 'right'
}

/** `wobble` is how far a thread wavers, 1.2px unless said; `long` is a stretch much longer than it is drawn. A shape with
 * no fill is its outline alone; a `gap` is the place a bead will go; an `eye` is a hole the page shows through. */
export type SketchStroke =
  | { kind: 'thread'; points: Point[]; wobble?: number; dashed?: boolean; long?: boolean }
  | { kind: 'gap'; points: Point[] }
  | { kind: 'shape'; points: Point[]; color?: 'muted' }
  | { kind: 'inner'; points: Point[] }
  | { kind: 'eye'; points: Point[] }

export interface BeadSketchLayout {
  width: number
  height: number
  seed: number
  /** The thread passes behind the beads and through their holes. */
  back: SketchStroke[]
  beads: SketchBead[]
  /** The thread showing at each bead's ends, a needle, a thread wrapped round a clasp's loop. */
  front: SketchStroke[]
  /** The run the Drawing is about, whole, over beads that are bare: the thread in `back` is then faint, a number stands
   * under the thread on its bead, and only the last loop has its arrowhead, with no number of its own. */
  over?: SketchStroke[]
  /** At most `MAX_LOOPS`, numbering at most `MAX_NUMBERED` beads. The threads in `back` and `over` still say where it
   * bends between them; a test checks they run through each loop's beads in order. */
  loops?: SketchLoop[]
  /** The first bead's number, 1 unless said: a Drawing that carries on another's count. */
  firstNumber?: number
  /** With `over`, the beads whose number still stands in their middle, clear of what lies under it. */
  midNumbered?: readonly SketchBead[]
  /** How far under its middle a number stands, where what lies over the beads reaches lower than a thread. */
  numberUnder?: number
}

/** A longer sequence splits into two Drawings. @internal Its test checks every sketch against it. */
export const MAX_LOOPS = 3
/** @internal Its test checks every sketch against it. */
export const MAX_NUMBERED = 12

/** Beads 46px apart, centre to centre (`--drawing-bead-pitch`): the bead and an 8px gap where the thread shows. */
const PITCH = { x: 46, y: DELICA_BOX.height - 6 }
/** From a bead's box to its hole's middle, and from there to either end of the hole. */
const HOLE = { x: DELICA_BOX.width / 2, y: DELICA_BOX.height / 2, half: DELICA_BOX.width / 2 - DELICA_BOX.inset }
/** How much of the thread shows over a bead's fill, in from each end of its hole. */
const THREAD_IN = 6
/** Where two threads through one bead run: this far above and below the hole. */
const XRAY_GAP = 6
const ARROW = { length: 9, width: 8 }
const NUMBER_CLEARANCE = 9
/** From a bead's middle down to its number, where a thread is drawn over it. */
const NUMBER_UNDER = 12
/** Its eye is `--drawing-needle-gap` past the thread's last bead. */
const NEEDLE_LENGTH = 94
const NEEDLE_GAP = 76
/** Of it, solid past the bead; the rest is drawn as a `long` stretch. */
const NEEDLE_SOLID = 24

/** `half` is half beads up from the band's bottom. @internal Its test checks the band's pitch. */
export function bandBead(origin: Point, column: number, half: number): Point {
  return { x: origin.x + column * PITCH.x, y: origin.y - (half * PITCH.y) / 2 }
}

/** `right` runs left to right. @internal Its test checks the thread's way through. */
export function through(at: Point, direction: 'left' | 'right'): Point[] {
  const middle = { x: at.x + HOLE.x, y: at.y + HOLE.y }
  const [enter, leave] = [middle.x - HOLE.half, middle.x + HOLE.half]
  return direction === 'right' ? [{ x: enter, y: middle.y }, { x: leave, y: middle.y }] : [{ x: leave, y: middle.y }, { x: enter, y: middle.y }]
}

function holeOf(at: Point): Point {
  return { x: at.x + HOLE.x, y: at.y + HOLE.y }
}

/** `direction` is a unit vector. */
function needle(eye: Point, direction: Point): SketchStroke[] {
  const point = needlePoint(eye, direction, NEEDLE_LENGTH)
  return [
    { kind: 'shape', points: needleBody(point, 1), color: 'muted' },
    { kind: 'inner', points: [point(0.05, -1.2), point(0.05 + 4 / NEEDLE_LENGTH, 0), point(0.05, 1.2)] },
  ]
}

/** A second needle: thicker, its eye open, with no thread in it. */
function bareNeedle(eye: Point, direction: Point, length: number): SketchStroke[] {
  const point = needlePoint(eye, direction, length)
  const at = (px: number, side: number) => point(px / length, side)
  return [
    { kind: 'shape', points: needleBody(point, 1.7), color: 'muted' },
    { kind: 'eye', points: [at(5, 0), at(8, -2.4), at(20, -2.4), at(24, 0), at(20, 2.4), at(8, 2.4)] },
  ]
}

type NeedlePoint = (share: number, side: number) => Point

function needlePoint(eye: Point, along: Point, length: number): NeedlePoint {
  // `across` is the needle's underside, whichever way it points.
  const sign = along.x >= 0 ? 1 : -1
  const across = { x: -along.y * sign, y: along.x * sign }
  return (share, side) => ({
    x: eye.x + along.x * share * length + across.x * side,
    y: eye.y + along.y * share * length + across.y * side,
  })
}

function needleBody(point: NeedlePoint, thick: number): Point[] {
  return [point(1, 0), point(0.7, -2.4 * thick), point(0.3, -3 * thick), point(0.06, -3.4 * thick), point(-0.02, 0), point(0.06, 3.4 * thick), point(0.3, 3 * thick), point(0.7, 2.4 * thick)]
}

/** What falls back from the eye, under the needle. */
function needleTail(eye: Point, direction: Point): SketchStroke {
  const point = needlePoint(eye, direction, NEEDLE_LENGTH)
  return { kind: 'thread', points: [point(0.05, 0), point(-0.02, 1.5), point(-0.12, 6), point(-0.3, 10)], wobble: 0.4 }
}

/** What follows a thread that leaves its last bead at `exit`: bare thread to the needle's eye (`approach`, to add to
 * the thread's path) and the threaded needle. `solid` and `long` are the same thread in two, its second part marked as
 * longer than it is drawn. `direction` is a unit vector. */
function threaded(exit: Point, direction: Point): { approach: Point[]; solid: Point; long: SketchStroke; strokes: SketchStroke[] } {
  const at = (distance: number) => ({ x: exit.x + direction.x * distance, y: exit.y + direction.y * distance })
  const [solid, eye] = [at(NEEDLE_SOLID), at(NEEDLE_GAP)]
  return {
    approach: [at(NEEDLE_GAP / 2), eye],
    solid,
    long: longThread([solid, at((NEEDLE_SOLID + NEEDLE_GAP) / 2), eye]),
    strokes: [needleTail(eye, direction), ...needle(eye, direction)],
  }
}

const longThread = (points: Point[]): SketchStroke => ({ kind: 'thread', wobble: 0.4, long: true, points })

/** A unit vector, `degrees` above the way right. */
const heading = (degrees: number): Point => ({ x: Math.cos((degrees * Math.PI) / 180), y: -Math.sin((degrees * Math.PI) / 180) })

/** Found where a thread's path goes from one end of a bead's hole to the other. */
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

/** A bead in no loop isn't in the map. */
function passesOf(loops: readonly SketchLoop[]): Map<SketchBead, number> {
  const passes = new Map<SketchBead, number>()
  for (const bead of loops.flatMap((loop) => loop.beads)) passes.set(bead, (passes.get(bead) ?? 0) + 1)
  return passes
}

/** The earlier pass below, the later above, each solid at either end and dashed between, so the bead's number fits
 * between the threads. They stand in for the single thread's ends of a bead passed once. */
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

/** A bead the needle passes twice shows both threads (`crossings`) instead of the one. */
function finished(layout: BeadSketchLayout): BeadSketchLayout {
  if (layout.over) return layout
  const passes = passesOf(layout.loops ?? [])
  const once = layout.beads.filter((bead) => (passes.get(bead) ?? 0) < 2)
  return { ...layout, front: [...stubs(layout.back, once), ...crossings(layout.loops ?? []), ...layout.front] }
}

export interface Sequence {
  /** In the order of each bead's first pass, `at` the middle of its fill. */
  numbers: { label: string; at: Point }[]
  /** The arrow is three points, tip last, on the thread where the loop starts. */
  loops: { label: string; at: Point; arrow: Point[] }[]
}

/** A bead the needle goes through again keeps the number of its first pass; a bead in no loop has none. */
export function sequenceOf(layout: BeadSketchLayout): Sequence {
  const numbered = new Map<SketchBead, number>()
  for (const bead of (layout.loops ?? []).flatMap((loop) => loop.beads)) {
    if (!layout.beads.includes(bead)) throw new Error('a loop names a bead the sketch does not have')
    if (!numbered.has(bead)) numbered.set(bead, numbered.size + (layout.firstNumber ?? 1))
  }
  const under = (bead: SketchBead) => (layout.over && !layout.midNumbered?.includes(bead) ? (layout.numberUnder ?? NUMBER_UNDER) : 0)
  const numbers = [...numbered].map(([bead, number]) => ({
    label: String(number),
    at: { x: bead.at.x + DELICA_BOX.width / 2 + FILL_OFFSET.x, y: bead.at.y + DELICA_BOX.height / 2 + FILL_OFFSET.y + under(bead) },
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

/** Clockwise from the top. */
function ring(centre: Point, radius: number): Point[] {
  return Array.from({ length: 8 }, (_, at) => {
    const angle = (at * Math.PI) / 4 - Math.PI / 2
    return { x: centre.x + Math.cos(angle) * radius, y: centre.y + Math.sin(angle) * radius }
  })
}

/** Beads are `[column, half, role]`. */
function band(origin: Point, beads: readonly (readonly [number, number, Role])[]): SketchBead[] {
  return beads.map(([column, half, color]) => ({ at: bandBead(origin, column, half), color }))
}

/** Each leg is a point the thread bends round or a bead's hole (`through`) it runs along. */
function path(...legs: (Point | Point[])[]): Point[] {
  return legs.flat()
}
const right = (bead: SketchBead) => through(bead.at, 'right')
const left = (bead: SketchBead) => through(bead.at, 'left')

// How to weave peyote. Row by row, each Drawing's own run of the needle lies over the beads.

/** The beads of a band's rows by where they stand, `half` 0 being row 1 and 1 row 2. Six wide, the last bead strung is
 * one of row 1's; seven wide, both the first and the last are. */
function bandRows(origin: Point, halves: readonly number[], role: (column: number, half: number) => Role, width: 6 | 7 = 6) {
  const columns = Array.from({ length: width }, (_, column) => column)
  const rowOne = (width - 1) % 2
  const inRow = (column: number, half: number) => (column + half) % 2 === rowOne
  const placed = new Map(
    halves.flatMap((half) => columns.filter((column) => inRow(column, half)).map((column) => [`${column},${half}`, { at: bandBead(origin, column, half), color: role(column, half) }] as const)),
  )
  const at = (column: number, half: number): SketchBead => placed.get(`${column},${half}`)!
  return {
    beads: [...placed.values()],
    /** Rows 1 and 2, strung in one go. */
    string: columns.map((column) => at(column, inRow(column, 0) ? 0 : 1)),
    /** A row's new beads in turn with the beads of the row before it, in the needle's order. */
    row: (half: number, direction: 'left' | 'right') => {
      const run = columns.map((column) => at(column, inRow(column, half) ? half : half - 1))
      return direction === 'right' ? run : run.reverse()
    },
  }
}

/** The thread coming out of a bead, from 6px in, as at every bead's end. */
const outOf = (from: SketchBead, side: 'left' | 'right'): Point[] => {
  const [, exit] = through(from.at, side) as [Point, Point]
  return [{ x: exit.x + (side === 'right' ? -THREAD_IN : THREAD_IN), y: exit.y }, exit]
}

/** Round the band's edge, from the bead the thread leaves up into the next row's first. */
const turn = (from: SketchBead, side: 'left' | 'right'): Point => {
  const hole = holeOf(from.at)
  return { x: hole.x + (side === 'right' ? 28 : -28), y: hole.y - 14 }
}

// What the Article ends in: four rows, a stripe climbing across them, the thread going on.
const RESULT_BAND = { x: 24, y: 192 }
const result = bandRows(RESULT_BAND, [0, 1, 2, 3], (column, half) => ((((column + half) % 6) + 6) % 6 === 1 ? 'second' : 'base'))
const resultRows = [2, 3].map((half) => ({ half, direction: half % 2 === 0 ? ('left' as const) : ('right' as const) }))
const resultLast = result.row(3, 'right').at(-1)!
const resultNeedle = threaded(right(resultLast)[1]!, heading(82))

const PEYOTE_BAND_START = finished({
  width: 326,
  height: 252,
  seed: 901,
  back: [
    {
      kind: 'thread',
      points: path(
        result.string.flatMap(right),
        ...resultRows.flatMap(({ half, direction }) => {
          const run = result.row(half, direction)
          return [turn(half === 2 ? result.string.at(-1)! : result.row(half - 1, direction === 'left' ? 'right' : 'left').at(-1)!, direction === 'left' ? 'right' : 'left'), run.flatMap(direction === 'left' ? left : right)]
        }),
        resultNeedle.solid,
      ),
    },
    longThread([{ x: 0, y: 248 }, { x: 12, y: 236 }, right(result.string[0]!)[0]!]),
    resultNeedle.long,
  ],
  beads: result.beads,
  front: resultNeedle.strokes,
})

// The stop bead: through it, round and through it again the same way. The second pass lies over the first.
const STOP_ALONE: SketchBead = { at: { x: 74, y: 44 }, color: 'this-one' }
const aloneHole = holeOf(STOP_ALONE.at)
const [stopIn, stopOut] = through(STOP_ALONE.at, 'right') as [Point, Point]
const STOP_TAIL = { x: stopIn.x - 34, y: stopIn.y + 10 }
const stopNeedle = threaded({ x: stopOut.x, y: stopOut.y + XRAY_GAP }, heading(0))

const PEYOTE_STOP_BEAD = finished({
  width: 310,
  height: 112,
  seed: 951,
  back: [],
  beads: [STOP_ALONE],
  over: [
    {
      kind: 'thread',
      wobble: 0.4,
      points: [
        STOP_TAIL,
        { x: stopIn.x, y: stopIn.y - XRAY_GAP },
        { x: stopOut.x, y: stopOut.y - XRAY_GAP },
        { x: stopOut.x + 17, y: aloneHole.y - 20 },
        { x: aloneHole.x + 14, y: aloneHole.y - 37 },
        { x: aloneHole.x - 14, y: aloneHole.y - 37 },
        { x: stopIn.x - 17, y: aloneHole.y - 18 },
        { x: stopIn.x - 13, y: aloneHole.y },
        { x: stopIn.x, y: stopIn.y + XRAY_GAP },
        { x: stopOut.x, y: stopOut.y + XRAY_GAP },
        stopNeedle.solid,
      ],
    },
    longThread([{ x: 0, y: aloneHole.y + 34 }, { x: 22, y: aloneHole.y + 24 }, STOP_TAIL]),
    stopNeedle.long,
  ],
  front: stopNeedle.strokes,
})

// Rows 1 and 2, strung in one go against the stop bead.
const START = { x: 62, y: 30 }
const FIRST_STRING = [0, 1, 2, 3, 4, 5].map((column): SketchBead => ({ at: bandBead(START, column, 0), color: 'base' }))
const stringStop: SketchBead = { at: bandBead(START, -1, 0), color: 'this-one' }
const firstStringNeedle = threaded(right(FIRST_STRING.at(-1)!)[1]!, heading(0))

const PEYOTE_FIRST_STRING = finished({
  width: 516,
  height: 96,
  seed: 101,
  back: [],
  beads: [stringStop, ...FIRST_STRING],
  over: [
    { kind: 'thread', wobble: 0.6, points: path(right(stringStop), FIRST_STRING.flatMap(right), firstStringNeedle.solid) },
    longThread([{ x: 0, y: holeOf(stringStop.at).y + 22 }, { x: 8, y: holeOf(stringStop.at).y + 9 }, right(stringStop)[0]!]),
    firstStringNeedle.long,
  ],
  front: firstStringNeedle.strokes,
  // The stop bead is already on the thread: the numbers count the beads picked up.
  loops: [{ beads: FIRST_STRING, direction: 'right' }],
})

// Row 3: pick up a bead, skip the last bead strung, go through the next. The skipped beads drop to row 1, those gone
// through rise to row 2, and row 3's beads sit on the dropped ones.
const ROW_BAND = { x: 60, y: 166 }
/** Its tail runs down to the stop bead, left of the first bead strung. */
const rowStop: SketchBead = { at: bandBead(ROW_BAND, -1, -1), color: 'this-one' }
const tail = longThread([{ x: rowStop.at.x - 14, y: holeOf(rowStop.at).y + 24 }, { x: rowStop.at.x - 8, y: holeOf(rowStop.at).y + 9 }, right(rowStop)[0]!])

const three = bandRows(ROW_BAND, [0, 1, 2], (_, half) => (half === 2 ? 'second' : 'base'))
const rowThree = three.row(2, 'left')
const rowThreeNeedle = threaded(left(rowThree.at(-1)!)[1]!, heading(108))

const PEYOTE_ROW_THREE = finished({
  width: 346,
  height: 244,
  seed: 201,
  back: [tail, { kind: 'thread', points: path(right(rowStop), three.string.flatMap(right)) }],
  beads: [rowStop, ...three.beads],
  over: [{ kind: 'thread', wobble: 0.6, points: path(outOf(three.string.at(-1)!, 'right'), turn(three.string.at(-1)!, 'right'), rowThree.flatMap(left), rowThreeNeedle.solid) }, rowThreeNeedle.long],
  front: rowThreeNeedle.strokes,
  // Loop 1 strings rows 1 and 2 (1 to 6); loop 2 picks up 7, skips 6, goes through 5, and so on back to 1.
  loops: [
    { beads: three.string, direction: 'right' },
    { beads: rowThree, direction: 'left' },
  ],
})

// Row 4: no step-up. Pick up a bead and go back through the last bead of row 3, and so on through every bead of row 3.
const four = bandRows(ROW_BAND, [0, 1, 2, 3], (_, half) => (half === 3 ? 'second' : 'base'))
const rowThreeWoven = four.row(2, 'left')
const rowFour = four.row(3, 'right')
const rowFourNeedle = threaded(right(rowFour.at(-1)!)[1]!, heading(84))

const PEYOTE_ROW_FOUR = finished({
  width: 352,
  height: 244,
  seed: 301,
  back: [tail, { kind: 'thread', points: path(right(rowStop), four.string.flatMap(right), turn(four.string.at(-1)!, 'right'), rowThreeWoven.flatMap(left)) }],
  beads: [rowStop, ...four.beads],
  over: [{ kind: 'thread', wobble: 0.6, points: path(outOf(rowThreeWoven.at(-1)!, 'left'), turn(rowThreeWoven.at(-1)!, 'left'), rowFour.flatMap(right), rowFourNeedle.solid) }, rowFourNeedle.long],
  front: rowFourNeedle.strokes,
  // Rows 1 to 3 as before (loops 1 and 2), then loop 3: pick up 10, go through 9, pick up 11, through 8, and so on.
  loops: [
    { beads: four.string, direction: 'right' },
    { beads: rowThreeWoven, direction: 'left' },
    { beads: rowFour, direction: 'right' },
  ],
})

/** Inside a bead's outline, where one will go. */
function gapAt(at: Point): SketchStroke {
  const { width, height, inset } = DELICA_BOX
  const [l, t, r, b] = [at.x + inset + 2, at.y + inset + 2, at.x + width - inset - 2, at.y + height - inset - 2]
  return {
    kind: 'gap',
    points: [
      { x: l + 6, y: t }, { x: r - 6, y: t }, { x: r, y: t + 6 }, { x: r, y: b - 6 },
      { x: r - 6, y: b }, { x: l + 6, y: b }, { x: l, y: b - 6 }, { x: l, y: t + 6 },
    ],
  }
}

// Where row 4 goes: the low places between the beads of row 3.
const GAPS_BAND = { x: 24, y: 76 }
const gaps = bandRows(GAPS_BAND, [0, 1, 2], (_, half) => (half === 2 ? 'second' : 'base'))

const PEYOTE_GAPS = finished({
  width: 322,
  height: 134,
  seed: 1001,
  back: [{ kind: 'thread', points: path(gaps.string.flatMap(right), turn(gaps.string.at(-1)!, 'right'), gaps.row(2, 'left').flatMap(left)) }],
  beads: gaps.beads,
  over: [],
  front: [0, 2, 4].map((column) => gapAt(bandBead(GAPS_BAND, column, 3))),
})

// The first string again, a second needle through every other bead from the last one strung: they go down to row 1, the
// others stand up, and row 3's places show between them.
// The needle sticks out one bead past the band's left side.
const HELD_BAND = { x: 20 + PITCH.x, y: 72 }
const held = bandRows(HELD_BAND, [0, 1], () => 'base')
/** Under bead 1, so the needle's empty eye has room past the working thread. */
const heldStop: SketchBead = { at: { x: HELD_BAND.x, y: HELD_BAND.y + 46 }, color: 'this-one' }
const [heldFirst, heldLast] = [right(held.string[0]!)[0]!, right(held.string.at(-1)!)[1]!]
const heldStopHole = holeOf(heldStop.at)
/** Half the second needle's thickness: its upper edge runs just under the high beads, not over them. */
const NEEDLE_UNDER_HIGH = 6

const PEYOTE_SECOND_NEEDLE = finished({
  width: 360 + PITCH.x,
  height: 184,
  seed: 1051,
  back: [
    longThread([{ x: heldStopHole.x + 72, y: heldStopHole.y + 14 }, { x: heldStopHole.x + 46, y: heldStopHole.y + 3 }, left(heldStop)[0]!]),
    { kind: 'thread', points: path(left(heldStop), { x: HELD_BAND.x - 10, y: heldStopHole.y - 20 }, { x: HELD_BAND.x - 11, y: heldFirst.y + 22 }, held.string.flatMap(right), turn(held.string.at(-1)!, 'right')) },
    longThread([turn(held.string.at(-1)!, 'right'), { x: heldLast.x + 13, y: heldLast.y - 50 }, { x: heldLast.x + 9, y: heldLast.y - 88 }]),
  ],
  beads: [heldStop, ...held.beads],
  over: [],
  front: [...[1, 3, 5].map((column) => gapAt(bandBead(HELD_BAND, column, 2))), ...bareNeedle({ x: 350 + PITCH.x, y: HELD_BAND.y + HOLE.y + NEEDLE_UNDER_HIGH }, heading(180), 328 + PITCH.x)],
  loops: [{ beads: held.string, direction: 'right' }],
  // Under the needle, which covers the low beads' numbers' usual place.
  numberUnder: 17,
  // The high beads are clear of the needle.
  midNumbered: held.string.filter((_, column) => column % 2 === 0),
})

// An odd count, seven wide: row 3 ends on a bead with none beside it to go through, so the needle goes round the thread
// at the edge and back through that bead.

/** Above the first pass, clear of the number under it. */
const BACK_THROUGH = 12
const backThrough = (bead: SketchBead) => right(bead).map(({ x, y }) => ({ x, y: y - BACK_THROUGH }))

const ODD_BAND = { x: 28, y: 150 }
const oddThree = bandRows(ODD_BAND, [0, 1, 2], (_, half) => (half === 2 ? 'second' : 'base'), 7)
const oddRowThree = oddThree.row(2, 'left')
const oddLast = oddRowThree.at(-1)!
/** Under the band's first bead, to keep the Drawing as narrow as a phone. */
const oddStop: SketchBead = { at: { x: ODD_BAND.x, y: ODD_BAND.y + 58 }, color: 'this-one' }
const oddNeedle = threaded(backThrough(oddLast)[1]!, heading(40))
const edge = (x: number, y: number): Point => ({ x: ODD_BAND.x + x, y: ODD_BAND.y + y })
const oddTail = path(left(oddStop)[1]!, edge(-10, 74), edge(-13, 54), edge(-11, 36), edge(-4, 27), right(oddThree.string[0]!)[0]!)
/** Round the right edge, less far than `turn`. */
const oddTurn = (bead: SketchBead): Point => ({ x: holeOf(bead.at).x + 25, y: holeOf(bead.at).y - 14 })

const PEYOTE_ODD_ROW_THREE = finished({
  width: 354,
  height: 268,
  seed: 1101,
  back: [
    longThread([{ x: oddStop.at.x + 96, y: holeOf(oddStop.at).y + 20 }, { x: oddStop.at.x + 66, y: holeOf(oddStop.at).y + 6 }, left(oddStop)[0]!]),
    { kind: 'thread', points: path(left(oddStop), oddTail.slice(1), oddThree.string.flatMap(right)) },
  ],
  beads: [oddStop, ...oddThree.beads],
  over: [
    // Down behind the tail, and up in front of it.
    { kind: 'thread', wobble: 0.6, points: path(outOf(oddThree.string.at(-1)!, 'right'), oddTurn(oddThree.string.at(-1)!), oddRowThree.flatMap(left), edge(-9, -14), edge(-19, 8), edge(-20, 30), edge(-13, 43)) },
    { kind: 'thread', wobble: 0.3, points: oddTail.slice(1) },
    { kind: 'thread', wobble: 0.3, points: path(edge(-13, 43), edge(-4, 40), edge(-2, 18), edge(-6, -8), edge(-6, -26), backThrough(oddLast), oddNeedle.solid) },
    oddNeedle.long,
  ],
  front: oddNeedle.strokes,
  // Loop 1 strings rows 1 and 2 (1 to 7); loop 2 picks up 8, skips 7, goes through 6, and so on to 11.
  loops: [
    { beads: oddThree.string, direction: 'right' },
    { beads: oddRowThree, direction: 'left' },
  ],
})

// Row 4 back to the right: three beads into three gaps, and the plain turn at its end.
const ODD_FOUR_BAND = { x: 20, y: 190 }
const oddFour = bandRows(ODD_FOUR_BAND, [0, 1, 2, 3], (_, half) => (half === 3 ? 'second' : 'base'), 7)
const fourThree = oddFour.row(2, 'left')
const oddRowFour = oddFour.row(3, 'right').slice(1)
const oddFourNeedle = threaded(right(oddRowFour.at(-1)!)[1]!, heading(88))

const PEYOTE_ODD_ROW_FOUR = finished({
  width: 354,
  height: 250,
  seed: 1201,
  back: [{ kind: 'thread', points: path(oddFour.string.flatMap(right), oddTurn(oddFour.string.at(-1)!), fourThree.flatMap(left), { x: ODD_FOUR_BAND.x - 9, y: ODD_FOUR_BAND.y - 8 }, { x: ODD_FOUR_BAND.x - 4, y: ODD_FOUR_BAND.y + 26 }) }],
  beads: oddFour.beads,
  over: [{ kind: 'thread', wobble: 0.6, points: path(outOf(fourThree.at(-1)!, 'right'), oddRowFour.flatMap(right), oddFourNeedle.solid) }, oddFourNeedle.long],
  front: oddFourNeedle.strokes,
  // Row 3's own beads (8 to 11), then row 4: pick up 12, go through 10, and so on to 14 and 8.
  firstNumber: 8,
  loops: [
    { beads: fourThree.filter((bead) => bead.at.y === bandBead(ODD_FOUR_BAND, 0, 2).y), direction: 'left' },
    { beads: oddRowFour, direction: 'right' },
  ],
})

// Every odd row after: the same turn, round the thread the last one left at the edge.
const EDGE_BAND = { x: 28, y: 197 }
const oddFive = bandRows(EDGE_BAND, [0, 1, 2, 3, 4], (_, half) => (half === 4 ? 'second' : 'base'), 7)
const [fiveThree, fiveFour, rowFive] = [oddFive.row(2, 'left'), oddFive.row(3, 'right'), oddFive.row(4, 'left')]
const fiveLast = rowFive.at(-1)!
const fiveNeedle = threaded(backThrough(fiveLast)[1]!, heading(40))
const side = (x: number, y: number): Point => ({ x: EDGE_BAND.x + x, y: EDGE_BAND.y + y })
/** The thread row 3's turn left at the edge, out of its last bead, down to the tail and back. */
const edgeThread = [side(-5, -14), side(-11, 2), side(-9, 20), side(-3, 26)]

const PEYOTE_ODD_EDGE = finished({
  width: 354,
  height: 256,
  seed: 1151,
  back: [{ kind: 'thread', points: path(oddFive.string.flatMap(right), oddTurn(oddFive.string.at(-1)!), fiveThree.flatMap(left), edgeThread, side(-1, 6), side(-2, -12), fiveFour.flatMap(right)) }],
  beads: oddFive.beads,
  over: [
    { kind: 'thread', wobble: 0.6, points: path(outOf(fiveFour.at(-1)!, 'right'), oddTurn(fiveFour.at(-1)!), rowFive.flatMap(left), side(-9, -60), side(-20, -40), side(-22, -14), side(-15, 0)) },
    { kind: 'thread', wobble: 0.3, points: path(outOf(fiveThree.at(-1)!, 'left'), edgeThread) },
    { kind: 'thread', wobble: 0.3, points: path(side(-15, 0), side(-4, -4), side(-2, -28), side(-6, -54), side(-6, -72), backThrough(fiveLast), fiveNeedle.solid) },
    fiveNeedle.long,
  ],
  front: fiveNeedle.strokes,
  // Row 4's own beads (12 to 14), then row 5: pick up 15, go through 14, and so on to 18.
  firstNumber: 12,
  loops: [
    { beads: fiveFour.filter((bead) => bead.at.y === bandBead(EDGE_BAND, 1, 3).y), direction: 'right' },
    { beads: rowFive, direction: 'left' },
  ],
})

// Following the pattern: six rows woven, row 7 begun from the right. The next bead is on the thread, lifted over the gap
// it settles into, and the needle goes on from it.
const FOLLOW_BAND = { x: 40, y: 190 }
/** A stripe of `second` climbs across them along peyote's diagonal. */
const wovenRows = band(
  FOLLOW_BAND,
  [0, 1, 2, 3, 4, 5].flatMap((half) =>
    [0, 1, 2, 3, 4, 5].filter((column) => column % 2 !== half % 2).map((column) => [column, half, (((column - half) % 6) + 6) % 6 === 1 ? 'second' : 'base'] as const),
  ),
)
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

// Zip the ends: the band bent round, row 1's end above and the last row's below, the beads of each standing out where
// the other has its gaps. The thread ends the last row at the right, so the zip runs right to left.
const ZIP_END = { x: 40, y: 204 }
const ZIP_START = { x: 40, y: 140 }
const startEdge = bandRows(ZIP_START, [0, 1], () => 'base')
const endEdge = bandRows(ZIP_END, [0, 1], () => 'second')
// Row 1 stands out downwards in columns 1, 3 and 5, the last row upwards in 2, 4 and 6.
const startOut = startEdge.string.filter((bead) => bead.at.y === ZIP_START.y)
const [end0, end2, end4] = endEdge.string.filter((bead) => bead.at.y !== ZIP_END.y) as [SketchBead, SketchBead, SketchBead]
// The thread comes out of the bead at the right edge, one of the row before the last.
const end5 = endEdge.string.at(-1)!
const [start1, start3, start5] = startOut as [SketchBead, SketchBead, SketchBead]
const zipFrom: SketchBead = { ...end5, color: 'this-one' }
const zipBeads = [...startEdge.beads, ...endEdge.beads.map((bead) => (bead === end5 ? zipFrom : bead))]
const zipNeedle = threaded(left(end0)[1]!, heading(100))

const PEYOTE_ENDS = finished({
  width: 336,
  height: 182,
  seed: 551,
  back: [],
  beads: [...bandRows({ x: 32, y: 54 }, [0, 1], () => 'base').beads, ...bandRows({ x: 32, y: 130 }, [0, 1], () => 'second').beads],
  over: [],
  front: [],
})

const PEYOTE_ZIP = finished({
  width: 336,
  height: 272,
  seed: 501,
  // The thread inside bead 1, on its way out.
  back: [{ kind: 'thread', points: path(right(zipFrom)) }],
  beads: zipBeads,
  over: [
    {
      kind: 'thread',
      wobble: 0.6,
      points: path(outOf(zipFrom, 'right'), turn(zipFrom, 'right'), [start5, end4, start3, end2, start1, end0].flatMap(left), zipNeedle.solid),
    },
    zipNeedle.long,
  ],
  front: zipNeedle.strokes,
  // 1 is the bead the thread comes out of, 2 the nearest bead of row 1, and on from one end to the other.
  loops: [
    { beads: [zipFrom], direction: 'right' },
    { beads: [start5, end4, start3, end2, start1, end0], direction: 'left' },
  ],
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

/** By their `::drawing[name]`. */
export const BEAD_SKETCHES = {
  'peyote-band-start': PEYOTE_BAND_START,
  'peyote-stop-bead': PEYOTE_STOP_BEAD,
  'peyote-first-string': PEYOTE_FIRST_STRING,
  'peyote-row-three': PEYOTE_ROW_THREE,
  'peyote-gaps': PEYOTE_GAPS,
  'peyote-row-four': PEYOTE_ROW_FOUR,
  'peyote-second-needle': PEYOTE_SECOND_NEEDLE,
  'peyote-odd-row-three': PEYOTE_ODD_ROW_THREE,
  'peyote-odd-row-four': PEYOTE_ODD_ROW_FOUR,
  'peyote-odd-edge': PEYOTE_ODD_EDGE,
  'peyote-next-bead': PEYOTE_NEXT_BEAD,
  'peyote-ends': PEYOTE_ENDS,
  'peyote-zip': PEYOTE_ZIP,
  'weave-in-tail': WEAVE_IN_TAIL,
  'half-hitch': HALF_HITCH,
  'slide-clasp': SLIDE_CLASP,
} satisfies Record<string, BeadSketchLayout>
