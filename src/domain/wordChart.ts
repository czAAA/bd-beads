import { colorAt, forEachBead, type BeadMap } from './canvas'
import { rotationSwapsAxes, type GridPosition, type Rotation, type FrameRef } from './grid'
import { isPair, settingsOf } from './frameShape'
import { SECOND_EARRING_COLUMN } from './frameLayout'
import { frameRowMarks, frameRowOrder } from './rowProgress'
import { joinedNumbers } from './rowNumbers'
import { frameQuarterTurnOf } from './table'
import { frameWeave } from './layerWeave'
import { beadsOfLayer, frameById } from './layerRecord'
import { inBox, paintedFrameBox } from './projectExtent'
import type { Project } from './project'
import { describeWeave, type Weave } from './weave'
import type { OrderStep, RoundSide, RowOrder, SpineRow } from './rowOrder'

/** Pure data, in the order Row progress counts; the words and the drawing are the export's. */

/** No letter for empty cells. */
export interface WordRun {
  count: number
  letter: string | undefined
}

/** The runs of its corner pair's beads, picked up together (none at a corner of one bead), then of its singles. */
export interface WordSide {
  corner: WordRun[]
  singles: WordRun[]
}

/** Runs before the spine pair, of the pair's two, picked up together, and after it. */
export interface WordSpine {
  before: WordRun[]
  pair: WordRun[]
  after: WordRun[]
}

interface WordRow {
  /** The printed chart's ruler's for its row: from 1 in the order woven, `last` where a line holds more than one
   * (peyote's first, rows 1 and 2, and a brick stitch Drop's block). A Custom frame's lines count from 1. */
  number: number
  last?: number
  /** For peyote, brick stitch and a Kite: L reads left to right, R right to left; top to bottom and bottom to top
   * where rows run down the picture. */
  marker?: 'L' | 'R'
  /** On the first row worked with the thread's other end (brick stitch below its widest row), the number of the row at
   * whose first bead that end hangs. */
  otherEnd?: number
  /** A Custom frame's. A join lists no runs. */
  step?: OrderStep
  runs: WordRun[]
  /** The same beads as `runs` cut where a side starts; none for a ring, a row, a strand, a loop or a join. */
  sides?: WordSide[]
  /** The same beads as `runs`. */
  spine?: WordSpine
  /** The same beads as `runs`, a brick stitch Drop's block cut into its stacks. */
  stacks?: WordRun[][]
}

type Edge = 'top' | 'right' | 'bottom' | 'left'

export interface WordChart {
  /** Rows carry an (L) or (R): the Technique's own, or a Kite's rows back and forth; the others all read left to
   * right, or top to bottom where rows run down the picture. */
  marked: boolean
  /** A Custom frame's marked rows running down the picture, so (L) is the top. */
  down?: true
  /** Where Row 1 is on the picture as displayed (rotation included). */
  firstEdge: Edge
  /** Where a Technique takes two passes a line (peyote): whether a row takes an even or an odd number of stitches. */
  count?: 'even' | 'odd'
  rows: WordRow[]
  /** So the header can say "1–24". */
  lastNumber: number
  /** So the key names the cross a run writes for an empty cell (`×`). */
  hasEmpty: boolean
  /** A Custom frame's, in place of the edge Row 1 is at: `widest` and `lowestWidest` (of several) go up and then
   * down, `loops` is a base with loops under it, `parts` go in making order and then their joins. */
  start?: 'centre' | 'point' | 'base' | 'widest' | 'lowestWidest' | 'loops' | 'parts'
  /** `copy`: the second is an exact copy, so only the first is written and a note says to make it twice; `two`: they
   * differ, both written, one after the other. */
  earrings?: 'copy' | 'two'
}

// The grid never turns, only its presentation does, so a turn moves the first row around the picture's edges
// (printPages' acrossReversed and downReversed say the same).
const FIRST_EDGE: Record<Rotation, Edge> = { 0: 'top', 90: 'right', 180: 'bottom', 270: 'left' }

const OPPOSITE: Record<Edge, Edge> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }

// Whether a row's positions count up from left to right (top to bottom for a row that runs down the picture).
const ASCENDS: Record<Rotation, boolean> = { 0: true, 90: true, 180: false, 270: false }

