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

/** The Word chart (ticket 0574; CONTEXT.md's Word chart): the written pattern a weaver follows beside the picture, one
 * line per row in the order Row progress counts them. Pure data here; the words and the drawing are the export's. */

/** A run of beads of one color in a row; no letter for empty cells. */
export interface WordRun {
  count: number
  letter: string | undefined
}

/** One side of a round (ticket 0873): the runs of its corner pair's beads, picked up together (none at a corner of one
 * bead), then of its singles. */
export interface WordSide {
  corner: WordRun[]
  singles: WordRun[]
}

/** A Kite row (ticket 0874): the runs of its beads before the spine pair, of the pair's two, picked up together, and of
 * those after it. */
export interface WordSpine {
  before: WordRun[]
  pair: WordRun[]
  after: WordRun[]
}

interface WordRow {
  /** The row's number: the printed chart's ruler's for its line (ticket 1129), or peyote's count of its passes from 1, its
   * first row holding rows 1 and 2. */
  number: number
  /** Peyote's first line, `Rows 1&2`. */
  both: boolean
  /** Which end the row starts from, for peyote, brick stitch and a Kite: L reads left to right, R right to left. */
  marker?: 'L' | 'R'
  /** A Custom frame's pass (ticket 0594): the round, row, part's round or join it is. A join lists no runs. */
  step?: OrderStep
  runs: WordRun[]
  /** A round's sides, each from its corner pair (ticket 0873), the same beads as `runs` cut where a side starts; none
   * for a ring, a row, a strand, a loop or a join. */
  sides?: WordSide[]
  /** A Kite row's beads round its spine pair (ticket 0874), the same beads as `runs`. */
  spine?: WordSpine
}

type Edge = 'top' | 'right' | 'bottom' | 'left'

export interface WordChart {
  /** Whether rows carry an (L) or (R): the Technique's own, or a Kite's rows back and forth (ticket 0874); the others all
   * read left to right. */
  marked: boolean
  /** Where on the picture Row 1 is, as it is displayed (rotation included). */
  firstEdge: Edge
  /** Where a Technique takes two passes a line (peyote): whether a row takes an even or an odd number of stitches. */
  count?: 'even' | 'odd'
  rows: WordRow[]
  /** The last row number, so the header can say "1–24". */
  lastNumber: number
  /** Whether any cell is empty, so the key names the cross a run writes for it (`×`, ticket 0963). */
  hasEmpty: boolean
  /** A Custom frame's start in place of the edge Row 1 is at (ticket 0594): rounds from the centre, rows from a Kite's
   * point, a Fringe earring's top from its base and then its strands (ticket 0597), or parts in making order and then
   * their joins; `widest` where a Diamond or Arrowhead top's rows go up and then down from its widest (tickets 1433, 1434),
   * `lowestWidest` where a Long diamond's Body rows make several as wide and they start at the lowest (ticket 1435), `loops` where a Looped fringe's loops follow the base in place of strands (ticket 1436). */
  start?: 'centre' | 'point' | 'base' | 'widest' | 'lowestWidest' | 'loops' | 'parts'
  /** A pair of earrings (a Fringe earring made twice): `copy` when the second is an exact copy of the first, so only the
   * first is written and a note says to make it twice; `two` when they differ, both written, one after the other. */
  earrings?: 'copy' | 'two'
}

// Where the Frame's first row lies on the displayed picture: the grid never turns, only its presentation does
// (rotation), so a turn moves it around the picture's edges (printPages' acrossReversed and downReversed say the same).
const FIRST_EDGE: Record<Rotation, Edge> = { 0: 'top', 90: 'right', 180: 'bottom', 270: 'left' }

const OPPOSITE: Record<Edge, Edge> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }

// Whether a row's positions count up from left to right (top to bottom for a row that runs down the picture).
const ASCENDS: Record<Rotation, boolean> = { 0: true, 90: true, 180: false, 270: false }

