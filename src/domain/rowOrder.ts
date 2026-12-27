import { beadBounds, colorAt, forEachBead, type BeadMap, type Rect, type RowStart } from './canvas'
import { nearestQuarterTurn } from './canvasOrientation'
import { blockStart, keyOf, type FrameLayout, type LayoutJoin, type LayoutPosition } from './frameLayout'
import type { GridPosition, Rotation } from './grid'
import type { RowMark, RowNumbers } from './rowNumbers'
import { blockRows } from './rowSteps'
import { describeWeave, weaveSettings, type Weave } from './weave'

/** Row progress asks it and never the Technique (ADR 0077). A Custom frame chains one per panel, each one's passes
 * counted on from the passes before it, so a (panel, step) pointer is still one number. */
export interface RowOrder {
  /** A pointer at `count` means every pass is done. */
  count: number
  /** Whether it goes on from its first row toward the Frame's first; never on a Custom frame. */
  fromLast: boolean
  /** The first pass of the rows behind the first one where they are worked with the thread's other end, which hangs at
   * the first bead strung (brick stitch); they run the other way. None where no row lies on both sides, nor on a Custom
   * frame, whose `otherEndOf` says it. */
  otherEndFrom?: number
  /** On the first pass a part works with the thread's other end (a Fringe earring's top under its widest row), the pass
   * at whose first bead that end hangs. */
  otherEndOf?(pass: number): number | undefined
  /** Counted from the Frame's first row and column; past every pass for a position that is not woven. */
  passAt(position: GridPosition): number
  /** In the order they are picked up, counted from the Frame's first row and column; none past the last pass. */
  positionsOf(pass: number): GridPosition[]
  /** As the rulers mark it; none where a pass is not on one line. */
  lineOf(pass: number): number | undefined
  /** The numbers of the rows the pass weaves; none for a pass of no row (a Custom frame's round, strand, loop or
   * join), nor past the last. */
  numbersOf(pass: number): RowNumbers | undefined
  /** The numbers beside the row that holds the position: one, or peyote's two, the first woven first. None for a row
   * no pass weaves, nor on a peyote earring's top, which counts its passes. */
  marksOf(position: GridPosition): readonly RowMark[]
  /** The highest number of a Frame's rows; none for a Custom frame. */
  lastNumber?: number
  /** For the Word chart; none for a Frame without a shape, whose passes are its lines. */
  stepOf?(pass: number): OrderStep | undefined
  /** For the Word chart, in the order `positionsOf` lists the beads, or `wordsOf` where it has them; none for a
   * ring, a row, a strand, a join or a Frame without a shape. */
  sidesOf?(pass: number): readonly RoundSide[] | undefined
  /** For the Word chart; none for any pass but a row worked across a spine. */
  spineOf?(pass: number): SpineRow | undefined
  /** For the Word chart: a brick stitch Drop's block cut into stacks in the order they go on the needle, which
   * `positionsOf` lists row by row. Of `among`, else the whole pass; none where that is one row of beads. */
  stacksOf?(pass: number, among?: readonly GridPosition[]): GridPosition[][] | undefined
  /** Whether the pass is the first row or block of rows, which nothing holds yet: on brick stitch a ladder, a stack a
   * stitch, where every later one starts with two in one. */
  isLadder?(pass: number): boolean
  /** What the Word chart reads where the face shows only part of a pass: a Star's round round its front and its
   * mirrored back, a face bead read once on each side; none where it reads `positionsOf`. */
  wordsOf?(pass: number): GridPosition[] | undefined
  /** Of those, the beads the thread shows in on the face, a list each time it comes up from the back. */
  faceOf?(pass: number): GridPosition[][] | undefined
  /** The rows woven, in that order; this and `rowStart` are none for a Custom frame. */
  wovenRows?: readonly number[]
  /** Whether it is picked up from the Frame's last column, along a row; a Custom frame has it only for rows worked
   * back and forth along their own columns (a Fringe earring's brick stitch top). */
  backwardOf?(pass: number): boolean
  /** What the Frame holds while rows are marked done. */
  rowStart?: RowStart
}

/** The beads picked up together at its corner (a corner pair's two, one either side of a Seam), then its single
 * beads. */
export interface RoundSide {
  corner: number
  singles: number
}

/** The wing's end it starts from, as the shape stands upright, and where among the beads `positionsOf` lists its
 * spine pair comes, the two beads picked up together. */