/** Undefined with no Frame. */
export function wordChartOf(project: Project, ref: FrameRef): WordChart | undefined {
  const frame = frameById(project, ref)
  const weave = frameWeave(project, ref)
  const { wordChart, twoPasses } = describeWeave(weave)
  if (!frame) {
    return undefined
  }
  const order = frameRowOrder(project, ref)
  if (order.stepOf) {
    return customWordChart(project, order, ref)
  }
  // Trimmed as the chart is: the rows from the first bead to the last, each across the beads' columns only.
  const box = paintedFrameBox(project, ref)
  // As the picture shows them: at the Frame's nearest quarter turn on the table.
  const shown = frameQuarterTurnOf(project, ref)
  const ascends = ASCENDS[shown]
  const beads = beadsOfLayer(project, ref)!
  let hasEmpty = false

  // The Row order counts the painted box alone, but for a Frame woven whole (started before file version 22), which is
  // trimmed here. Peyote's first pass is its whole first line (Rows 1&2), so where that line is trimmed away the first
  // kept line's two passes become one.
  const kept: { pass: number; joined?: number; positions: GridPosition[] }[] = []
  for (let pass = 0; pass < order.count; pass += 1) {
    const positions = order.positionsOf(pass).filter((position) => inBox(box, position))
    if (positions.length > 0) kept.push({ pass, positions })
  }
  if (twoPasses && kept.length > 1 && kept[0]!.pass > 0 && order.lineOf(kept[0]!.pass) === order.lineOf(kept[1]!.pass)) {
    const [first, second] = [kept[0]!, kept[1]!]
    const both = [...first.positions, ...second.positions].sort((p, q) => p.column - q.column)
    kept.splice(0, 2, { pass: first.pass, joined: second.pass, positions: order.backwardOf!(first.pass) ? both.reverse() : both })
  }
  const printed = frameRowMarks(project, ref, order)
  // The rows of the pass as the rulers print them: a Selection export's are the whole chart's, matched to this part's
  // passes where a row holds two.
  const numbersOf = (pass: number, positions: readonly GridPosition[]) =>
    [...new Set(positions.map(({ row }) => row))].flatMap((row) => {
      const [own, shownMarks] = [order.marksOf({ row, column: 0 }), printed(row)]
      const at = own.findIndex((mark) => mark.pass === pass)
      return own.length === shownMarks.length && at >= 0 ? [shownMarks[at]!] : shownMarks
    })

  const otherEnd = kept.findIndex(({ pass }) => pass >= (order.otherEndFrom ?? Number.POSITIVE_INFINITY))
  const rows: WordRow[] = kept.map(({ pass, joined, positions }) => {
    const stacks = order.stacksOf?.(pass, positions)
    const colors = lettersOf(project, beads, stacks?.flat() ?? positions)
    // L where it is picked up from the picture's left, or top.
    const marker = wordChart.marked ? (ascends !== order.backwardOf!(pass) ? 'L' : 'R') : undefined
    hasEmpty ||= colors.includes(undefined)
    const { first, last } = joinedNumbers([...numbersOf(pass, positions), ...(joined === undefined ? [] : numbersOf(joined, positions))])!
    return { number: first, ...(last > first ? { last } : {}), ...(marker ? { marker } : {}), runs: runsOf(colors), ...(stacks ? { stacks: stackRuns(project, beads, stacks) } : {}) }
  })
  if (otherEnd > 0) rows[otherEnd] = { ...rows[otherEnd]!, otherEnd: rows[0]!.number }

  return {
    marked: wordChart.marked,
    firstEdge: order.fromLast ? OPPOSITE[FIRST_EDGE[shown]] : FIRST_EDGE[shown],
    ...(twoPasses ? { count: stitchesAcross(weave, box?.column ?? 0, box?.columns ?? frame.columns) % 2 === 0 ? 'even' : 'odd' } : {}),
    rows,
    lastNumber: rows[rows.length - 1]?.number ?? 0,
    hasEmpty,
  }
}

/** The blocks of Drop columns, counted from the Frame's own first, that they touch. A column cycle is two blocks. */
function stitchesAcross(weave: Weave, first: number, columns: number): number {
  const { columnCycle, staggerStart } = describeWeave(weave)
  const [drop, from] = [columnCycle / 2, first + staggerStart]
  return Math.floor((from + columns - 1) / drop) - Math.floor(from / drop) + 1
}

/** `undefined` is an empty position. */
function lettersOf(project: Project, beads: BeadMap, positions: readonly GridPosition[]): (string | undefined)[] {
  return positions.map(({ row, column }) => {
    const hex = colorAt(beads, row, column)
    return hex === null ? undefined : (project.paletteLetters?.[hex] ?? '?')
  })
}

function stackRuns(project: Project, beads: BeadMap, stacks: readonly GridPosition[][]): WordRun[][] {
  return stacks.map((stack) => runsOf(lettersOf(project, beads, stack)))
}

function runsOf(letters: readonly (string | undefined)[]): WordRun[] {
  const runs: WordRun[] = []
  for (const letter of letters) {
    const last = runs[runs.length - 1]
    if (last && last.letter === letter) last.count += 1
    else runs.push({ count: 1, letter })
  }
  return runs
}

