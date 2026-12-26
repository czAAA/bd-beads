import { colorAt, forEachBead, type BeadMap, type Rect } from './canvas'
import { rotationSwapsAxes, type GridPosition, type Rotation, type FrameRef } from './grid'
import { isPair, settingsOf } from './frameShape'
import { SECOND_EARRING_COLUMN } from './frameLayout'
import { frameRowOrder } from './rowProgress'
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
  /** The printed chart's ruler's for its line, or peyote's count of its passes from 1, its first row holding rows 1
   * and 2. */
  number: number
  /** Peyote's first line, `Rows 1&2`. */
  both: boolean
  /** For peyote, brick stitch and a Kite: L reads left to right, R right to left; top to bottom and bottom to top
   * where rows run down the picture. */
  marker?: 'L' | 'R'
  /** A Custom frame's. A join lists no runs. */
  step?: OrderStep
  runs: WordRun[]
  /** The same beads as `runs` cut where a side starts; none for a ring, a row, a strand, a loop or a join. */
  sides?: WordSide[]
  /** The same beads as `runs`. */
  spine?: WordSpine
}

type Edge = 'top' | 'right' | 'bottom' | 'left'

export interface WordChart {
  /** Rows carry an (L) or (R): the Technique's own, or a Kite's rows back and forth; the others all read left to
   * right, or top to bottom where rows run down the picture. */
  marked: boolean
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

  // Peyote's first pass is the one that weaves its whole first line (Rows 1&2), so where the Frame's own first line is
  // trimmed away the first kept line's two passes become one.
  const kept: { pass: number; positions: GridPosition[] }[] = []
  for (let pass = 0; pass < order.count; pass += 1) {
    const positions = order.positionsOf(pass).filter((position) => inBox(box, position))
    if (positions.length > 0) kept.push({ pass, positions })
  }
  if (twoPasses && kept.length > 1 && kept[0]!.pass > 0 && order.lineOf(kept[0]!.pass) === order.lineOf(kept[1]!.pass)) {
    const [first, second] = [kept[0]!, kept[1]!]
    kept.splice(0, 2, { pass: first.pass, positions: [...first.positions, ...second.positions].sort((p, q) => p.column - q.column) })
  }
  const rulerNumber = rulerNumberOf(shown, box, frame)
  const numbered = frame.numberFrom ? numberedFrom(shown, frame, frame.numberFrom) : rulerNumber

  // (L) and (R) alternate from the first line kept, which ends at an edge the next pass starts over, at the right
  // where it can.
  const across = kept[0]?.positions.map(({ column }) => column) ?? []
  const [leftEdge, rightEdge] = ascends ? [across.at(0), across.at(-1)] : [across.at(-1), across.at(0)]
  const startsOver = (edge: number | undefined) => !!kept[1]?.positions.some(({ column }) => column === edge)
  const firstFromLeft = startsOver(rightEdge) || !startsOver(leftEdge)

  const rows: WordRow[] = kept.map(({ pass, positions }, index) => {
    const colors = positions.map(({ row, column }) => {
      const hex = colorAt(beads, row, column)
      return hex === null ? undefined : (project.paletteLetters?.[hex] ?? '?')
    })
    const marker = wordChart.marked ? ((index % 2 === 0) === firstFromLeft ? 'L' : 'R') : undefined
    // A loom row, and an L row, read left to right; an R row right to left.
    const leftToRight = marker !== 'R'
    if (leftToRight !== ascends) colors.reverse()
    hasEmpty ||= colors.includes(undefined)
    const line = order.lineOf(pass)
    // Peyote counts its passes, two a line, from Rows 1&2; a line woven in one pass carries its ruler's number.
    const number = twoPasses ? (index === 0 ? 1 : index + 2) : line === undefined ? index + 1 : numbered(line)
    return { number, both: twoPasses && index === 0, ...(marker ? { marker } : {}), runs: runsOf(colors) }
  })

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

/** Counted from 1 at the trimmed chart's top (rows across the picture) or left (rows down it), whichever way it is
 * turned. */
function rulerNumberOf(shown: Rotation, box: Rect | undefined, frame: { rows: number }): (line: number) => number {
  const [first, count] = [box?.row ?? 0, box?.rows ?? frame.rows]
  const edge = FIRST_EDGE[shown]
  return edge === 'top' || edge === 'left' ? (line) => line - first + 1 : (line) => first + count - line
}

/** For a Selection export: the whole chart's numbers, counted from `from`, the displayed row or column its first row
 * lies at, so a part from row 12 prints 12, 13... */
function numberedFrom(shown: Rotation, frame: { rows: number }, from: { across: number; down: number }): (line: number) => number {
  const offset = rotationSwapsAxes(shown) ? from.across : from.down
  const edge = FIRST_EDGE[shown]
  return edge === 'top' || edge === 'left' ? (line) => line - offset + 1 : (line) => frame.rows - line - offset
}

/** `undefined` is an empty position. */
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

/** One line per pass of its Row order, numbered from 1, each round read round the shape and each Kite row back and
 * forth from the wing it starts at; a join is a line of its own with no runs. */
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
  const rows: WordRow[] = []
  for (let pass = 0; pass < order.count; pass += 1) {
    // The second earring of an exact copy is not written out again.
    if (earrings === 'copy' && order.positionsOf(pass).some(({ column }) => column >= SECOND_EARRING_COLUMN)) continue
    const step = earrings === 'copy' ? withoutPart(order.stepOf!(pass)!) : order.stepOf!(pass)!
    parts ||= step.kind === 'join' || (step.kind !== 'strand' && step.kind !== 'loop' && step.part !== undefined)
    strands ||= step.kind === 'strand'
    loops ||= step.kind === 'loop'
    const letters = step.kind === 'join'
      ? []
      : (order.wordsOf?.(pass) ?? order.positionsOf(pass)).map(({ row, column }) => {
          const hex = colorAt(beads, row, column)
          return hex === null ? undefined : (project.paletteLetters?.[hex] ?? '?')
        })
    hasEmpty ||= letters.includes(undefined)
    const sides = order.sidesOf?.(pass)
    const spine = order.spineOf?.(pass)
    const across = spine ? { marker: spine.from === 'left' ? ('L' as const) : ('R' as const), spine: roundThePair(letters, spine) } : {}
    rows.push({ number: rows.length + 1, both: false, step, runs: runsOf(letters), ...(sides ? { sides: cutIntoSides(letters, sides) } : {}), ...across })
  }
  const first = order.stepOf!(0)
  return {
    marked: rows.some(({ marker }) => marker !== undefined),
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