export interface SpineRow {
  from: 'left' | 'right'
  pair: number
}

/** Numbered from 1 as a pattern counts: a round from the centre, a row in the order woven (`last` where a Drop weaves
 * several together), a strand from the first, a loop from the outermost with the two base beads it joins. */
export type OrderStep =
  | { kind: 'round' | 'row'; number: number; last?: number; part?: number }
  | { kind: 'strand'; number: number }
  | { kind: 'loop'; number: number; beads: readonly [number, number] }
  | { kind: 'join'; step: LayoutJoin['step']; parts: readonly number[] }

/** What the rows order reads of a Frame: without `beads`, the whole of it is woven. */
type RowsSheet = Weave & { rows: number; columns: number; beads?: BeadMap; rowStart?: Partial<RowStart>; angle?: number; quarterTurns?: number }

/** By bead map (ADR 0080), with what else it was worked out from. */
const rowsOrders = new WeakMap<BeadMap, { key: string; order: RowOrder }>()

/** A Drop's block stack by stack (ticket 1509), along the row as `positions` runs; `toward` is 1 where the work grows
 * to higher rows. The first block is a ladder, its stacks in turn and the last one `toward`, so the thread leaves
 * there; a later block's first stack is nearer bead first, the others farther. A stack with no bead takes no turn. */
function inStacks(positions: readonly GridPosition[], toward: 1 | -1, ladder: boolean, strung: (position: GridPosition) => boolean = () => true): GridPosition[][] | undefined {
  if (new Set(positions.map(({ row }) => row)).size < 2) return undefined
  const columns = new Map<number, GridPosition[]>()
  for (const position of positions) columns.set(position.column, [...(columns.get(position.column) ?? []), position])
  const stacks = [...columns.values()]
  const taken = stacks.filter((stack) => stack.some(strung))
  return stacks.map((stack) => {
    const at = taken.indexOf(stack)
    const ahead = ladder ? (taken.length - 1 - at) % 2 === 0 : at === 0
    return [...stack].sort((a, b) => (a.row - b.row) * (ahead ? toward : -toward))
  })
}

/** Loom and brick stitch one pass a row (brick stitch from the widest), peyote two after the first, over the box round
 * the Frame's beads. */
export function rowsOrder(sheet: RowsSheet): RowOrder {
  const { beads, rows, columns, rowStart } = sheet
  // An unmarked Technique's rows are picked up as the picture reads them, so only it follows the Frame's turn.
  const turn = nearestQuarterTurn(sheet.angle ?? 90 * (sheet.quarterTurns ?? 0))
  if (!beads) return orderOverRows(sheet, turn)
  const key = [sheet.technique, ...Object.values(weaveSettings(sheet)), sheet.staggerStart ?? 0, rows, columns, turn, rowStart?.row, rowStart?.fromLast, rowStart?.backward, rowStart?.whole].join()
  const known = rowsOrders.get(beads)
  if (known?.key === key) return known.order
  const order = orderOverRows(sheet, turn)
  rowsOrders.set(beads, { key, order })
  return order
}

/** A start stays woven though nothing is painted on its row any more, so no row marked done moves. */
function reachingRow(box: Rect, row: number | undefined): Rect {
  if (row === undefined) return box
  const top = Math.min(box.row, row)
  return { ...box, row: top, rows: Math.max(box.row + box.rows, row + 1) - top }
}

