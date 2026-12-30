// The way the thread goes through what a pass picks up: a rule for each Technique's rows (weave.ts names it), and one
// each for a round, a strand and a loop. In bead widths where the Layer lies, so a turned Frame's go with it.

interface Point {
  x: number
  y: number
}

/** `x` and `y` are its middle, `angle` its turn about it in radians, clockwise on screen. */
export interface LaidBead extends Point {
  width: number
  height: number
  angle: number
  /** An empty position holds no bead for the thread to go through. */
  painted: boolean
}

/** A line of corners each time the thread comes up on the face; between two of them it goes behind the piece. */
export interface ThreadWay {
  stretches: Point[][]
  /** It ends with the needle still in the beads, its point at the way's end, so what stands outside keeps its place. */
  endsWithin?: true
}

export interface RowBeads {
  /** From the first painted bead to the last as they are picked up, a brick stitch Drop's stack by stack; every other
   * bead is a stack of its own. */
  stacks: readonly (readonly LaidBead[])[]
  /** The painted beads of the pass before. */
  before: readonly LaidBead[]
  /** The painted beads of the first pass, which the row behind it hangs from. */
  first: readonly LaidBead[]
  /** The first row, which nothing holds yet. */
  ladder: boolean
  /** The way the work grows from row to row. */
  grows: Point
}

export type RowThread = (row: RowBeads) => ThreadWay

/** How far the thread shows past the edge it leaves by. */
const OUT = 0.55
/** Of a bead's side across the thread, from its middle to each of two threads through one bead. */
const APART = 0.17

const alongOf = ({ angle }: LaidBead): Point => ({ x: Math.cos(angle), y: Math.sin(angle) })
const acrossOf = ({ angle }: LaidBead): Point => ({ x: -Math.sin(angle), y: Math.cos(angle) })
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y
const less = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y })
const moved = (from: Point, way: Point, by: number): Point => ({ x: from.x + way.x * by, y: from.y + way.y * by })
const sameTurn = (a: LaidBead, b: LaidBead) => Math.abs(a.angle - b.angle) < 1e-6
/** `along` a bead's own width from its middle, and `across` it. */
const inBead = (bead: LaidBead, along: number, across = 0): Point => moved(moved(bead, alongOf(bead), along), acrossOf(bead), across)

/** A row's own axes, which all its beads share: points are named along it and across it, and put back where it lies. */
function rowAxes(bead: LaidBead) {
  const [along, across] = [alongOf(bead), acrossOf(bead)]
  return {
    named: (point: Point): Point => ({ x: dot(point, along), y: dot(point, across) }),
    laid: ({ x, y }: Point): Point => ({ x: along.x * x + across.x * y, y: along.y * x + across.y * y }),
  }
}

/** Loom: once across through the row's beads, in at its first and out past its last. */
export const straightAcross: RowThread = ({ stacks }) => {
  const beads = stacks.flat().filter(({ painted }) => painted)
  const { named, laid } = rowAxes(beads[0]!)
  const { width } = beads[0]!
  const [first, last] = [named(beads[0]!), named(beads.at(-1)!)]
  const way = Math.sign(last.x - first.x) || 1
  const [start, end] = [first.x - way * (width / 2 + OUT), last.x + way * (width / 2 + OUT)]
  return { stretches: [[{ x: start, y: first.y }, { x: end, y: first.y }].map(laid)] }
}

/** Past a stack's end, where the thread turns. */
const PAST_STACK = 0.05
/** Of a bead's height, how far under its row the thread goes to catch the thread of the row before. */
const UNDER = 0.2
/** From a stack's middle to each of two threads through it. */
const DOWN_AND_UP = 0.22
/** Beside a stack, from its side. */
const BESIDE = 0.1

/** Once through a stack, or past it: `x` along the row, `at` the stack it turns level with. */
interface Leg {
  at: number
  x: number
  rises: boolean
}

/** The ladder: the first two stacks sewn through twice, then each next one, the one before it, and it again. It always
 * starts up; where that leaves it under the last stack, it comes back up beside it. */
function ladderLegs(xs: readonly number[], off: number, outside: number): Leg[] {
  const leg = (at: number, x: number, rises: boolean): Leg => ({ at, x: xs[at]! + x, rises })
  if (xs.length === 1) return [leg(0, 0, true)]
  const legs = [leg(0, -off, true), leg(1, off, false), leg(0, off, true), leg(1, -off, false)]
  for (let at = 2; at < xs.length; at += 1) {
    const rises = at % 2 === 0
    legs.push(leg(at, -off, rises), leg(at - 1, off, !rises), leg(at, off, rises))
  }
  const last = xs.length - 1
  if (!legs.at(-1)!.rises) legs.push(leg(last, outside, true))
  return legs
}

/** Brick stitch: a ladder first; a later row comes out of the row before, up its first stack, then down and up each next
 * one under that row's thread. A first stack set in has none to hold to, so the thread goes up beside it first. Beside an
 * empty position it still turns level. */