/** The Word chart of a Project's Frame, or undefined with no Frame. Row by row asks for it, whatever Letters says (ticket 0916). */
export function wordChartOf(project: Project, ref: FrameRef): WordChart | undefined {
  const frame = frameById(project, ref)
  const weave = frameWeave(project, ref)
  const { wordChart, twoPasses, weavesFrom } = describeWeave(weave)
  if (!frame) {
    return undefined
  }
  const order = frameRowOrder(project, ref)
  if (order.stepOf) {
    return customWordChart(project, order, ref)
  }
  // Trimmed as the chart is (ticket 1128): the rows from the first bead to the last, each across the beads' columns only.
  const box = paintedFrameBox(project, ref)
  // The Frame's own rows, as the picture shows them: at the Frame's nearest quarter turn on the table (ticket 1185).
  const shown = frameQuarterTurnOf(project, ref)
  const ascends = ASCENDS[shown]
  const beads = beadsOfLayer(project, ref)!
  let hasEmpty = false

  // The passes with beads in the trimmed chart; peyote's first is the one that weaves its whole first line (Rows 1&2), so
  // where the Frame's own first line is trimmed away the first kept line's two passes become one (ticket 1129).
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

  const rows: WordRow[] = kept.map(({ pass, positions }, index) => {
    const colors = positions.map(({ row, column }) => {
      const hex = colorAt(beads, row, column)
      return hex === null ? undefined : (project.paletteLetters?.[hex] ?? '?')
    })
    // (L) and (R) alternate from the first line kept.
    const marker = wordChart.marked ? (index % 2 === 0 ? 'L' : 'R') : undefined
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
    firstEdge: weavesFrom === 'lastRow' ? OPPOSITE[FIRST_EDGE[shown]] : FIRST_EDGE[shown],
    ...(twoPasses ? { count: stitchesAcross(weave, box?.column ?? 0, box?.columns ?? frame.columns) % 2 === 0 ? 'even' : 'odd' } : {}),
    rows,
    lastNumber: rows[rows.length - 1]?.number ?? 0,
    hasEmpty,
  }
}

/** The stitches `columns` columns from `first` take (ticket 1287): the blocks of Drop columns, counted from the Frame's
 * own first, that they touch. A column cycle is two blocks. */
function stitchesAcross(weave: Weave, first: number, columns: number): number {
  const { columnCycle, staggerStart } = describeWeave(weave)
  const [drop, from] = [columnCycle / 2, first + staggerStart]
  return Math.floor((from + columns - 1) / drop) - Math.floor(from / drop) + 1
}

/** The number the printed chart's ruler gives a Frame row (ticket 1129; PrintChartPage card): counted from 1 at the
 * trimmed chart's top (rows across the picture) or left (rows down it), whichever way it is turned. */
function rulerNumberOf(shown: Rotation, box: Rect | undefined, frame: { rows: number }): (line: number) => number {
  const [first, count] = [box?.row ?? 0, box?.rows ?? frame.rows]
  const edge = FIRST_EDGE[shown]
  return edge === 'top' || edge === 'left' ? (line) => line - first + 1 : (line) => first + count - line
}

/** A Selection export's row numbers (ticket 1210): the whole chart's, counted from `from`, the displayed row or column
 * its first row lies at, so a part from row 12 prints 12, 13...; a row from the edge the chart counts from. */
function numberedFrom(shown: Rotation, frame: { rows: number }, from: { across: number; down: number }): (line: number) => number {
  const offset = rotationSwapsAxes(shown) ? from.across : from.down
  const edge = FIRST_EDGE[shown]
  return edge === 'top' || edge === 'left' ? (line) => line - offset + 1 : (line) => frame.rows - line - offset
}

/** A pass's letters in order as runs of one letter: `undefined` for an empty position. */
function runsOf(letters: readonly (string | undefined)[]): WordRun[] {
  const runs: WordRun[] = []
  for (const letter of letters) {
    const last = runs[runs.length - 1]
    if (last && last.letter === letter) last.count += 1
    else runs.push({ count: 1, letter })
  }
  return runs
}

/** A round's letters cut into its sides (ticket 0873), each its corner pair's beads and then its singles, as runs; a
 * corner of one bead is a single. */
function cutIntoSides(letters: readonly (string | undefined)[], sides: readonly RoundSide[]): WordSide[] {
  let at = 0
  return sides.map(({ corner, singles }) => {
    const pair = corner > 1 ? corner : 0
    const side = { corner: runsOf(letters.slice(at, at + pair)), singles: runsOf(letters.slice(at + pair, at + corner + singles)) }
    at += corner + singles
    return side
  })
}

/** A Kite row's letters cut round its spine pair (ticket 0874), as runs. */
function roundThePair(letters: readonly (string | undefined)[], { pair }: SpineRow): WordSpine {
  return { before: runsOf(letters.slice(0, pair)), pair: runsOf(letters.slice(pair, pair + 2)), after: runsOf(letters.slice(pair + 2)) }
}

/** A Custom frame's Word chart (ticket 0594): one line per pass of its Row order, numbered from 1, each round read round
 * the shape and each Kite row back and forth from the wing it starts at (ticket 0874); a join is a line of its own with
 * no runs. */
function customWordChart(project: Project, order: RowOrder, ref: FrameRef): WordChart {
  const beads = beadsOfLayer(project, ref)!
  const frame = frameById(project, ref)
  const settings = frame && settingsOf(frame)
  // A Slanted fringe's second earring is the first's reflection, never a copy, however they are painted (ticket 1432).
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

/** Whether a pair's second earring has every bead of the first, in the color it has, and no other. */
function secondIsCopy(beads: BeadMap): boolean {
  const [first, second] = [new Map<string, string>(), new Map<string, string>()]
  forEachBead(beads, (row, column, hex) => (column >= SECOND_EARRING_COLUMN ? second.set(`${row}:${column - SECOND_EARRING_COLUMN}`, hex) : first.set(`${row}:${column}`, hex)))
  return first.size === second.size && [...first].every(([key, hex]) => second.get(key) === hex)
}

/** A pass without its part's number: with one earring written out, there is no other part to tell it from. */
function withoutPart(step: OrderStep): OrderStep {
  if (step.kind === 'join' || step.kind === 'strand' || step.kind === 'loop') return step
  const { part: _part, ...rest } = step
  return rest
}