function orderOverRows(sheet: RowsSheet, turn: Rotation): RowOrder {
  const description = describeWeave(sheet)
  const { passes, twoPasses, rowSteps } = description
  const held = sheet.rowStart
  const whole = { row: 0, column: 0, rows: sheet.rows, columns: sheet.columns }
  const bounds = sheet.beads && beadBounds(sheet.beads)
  const drawing = bounds ?? whole
  const woven = held?.whole ? whole : reachingRow(drawing, held?.row)
  const span = { top: woven.row, bottom: woven.row + woven.rows - 1 }
  // A Frame woven whole was started by its box alone, whatever is painted in it.
  const beads = held?.whole ? undefined : sheet.beads
  const chosen = rowSteps.first(woven, description, beads && ((visit) => forEachBead(beads, visit)))
  const fromLast = held?.fromLast ?? chosen.fromLast
  const first = Math.min(span.bottom, Math.max(span.top, held?.row ?? chosen.row))
  const sequence = woven.rows > 0 ? [first] : []
  for (let [top, bottom] = [first, first]; sequence.length < woven.rows; ) {
    const row = rowSteps.next({ top, bottom }, span, fromLast)
    sequence.push(row)
    ;[top, bottom] = [Math.min(top, row), Math.max(bottom, row)]
  }

  // Where the box cuts a Drop's block, the first or last pass holds fewer rows.
  const block = blockRows(description)
  // A row behind the first is woven back the other way, which turns a two-pass line's halves round.
  const behind = (row: number) => (row - first) * (fromLast ? -1 : 1) < 0
  const blocks = new Map<string, number[]>()
  for (const row of sequence) {
    // One painted behind the start after it was chosen never joins the pass the start finished.
    const at = `${behind(row)},${Math.floor((row + description.staggerStart) / block)}`
    blocks.set(at, [...(blocks.get(at) ?? []), row])
  }
  const lines = [...blocks.values()]
  const lineOfRow = new Map(lines.flatMap((each, line) => each.map((row) => [row, line])))
  const reversed = (row: number) => (behind(row) ? !fromLast : fromLast)
  const passAt = ({ row, column }: GridPosition) => {
    const line = lineOfRow.get(row)
    const outside = column < woven.column || column >= woven.column + woven.columns
    return line === undefined || outside ? Number.POSITIVE_INFINITY : passes.of(line, column, reversed(row))
  }
  const count = passes.count(lines.length)
  const wovenRows = lines.flat()
  const indexOfRow = new Map(wovenRows.map((row, index) => [row, index]))
  // A peyote line holds two passes, and each is a row of its own; the first line, woven in one, is both rows.
  const numbersOf = (pass: number): RowNumbers | undefined => {
    if (pass < 0 || pass >= count) return undefined
    if (twoPasses) return pass === 0 ? { first: 1, last: 2 } : { first: pass + 2, last: pass + 2 }
    const rows = lines[pass]!
    const first = indexOfRow.get(rows[0]!)! + 1
    return { first, last: first + rows.length - 1 }
  }
  // The two halves of a peyote line lie in neighbouring blocks of Drop columns.
  const halves = [0, description.columnCycle / 2]
  const marksOf = ({ row }: GridPosition): RowMark[] => {
    const line = lineOfRow.get(row)
    if (line === undefined) return []
    if (!twoPasses) {
      const number = indexOfRow.get(row)! + 1
      return [{ first: number, last: number, pass: line }]
    }
    // The first line is one number across both halves.
    if (line === 0) return [{ ...numbersOf(0)!, pass: 0 }]
    return halves
      .map((column) => ({ column, pass: passes.of(line, column, reversed(row)) }))
      .sort((a, b) => a.pass - b.pass)
      .map(({ column, pass }) => ({ ...numbersOf(pass)!, pass, column }))
  }
  const cellsOf = (pass: number) =>
    pass < 0 || pass >= count
      ? []
      : lines[passes.lineOf(pass)]!.flatMap((row) => Array.from({ length: woven.columns }, (_, at) => ({ row, column: woven.column + at })).filter((position) => passAt(position) === pass))

  // A Frame woven whole may start on empty rows: its sides are counted from the first painted one, as printed.
  const drawn = (row: number) => row >= drawing.row && row < drawing.row + drawing.rows
  const lead = held?.whole ? Math.max(0, lines.findIndex((each) => each.some(drawn))) : 0
  const lastOfFirst = twoPasses && lead > 0 ? 2 * lead : lead
  // The next row starts over an end of the first: over the last bead strung, and from the Frame's first column where
  // both ends or neither would do.
  const nextRow = lines[lead + 1]?.[0]
  const overEnd = (column: number) => nextRow !== undefined && passAt({ row: nextRow, column }) === lastOfFirst + 1
  const backward = held?.backward ?? (overEnd(drawing.column) && !overEnd(drawing.column + drawing.columns - 1))
  // Once rows have been woven beyond the first, the rows behind it hang from its other end, so the first of them starts
  // where the first row did.
  const turnAt = lines.findIndex((each) => behind(each[0]!))
  const otherEndFrom = description.wordChart.marked && !twoPasses && turnAt > lead + 1 ? turnAt : undefined
  const backwardOf = !description.wordChart.marked
    ? () => turn === 180 || turn === 270
    : (pass: number) => {
        if (pass <= lastOfFirst) return backward
        const from = otherEndFrom !== undefined && pass >= otherEndFrom ? otherEndFrom : lastOfFirst
        return backward !== ((pass - from) % 2 === 1)
      }

  const positionsOf = (pass: number) => (backwardOf(pass) ? cellsOf(pass).reverse() : cellsOf(pass))
  // A Frame with no beads is woven whole, so all of it is strung.
  const strung = bounds ? ({ row, column }: GridPosition) => colorAt(sheet.beads!, row, column) !== null : undefined
  const isLadder = (pass: number) => passes.lineOf(pass) === lead
  const stacksOf = (pass: number, among: readonly GridPosition[] = positionsOf(pass)) =>
    among.length > 0 ? inStacks(among, reversed(among[0]!.row) ? -1 : 1, isLadder(pass), strung) : undefined

  return {
    fromLast,
    ...(otherEndFrom !== undefined ? { otherEndFrom } : {}),
    count,
    passAt,
    positionsOf,
    isLadder,
    ...(block > 1 ? { stacksOf } : {}),
    lineOf: (pass) => lines[passes.lineOf(pass)]?.[0],
    numbersOf,
    marksOf,
    lastNumber: numbersOf(count - 1)?.last ?? 0,
    wovenRows,
    backwardOf,
    rowStart: { row: first, fromLast, backward, ...(held?.whole ? { whole: true as const } : {}) },
  }
}