/** Each its corner pair's beads and then its singles; a corner of one bead is a single. */
function cutIntoSides(letters: readonly (string | undefined)[], sides: readonly RoundSide[]): WordSide[] {
  let at = 0
  return sides.map(({ corner, singles }) => {
    const pair = corner > 1 ? corner : 0
    const side = { corner: runsOf(letters.slice(at, at + pair)), singles: runsOf(letters.slice(at + pair, at + corner + singles)) }
    at += corner + singles
    return side
  })
}

function roundThePair(letters: readonly (string | undefined)[], { pair }: SpineRow): WordSpine {
  return { before: runsOf(letters.slice(0, pair)), pair: runsOf(letters.slice(pair, pair + 2)), after: runsOf(letters.slice(pair + 2)) }
}

/** One line per pass of its Row order, numbered from 1, each round read round the shape, each Kite row back and forth
 * from the wing it starts at and each row of a Fringe earring's brick stitch top back and forth; a join is a line of its own with no runs. */
function customWordChart(project: Project, order: RowOrder, ref: FrameRef): WordChart {
  const beads = beadsOfLayer(project, ref)!
  const frame = frameById(project, ref)
  const settings = frame && settingsOf(frame)
  // A Slanted fringe's second earring is the first's reflection, never a copy, however they are painted.
  const earrings = frame && isPair(frame) ? (settings!.fringeStyle !== 'slanted' && secondIsCopy(beads) ? 'copy' : 'two') : undefined
  let hasEmpty = false
  let parts = false
  let strands = false
  let loops = false
  // The Frame's own turn, as the picture shows it: a row's side follows how it lies.
  const shown = frameQuarterTurnOf(project, ref)
  const numberOfPass = new Map<number, number>()
  let down = false
  const rows: WordRow[] = []
  for (let pass = 0; pass < order.count; pass += 1) {
    // The second earring of an exact copy is not written out again.
    if (earrings === 'copy' && order.positionsOf(pass).some(({ column }) => column >= SECOND_EARRING_COLUMN)) continue
    const step = earrings === 'copy' ? withoutPart(order.stepOf!(pass)!) : order.stepOf!(pass)!
    parts ||= step.kind === 'join' || (step.kind !== 'strand' && step.kind !== 'loop' && step.part !== undefined)
    strands ||= step.kind === 'strand'
    loops ||= step.kind === 'loop'
    const stacks = order.stacksOf?.(pass)
    const letters = step.kind === 'join' ? [] : lettersOf(project, beads, stacks?.flat() ?? order.wordsOf?.(pass) ?? order.positionsOf(pass))
    hasEmpty ||= letters.includes(undefined)
    const sides = order.sidesOf?.(pass)
    const spine = order.spineOf?.(pass)
    const across = spine ? { marker: spine.from === 'left' ? ('L' as const) : ('R' as const), spine: roundThePair(letters, spine) } : {}
    const backward = step.kind === 'row' ? order.backwardOf?.(pass) : undefined
    const side = backward === undefined ? {} : { marker: ASCENDS[shown] !== backward ? ('L' as const) : ('R' as const) }
    down ||= backward !== undefined && rotationSwapsAxes(shown)
    const from = order.otherEndOf?.(pass)
    const otherEnd = from === undefined ? {} : { otherEnd: numberOfPass.get(from)! }
    numberOfPass.set(pass, rows.length + 1)
    rows.push({ number: rows.length + 1, step, ...side, ...otherEnd, runs: runsOf(letters), ...(sides ? { sides: cutIntoSides(letters, sides) } : {}), ...across, ...(stacks ? { stacks: stackRuns(project, beads, stacks) } : {}) })
  }
  const first = order.stepOf!(0)
  return {
    marked: rows.some(({ marker }) => marker !== undefined),
    ...(down ? { down: true as const } : {}),
    firstEdge: 'top',
    rows,
    lastNumber: rows.length,
    hasEmpty,
    start: parts && !earrings ? 'parts' : loops ? 'loops' : strands ? (!settings?.topShape ? 'base' : settings.bodyRows ? 'lowestWidest' : 'widest') : first?.kind === 'row' ? 'point' : 'centre',
    ...(earrings ? { earrings } : {}),
  }
}

/** Every bead of the first, in the color it has, and no other. */
function secondIsCopy(beads: BeadMap): boolean {
  const [first, second] = [new Map<string, string>(), new Map<string, string>()]
  forEachBead(beads, (row, column, hex) => (column >= SECOND_EARRING_COLUMN ? second.set(`${row}:${column - SECOND_EARRING_COLUMN}`, hex) : first.set(`${row}:${column}`, hex)))
  return first.size === second.size && [...first].every(([key, hex]) => second.get(key) === hex)
}

/** With one earring written out, there is no other part to tell it from. */
function withoutPart(step: OrderStep): OrderStep {
  if (step.kind === 'join' || step.kind === 'strand' || step.kind === 'loop') return step
  const { part: _part, ...rest } = step
  return rest
}