export const downAndUp: RowThread = ({ stacks, before, first, ladder, grows }) => {
  const strung = stacks.filter((stack) => stack.some(({ painted }) => painted))
  const { named, laid } = rowAxes(strung[0]![0]!)
  const up = Math.sign(named(grows).y) || -1
  const { width, height } = strung[0]![0]!
  const at = (bead: LaidBead) => ({ x: named(bead).x, y: named(bead).y * up })
  const xs = strung.map((stack) => at(stack[0]!).x)
  const way = Math.sign(xs.at(-1)! - xs[0]!) || 1
  const [off, outside] = [way * width * DOWN_AND_UP, way * (width / 2 + BESIDE)]
  const highs = strung.map((stack) => Math.max(...stack.filter(({ painted }) => painted).map((bead) => at(bead).y)) + height / 2 + PAST_STACK)
  const under = ladder ? PAST_STACK : height * UNDER
  const ownLows = strung.map((stack) => Math.min(...stack.filter(({ painted }) => painted).map((bead) => at(bead).y)) - height / 2 - under)
  // A later row turns at one level, the row before's: also under a stack whose lower positions are empty.
  const lows = ladder ? ownLows : ownLows.map(() => Math.min(...ownLows))

  // What the row hangs from: the beads of the row before right under it.
  const foot = Math.min(...strung.flat().map((bead) => at(bead).y))
  /** One row under the foot: between half a bead and one and a half. */
  const isUnder = (bead: LaidBead) => sameTurn(bead, strung[0]![0]!) && foot - at(bead).y > height / 2 && foot - at(bead).y < height * 1.5
  const holding = ladder ? [] : [...before, ...first].filter(isUnder)
  const setIn = holding.some((bead) => (at(bead).x - xs[0]!) * way < -width / 4)

  let legs: Leg[]
  if (ladder) legs = ladderLegs(xs, off, outside)
  else {
    const stitch = (x: number, index: number): Leg[] => [{ at: index, x: x - off, rises: false }, { at: index, x: x + off, rises: true }]
    const opening: Leg[] = setIn ? [{ at: 0, x: xs[0]! - outside, rises: true }, ...stitch(xs[0]!, 0)] : [{ at: 0, x: xs[0]!, rises: true }]
    legs = [...opening, ...xs.slice(1).flatMap((x, index) => stitch(x, index + 1))]
  }

  /** Where the thread goes over from one leg to another, at the top or under the foot. */
  const turn = (from: Leg, to: Leg, top: boolean) => (top ? Math.max(highs[from.at]!, highs[to.at]!) : Math.min(lows[from.at]!, lows[to.at]!))
  const corners = legs.flatMap((leg, index) => [
    { x: leg.x, y: turn(leg, legs[index - 1] ?? leg, !leg.rises) },
    { x: leg.x, y: turn(leg, legs[index + 1] ?? leg, leg.rises) },
  ])

  // Out of the bead of the row before nearest the row's start.
  const entry = corners[0]!
  const [from] = [...holding].sort((a, b) => Math.abs(at(a).x - entry.x) - Math.abs(at(b).x - entry.x))
  if (from) {
    const x = at(from).x + Math.sign(entry.x - at(from).x) * width * DOWN_AND_UP
    corners.unshift({ x, y: at(from).y }, { x, y: entry.y })
  }
  return { stretches: [corners.map(({ x, y }) => laid({ x, y: y * up }))] }
}

/** Of the pass before, those the thread meets from `bead` on toward `way` along it, nearest first: on its own panel,
 * within a bead's width across. */
function metFrom(bead: LaidBead, way: number, before: readonly LaidBead[]): { bead: LaidBead; at: number; across: number }[] {
  const [along, across] = [alongOf(bead), acrossOf(bead)]
  return before
    .filter((other) => sameTurn(other, bead))
    .map((other) => ({ bead: other, at: dot(less(other, bead), along) * way, across: Math.abs(dot(less(other, bead), across)) }))
    .filter(({ at, across }) => at > bead.width / 4 && across <= 1)
    .sort((a, b) => a.at - b.at)
}

/** The beads picked up, and between two of them those of the pass before that sit there. */
function withBetween(beads: readonly LaidBead[], before: readonly LaidBead[]): LaidBead[] {
  return beads
    .flatMap((bead, at) => {
      const next = beads[at + 1]
      if (!next || !sameTurn(bead, next)) return [bead]
      const far = dot(less(next, bead), alongOf(bead))
      const between = metFrom(bead, Math.sign(far), before).filter((met) => met.at < Math.abs(far) - bead.width / 4)
      return [bead, ...between.map((met) => met.bead)]
    })
    .filter(({ painted }) => painted)
}

/** The way through the bead at `at`: toward the next one, away from the one before. */
function wayThrough(beads: readonly LaidBead[], at: number): number {
  return Math.sign(dot(less(beads[at + 1] ?? beads[at]!, beads[at - 1] ?? beads[at]!), alongOf(beads[at]!))) || 1
}