interface LayoutPass {
  step: OrderStep
  positions: GridPosition[]
  sides?: RoundSide[]
  spine?: SpineRow
  words?: GridPosition[]
  face?: GridPosition[][]
  stacks?: GridPosition[][]
  ladder?: boolean
  backward?: boolean
  otherEndOf?: number
}

/** The step-up leads into the corner pair across the Seam into its first panel, so its last panel's last bead comes
 * first; then side by side, a pair wherever the next bead is on another panel, its singles up to the next pair. A
 * ring, a bead a panel, has no pairs. */
function fromCornerPair(round: readonly LayoutPosition[]): { positions: LayoutPosition[]; sides?: RoundSide[] } {
  const positions = [...round.slice(-1), ...round.slice(0, -1)]
  if (new Set(round.map(({ panel }) => panel)).size === round.length) return { positions }
  const pairAt = (at: number) => at + 1 < positions.length && positions[at]!.panel !== positions[at + 1]!.panel
  const sides: RoundSide[] = []
  let at = 0
  while (at < positions.length) {
    const corner = pairAt(at) ? 2 : 1
    let singles = 0
    for (at += corner; at < positions.length && !pairAt(at); at += 1) singles += 1
    sides.push({ corner, singles })
  }
  return { positions, sides }
}

/** An odd row runs from the left wing's end in to the spine pair, the beads named 0 and 1, and out along the right
 * wing; an even row back. */
function acrossSpine(row: readonly LayoutPosition[], number: number): { positions: LayoutPosition[]; spine: SpineRow } {
  const wing = (side: number) => row.filter(({ column }) => column % 2 === side).sort((a, b) => a.column - b.column)
  const fromLeft = number % 2 === 1
  const leftToRight = [...wing(0).reverse(), ...wing(1)]
  return { positions: fromLeft ? leftToRight : leftToRight.reverse(), spine: { from: fromLeft ? 'left' : 'right', pair: wing(fromLeft ? 0 : 1).length - 1 } }
}

/** A Star square's round, front and mirrored back: from the centre front's corner pair out arm j's half, in on the
 * back, out arm j + 1's half on the back, in on the front; its partial last round the ridge out and back in, the tip
 * once, single-bead corners. Round 1 is a ring of four. */
function frontAndBack(round: readonly LayoutPosition[]): { positions: LayoutPosition[]; words: LayoutPosition[]; face: LayoutPosition[][]; sides?: RoundSide[] } {
  const own = round.filter(({ panel }) => panel === round[0]!.panel)
  const other = round.filter(({ panel }) => panel !== round[0]!.panel)
  const n = own.length
  if (other.length === 0) {
    const sides = [{ corner: 1, singles: n - 2 }, { corner: 1, singles: n - 2 }, { corner: 1, singles: 0 }]
    return { positions: own, words: [...own, ...own.slice(0, -1).reverse()], face: [own], sides }
  }
  const words = [other[n - 1]!, ...own, ...[...own].reverse(), ...[...other].reverse(), ...other.slice(0, -1)]
  return { positions: [...own, ...other], words, face: [[other[n - 1]!, ...own], other], ...(n > 1 ? { sides: [0, 1, 2, 3].map(() => ({ corner: 2, singles: n - 2 })) } : {}) }
}

/** Those within a bead of the nearest, where a zip or hinge runs. */
function facingEdge(last: readonly LayoutPosition[], other: readonly LayoutPosition[]): LayoutPosition[] {
  const gap = (bead: LayoutPosition) => Math.min(...other.map((each) => Math.hypot(each.x - bead.x, each.y - bead.y)))
  const nearest = Math.min(...last.map(gap))
  return last.filter((bead) => gap(bead) <= nearest + 1)
}

/** Each part round by round from its corner pair, rows from a Kite's point or a Fringe earring's base back and forth
 * (a loom or peyote top's left to right), a strand from the top down, a loop from left base bead to right one; then its joins, each ringing
 * the edges it joins. */
function layoutPasses(layout: FrameLayout, lines: 'round' | 'row'): LayoutPass[] {
  const parts = [...new Set(layout.panels.map(({ part }) => part))].sort((a, b) => layout.panels.find((panel) => panel.part === a)!.order - layout.panels.find((panel) => panel.part === b)!.order)
  const strandOf = (part: number) => layout.panels.find((panel) => panel.part === part)!.strand === true
  const tops = parts.filter((part) => !strandOf(part))
  const several = tops.length > 1
  // A pair's earrings are its parts, counted from 1 whatever its strands are named.
  const partNumber = (part: number) => (layout.pair ? tops.indexOf(part) + 1 : part + 1)
  let strands = 0
  const ofPart = (part: number) => layout.positions.filter(({ panel }) => layout.panels[panel]!.part === part)
  const lastRound = (part: number) => {
    const beads = ofPart(part)
    const last = Math.max(...beads.map(({ row }) => row))
    return beads.filter(({ row }) => row === last)
  }
  const passes: LayoutPass[] = []
  for (const part of parts) {
    const beads = ofPart(part)
    // A pair's second earring counts its strands from 1 again.
    if (!strandOf(part)) strands = 0
    if (strandOf(part)) {
      strands += 1
      const { loop } = layout.panels.find((panel) => panel.part === part)!
      if (loop) {
        passes.push({ step: { kind: 'loop', number: strands, beads: [loop[0] + 1, loop[1] + 1] }, positions: beads.map(({ row, column }) => ({ row, column })) })
        continue
      }
      // By name, from the top down, so a strand turned by Rotate Frame is still strung from the top.
      passes.push({ step: { kind: 'strand', number: strands }, positions: [...beads].sort((a, b) => a.row - b.row).map(({ row, column }) => ({ row, column })) })
      continue
    }
    // In the order of the lines' names: a Fringe earring's body is named below its point. A peyote top weaves each line
    // after the first in two passes: its higher columns' beads, then the lower ones'. A brick stitch top's block of
    // Drop rows is one pass, each row read in turn.
    const passOfRow = (row: number) => (layout.rowsAPass ? blockStart(row, layout.rowsAPass) : row)
    const names = [...new Set(beads.map(({ row }) => passOfRow(row)))].sort((a, b) => a - b)
    const first = passes.length
    let rowsBefore = 0
    // Where the thread was last picked up afresh: the first row, and the first one under the widest.
    let from = first
    for (const [index, line] of names.entries()) {
      const { backAndForth } = layout
      const startsUnder = !!backAndForth && line >= backAndForth.otherEndRow && from === first
      if (startsUnder) from = passes.length
      const backward = !!backAndForth && (passes.length - from) % 2 === 1
      // Rows worked back and forth go by their own columns, so turning the Frame moves no row's first bead.
      const along = (a: LayoutPosition, b: LayoutPosition) => (backAndForth ? (a.column - b.column) * (backward ? -1 : 1) : lines === 'row' ? a.x - b.x : a.column - b.column)
      const positions = beads.filter(({ row }) => passOfRow(row) === line).sort((a, b) => a.row - b.row || along(a, b))
      const lower = new Set(layout.twoPasses?.lower)
      const halves = layout.twoPasses && index > 0 ? [false, true].map((low) => positions.filter(({ column }) => lower.has(column) === low)) : [positions]
      for (const half of halves.filter((each) => each.length > 0)) {
        const number = passes.length - first + 1
        const reading: { positions: LayoutPosition[]; sides?: RoundSide[]; words?: LayoutPosition[]; face?: LayoutPosition[][]; spine?: SpineRow } =
          lines !== 'round' ? (layout.acrossSpine ? acrossSpine(half, number) : { positions: half }) : layout.back ? frontAndBack(half) : fromCornerPair(half)
        const { positions: read, sides, words, face, spine } = reading
        // Rows are numbered one by one, a Drop's block taking several; a peyote top counts its passes.
        const rows = lines === 'row' && !layout.twoPasses ? new Set(half.map(({ row }) => row)).size : 0
        const numbered = rows ? { number: rowsBefore + 1, ...(rows > 1 ? { last: rowsBefore + rows } : {}) } : { number }
        rowsBefore += rows
        const step: OrderStep = { kind: lines, ...numbered, ...(several ? { part: partNumber(part) } : {}) }
        const named = (beads: readonly LayoutPosition[]) => beads.map(({ row, column }) => ({ row, column }))
        // An earring's top names its rows the way the work grows, away from its first block.
        const stacks = lines === 'row' && layout.rowsAPass ? inStacks(named(read), 1, index === 0) : undefined
        const sided = { ...(backAndForth ? { backward } : {}), ...(startsUnder ? { otherEndOf: first } : {}) }
        passes.push({ step, positions: named(read), ...sided, ladder: index === 0, ...(stacks ? { stacks } : {}), ...(sides ? { sides } : {}), ...(words ? { words: named(words) } : {}), ...(face ? { face: face.map(named) } : {}), ...(spine ? { spine } : {}) })
      }
    }
  }
  for (const join of layout.joins) {
    const [first, second] = join.parts
    // A part zipped on itself, or into what the face does not show, rings nothing.
    const facing = () => (second === undefined ? [] : [...facingEdge(lastRound(first!), lastRound(second)), ...facingEdge(lastRound(second), lastRound(first!))])
    const positions = join.beads ? join.beads.map((index) => layout.positions[index]!) : facing()
    passes.push({ step: { kind: 'join', step: join.step, parts: join.parts.map((part) => part + 1) }, positions: positions.map(({ row, column }) => ({ row, column })) })
  }
  return passes
}