/** In at one side of each bead and out at the other. */
function throughEach(beads: readonly LaidBead[]): Point[] {
  const corners: Point[] = []
  beads.forEach((bead, at) => {
    const half = (wayThrough(beads, at) * bead.width) / 2
    const [from, into] = [corners.at(-1), inBead(bead, -half)]
    // Over a gap the turn stays square, as between two beads that touch.
    if (from && sameTurn(beads[at - 1]!, bead)) {
      const { named, laid } = rowAxes(bead)
      const corner = { x: named(into).x, y: named(from).y }
      if (Math.abs(corner.x - named(from).x) > 0.05 && Math.abs(corner.y - named(into).y) > 0.05) corners.push(laid(corner))
    }
    corners.push(into, inBead(bead, half))
  })
  return corners
}

/** Round the thread at the edge: how far out, and back in past the bead's side. */
const EDGE_LOOP = { out: 0.4, in: 0.1 } as const

/** Peyote: through each new bead and then the one of the row before that sits between it and the next, out at the edge
 * through the last of those. Where none is left there (an odd count) it goes round the thread at the edge under its
 * last bead, and back through that. */
export const throughRowBefore: RowThread = ({ stacks, before }) => {
  const picked = stacks.flat()
  const sewn = withBetween(picked, before)
  const last = picked.at(-1)!
  const way = wayThrough(sewn, sewn.length - 1)
  // The beads side by side from the last one on; one a whole bead under it is not on the thread's line.
  const after: LaidBead[] = []
  for (const met of metFrom(last, way, before).filter(({ across }) => across < last.height * 0.75)) {
    if (met.at > (after.length + 1.1) * last.width) break
    after.push(met.bead)
  }
  const beads = [...sewn, ...after]
  const corners = throughEach(beads)
  const [first, start] = [beads[0]!, wayThrough(beads, 0)]
  // From outside, over where the row before came out; else it is in the work already.
  if (before.length > 0 && !metFrom(first, -start, before).some(({ at }) => at < first.width * 1.1)) corners.unshift(inBead(first, -start * (first.width / 2 + OUT)))
  const edge = last.width / 2
  if (after.length > 0 || before.length === 0) {
    const end = beads.at(-1)!
    return { stretches: [[...corners, inBead(end, way * (end.width / 2 + OUT))]] }
  }
  const nearest = before.reduce((a, b) => (Math.hypot(b.x - last.x, b.y - last.y) < Math.hypot(a.x - last.x, a.y - last.y) ? b : a))
  const under = ((Math.sign(dot(less(nearest, last), acrossOf(last))) || 1) * last.height) / 2
  const [out, back] = [way * (edge + EDGE_LOOP.out), way * (edge - EDGE_LOOP.in)]
  return { stretches: [[...corners, inBead(last, out), inBead(last, out, under), inBead(last, back, under), inBead(last, back), inBead(last, -way * edge)]] }
}

/** Peyote in rounds: through each new bead and the one of the round before between it and the next, straight on over a
 * corner, and at the end up through its first bead again, where the next round starts. `face` is a piece's whose back is
 * beaded too: only the beads the thread shows in, each time it comes up. */
export function roundThread(beads: readonly LaidBead[], before: readonly LaidBead[], face?: readonly (readonly LaidBead[])[]): ThreadWay {
  if (face) return { stretches: face.map((stretch) => withBetween(stretch, before)).filter((stretch) => stretch.length > 0).map(throughEach) }
  const first = beads.findIndex(({ painted }) => painted)
  return { stretches: [throughEach(withBetween([...beads.slice(first), ...beads.slice(0, first + 1)], before))] }
}

/** Past the last bead of a strand, and past its side. */
const ROUND_LAST = { under: 0.2, beside: 0.08 } as const

/** A Fringe earring's strand: down through all its beads, round the last one, and back up through the others. */
export function strandThread(beads: readonly LaidBead[]): ThreadWay {
  const [first, last] = [beads[0]!, beads.at(-1)!]
  const { named, laid } = rowAxes(first)
  const [top, low] = [named(first), named(last)]
  const down = Math.sign(low.y - top.y) || 1
  const half = (first.height / 2) * down
  const [off, side] = [first.width * APART, first.width / 2 + ROUND_LAST.beside]
  const under = low.y + half + ROUND_LAST.under * down
  const corners = [{ x: -off, y: top.y - half - OUT * down }, { x: -off, y: under }, { x: side, y: under }, { x: side, y: low.y - half }, { x: off, y: low.y - half }]
  // A strand of one bead has none over it to go back through.
  const back = beads.length > 1 ? [{ x: off, y: top.y - half }] : []
  return { stretches: [[...corners, ...back].map(({ x, y }) => laid({ x: top.x + x, y }))], endsWithin: true }
}

/** A Fringe earring's loop: from its left base bead down, round and up into the right one. */
export function loopThread(beads: readonly LaidBead[]): ThreadWay {
  const past = (end: LaidBead, inner: LaidBead | undefined): Point => {
    const way = inner ? less(end, inner) : { x: -acrossOf(end).x, y: -acrossOf(end).y }
    return moved(end, way, (end.height / 2 + OUT) / Math.hypot(way.x, way.y))
  }
  return { stretches: [[past(beads[0]!, beads[1]), ...beads.map(({ x, y }) => ({ x, y })), past(beads.at(-1)!, beads.at(-2))]] }
}