const layoutOrders = new WeakMap<FrameLayout, RowOrder>()

/** Part after part, then the joins, so a (part, step) pointer is one number. Worked one way only, whichever way the
 * rows were set to run. */
export function layoutOrder(layout: FrameLayout, lines: 'round' | 'row'): RowOrder {
  const known = layoutOrders.get(layout)
  if (known) return known
  const passes = layoutPasses(layout, lines)
  const passOfBead = new Map<string, number>()
  passes.forEach(({ step, positions }, pass) => {
    if (step.kind !== 'join') for (const position of positions) passOfBead.set(keyOf(position), pass)
  })
  const order: RowOrder = {
    count: passes.length,
    fromLast: false,
    passAt: (position) => passOfBead.get(keyOf(position)) ?? Number.POSITIVE_INFINITY,
    positionsOf: (pass) => passes[pass]?.positions ?? [],
    lineOf: () => undefined,
    numbersOf: (pass) => {
      const step = passes[pass]?.step
      return step?.kind === 'row' && !layout.twoPasses ? { first: step.number, last: step.last ?? step.number } : undefined
    },
    marksOf: (position) => {
      const pass = passOfBead.get(keyOf(position))
      const step = pass === undefined ? undefined : passes[pass]!.step
      if (step?.kind !== 'row' || layout.twoPasses) return []
      // Its row's place among those its pass weaves, listed row by row.
      const rows = [...new Set(passes[pass!]!.positions.map(({ row }) => row))]
      const number = step.number + rows.indexOf(position.row)
      return [{ first: number, last: number, pass: pass! }]
    },
    stepOf: (pass) => passes[pass]?.step,
    sidesOf: (pass) => passes[pass]?.sides,
    spineOf: (pass) => passes[pass]?.spine,
    stacksOf: (pass) => passes[pass]?.stacks,
    isLadder: (pass) => passes[pass]?.ladder === true,
    wordsOf: (pass) => passes[pass]?.words,
    faceOf: (pass) => passes[pass]?.face,
    ...(layout.backAndForth ? { backwardOf: (pass: number) => passes[pass]?.backward === true, otherEndOf: (pass: number) => passes[pass]?.otherEndOf } : {}),
  }
  layoutOrders.set(layout, order)
  return order
}
