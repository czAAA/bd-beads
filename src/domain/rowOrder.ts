import { blockStart, keyOf, type FrameLayout, type LayoutJoin, type LayoutPosition } from './frameLayout'
import type { GridPosition } from './grid'
import { describeWeave, type Weave } from './weave'

/** A Row order (spec 0590, ADR 0077): how Row progress steps through a Frame's beads, pass by pass from pass 0, the one
 * way it is woven. Row progress asks it and never the Technique. A Custom frame chains one per panel, each one's passes counted
 * on from the passes before it, so a (panel, step) pointer is still one number. */
export interface RowOrder {
  /** How many passes the Frame takes; a pointer at `count` means every pass is done (ticket 411). */
  count: number
  /** The pass that weaves the bead at a position counted from the Frame's first row and column. */
  passAt(position: GridPosition): number
  /** The positions a pass weaves, from the Frame's first row and column, in order along each line; none past the
   * last pass. What the current-row marker rings and the Word chart reads. */
  positionsOf(pass: number): GridPosition[]
  /** The Frame row a pass works on, as the rulers mark it; none where a pass is
   * not on one line. */
  lineOf(pass: number): number | undefined
  /** What a pass of a Custom frame is, for the Word chart: a round or row (of a part, where there are several), or a
   * join; none for a Frame without a shape, whose passes are its lines. */
  stepOf?(pass: number): OrderStep | undefined
  /** A round's sides in the order `positionsOf` lists its beads (ticket 0873), or `wordsOf` where it has them, for the
   * Word chart; none for a ring, a row, a strand, a join or a Frame without a shape. */
  sidesOf?(pass: number): readonly RoundSide[] | undefined
  /** A row worked across a spine (ticket 0874): the end it starts from and where its spine pair is, for the Word chart;
   * none for any other pass. */
  spineOf?(pass: number): SpineRow | undefined
  /** The positions the Word chart reads for a pass where the face shows only part of it (ticket 0875): a Star's round
   * round its front and its mirrored back, a face bead read once on each side; none where it reads `positionsOf`. */
  wordsOf?(pass: number): GridPosition[] | undefined
}

/** One side of a round as it is beaded (ticket 0873): the beads picked up together at its corner (a corner pair's two,
 * one either side of a Seam), then its single beads. */
export interface RoundSide {
  corner: number
  singles: number
}

/** A Kite row as it is beaded (ticket 0874): the wing's end it starts from, as the shape stands upright, and where among
 * the beads `positionsOf` lists its spine pair comes, the two beads picked up together. */
export interface SpineRow {
  from: 'left' | 'right'
  pair: number
}

/** A pass of a Custom frame's Row order (ticket 0594), numbered from 1 as a pattern counts: a round from the centre or a
 * row from the point, of one part of several, a Fringe earring's strand from the first (ticket 0597), a Looped fringe's
 * loop from the outermost with the two base beads it joins (ticket 1436), or a join between parts. */
export type OrderStep =
  | { kind: 'round' | 'row'; number: number; part?: number }
  | { kind: 'strand'; number: number }
  | { kind: 'loop'; number: number; beads: readonly [number, number] }
  | { kind: 'join'; step: LayoutJoin['step']; parts: readonly number[] }

/** A line's index counted from the Frame's far end when it is woven from there, so every pass rule keeps working on
 * lines counted in weaving order (ticket 0589). */
function mirrorLine(line: number, lines: number, reversed: boolean): number {
  return reversed ? lines - 1 - line : line
}

/** A stagger's cycle holds a shifted and an unshifted block of Drop lines. */
const DROP_BLOCKS_A_CYCLE = 2

/** The rows Row order (ticket 347): a Frame without a shape woven row by row in its Technique's passes, from the end the
 * Technique is woven from (ticket 1292): loom and brick stitch one pass a row, peyote two after the first. */
export function rowsOrder(weave: Weave & { rows: number; columns: number }): RowOrder {
  const { rows: lines, columns: length } = weave
  const description = describeWeave(weave)
  const passes = description.passes
  const reversed = description.weavesFrom === 'lastRow'
  // A Drop of N on rows that stagger (brick stitch): the N rows of a block are woven in one pass, the blocks kept
  // whole from the stagger's own top, so woven from the far end the first pass may hold fewer rows.
  const staggeredRows = description.shifted && description.staggers === 'rows' && !description.twoPasses
  const block = staggeredRows ? description.rowCycle / DROP_BLOCKS_A_CYCLE : 1
  if (block > 1) {
    const start = description.staggerStart
    const edge = Math.floor((mirrorLine(0, lines, reversed) + start) / block)
    const passOf = (row: number) => Math.abs(Math.floor((row + start) / block) - edge)
    const woven = Array.from({ length: lines }, (_, line) => mirrorLine(line, lines, reversed))
    const rowsOf = (pass: number) => woven.filter((row) => passOf(row) === pass)
    return {
      count: lines && passOf(mirrorLine(lines - 1, lines, reversed)) + 1,
      passAt: ({ row }) => passOf(row),
      positionsOf: (pass) => rowsOf(pass).flatMap((row) => Array.from({ length }, (_, column) => ({ row, column }))),
      lineOf: (pass) => rowsOf(pass)[0] ?? 0,
    }
  }
  const count = passes.count(lines)
  const passAt = ({ row, column }: GridPosition) => passes.of(mirrorLine(row, lines, reversed), column, reversed)
  const lineOf = (pass: number) => mirrorLine(passes.lineOf(pass), lines, reversed)
  return {
    count,
    passAt,
    positionsOf: (pass) => {
      if (pass < 0 || pass >= count) {
        return []
      }
      const row = lineOf(pass)
      return Array.from({ length }, (_, column) => ({ row, column })).filter((position) => passAt(position) === pass)
    },
    lineOf,
  }
}

/** One pass of a Custom frame: what it is and the positions it weaves. */
interface LayoutPass {
  step: OrderStep
  positions: GridPosition[]
  sides?: RoundSide[]
  spine?: SpineRow
  words?: GridPosition[]
}

/** A round as it is beaded (ticket 0873): the step-up leads into the corner pair across the Seam into its first panel,
 * so its last panel's last bead comes first; then side by side, a pair wherever the next bead is on another panel, its
 * singles up to the next pair. A ring, a bead a panel, has no pairs. */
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

/** A Kite row as it is beaded (ticket 0874): an odd row from the left wing's end in to the spine pair, the beads named 0
 * and 1, and out along the right wing; an even row back. */
function acrossSpine(row: readonly LayoutPosition[], number: number): { positions: LayoutPosition[]; spine: SpineRow } {
  const wing = (side: number) => row.filter(({ column }) => column % 2 === side).sort((a, b) => a.column - b.column)
  const fromLeft = number % 2 === 1
  const leftToRight = [...wing(0).reverse(), ...wing(1)]
  return { positions: fromLeft ? leftToRight : leftToRight.reverse(), spine: { from: fromLeft ? 'left' : 'right', pair: wing(fromLeft ? 0 : 1).length - 1 } }
}

/** A Star square's round as beaded (ticket 0875), front and mirrored back: from the centre front's corner pair out arm
 * j's half, in on the back, out arm j + 1's half on the back, in on the front; its partial last round the ridge out and
 * back in, the tip once, single-bead corners. Round 1 is a ring of four. */
function frontAndBack(round: readonly LayoutPosition[]): { positions: LayoutPosition[]; words: LayoutPosition[]; sides?: RoundSide[] } {
  const own = round.filter(({ panel }) => panel === round[0]!.panel)
  const other = round.filter(({ panel }) => panel !== round[0]!.panel)
  const n = own.length
  if (other.length === 0) {
    const sides = [{ corner: 1, singles: n - 2 }, { corner: 1, singles: n - 2 }, { corner: 1, singles: 0 }]
    return { positions: own, words: [...own, ...own.slice(0, -1).reverse()], sides }
  }
  const words = [other[n - 1]!, ...own, ...[...own].reverse(), ...[...other].reverse(), ...other.slice(0, -1)]
  return { positions: [...own, ...other], words, ...(n > 1 ? { sides: [0, 1, 2, 3].map(() => ({ corner: 2, singles: n - 2 })) } : {}) }
}

/** The beads of a part's last round that face another part: those within a bead of the nearest, where a zip or hinge
 * runs. */
function facingEdge(last: readonly LayoutPosition[], other: readonly LayoutPosition[]): LayoutPosition[] {
  const gap = (bead: LayoutPosition) => Math.min(...other.map((each) => Math.hypot(each.x - bead.x, each.y - bead.y)))
  const nearest = Math.min(...last.map(gap))
  return last.filter((bead) => gap(bead) <= nearest + 1)
}

/** The passes of a Custom frame (spec 0590, ADR 0077): each part round by round from its corner pair (ticket 0873), rows
 * from a Kite's point back and forth (ticket 0874) or a Fringe earring's base left to right, Drop rows a pass (1438), a
 * strand from the top down, a loop from left base bead to right one; then its joins, each ringing the edges it joins. */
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
    // Its lines in the order of their names: a Fringe earring's body is named below its point (ticket 0814). A peyote
    // top weaves each line after the first in two passes, as a peyote Frame does: its higher columns' beads, then the
    // lower ones'. A brick stitch top's block of Drop rows is one pass, each row read in turn (ticket 1438).
    const passOfRow = (row: number) => (layout.rowsAPass ? blockStart(row, layout.rowsAPass) : row)
    const names = [...new Set(beads.map(({ row }) => passOfRow(row)))].sort((a, b) => a - b)
    const first = passes.length
    for (const [index, line] of names.entries()) {
      const positions = beads.filter(({ row }) => passOfRow(row) === line).sort((a, b) => a.row - b.row || (lines === 'row' ? a.x - b.x : a.column - b.column))
      const lower = new Set(layout.twoPasses?.lower)
      const halves = layout.twoPasses && index > 0 ? [false, true].map((low) => positions.filter(({ column }) => lower.has(column) === low)) : [positions]
      for (const half of halves.filter((each) => each.length > 0)) {
        const number = passes.length - first + 1
        const reading: { positions: LayoutPosition[]; sides?: RoundSide[]; words?: LayoutPosition[]; spine?: SpineRow } =
          lines !== 'round' ? (layout.acrossSpine ? acrossSpine(half, number) : { positions: half }) : layout.back ? frontAndBack(half) : fromCornerPair(half)
        const { positions: read, sides, words, spine } = reading
        const step: OrderStep = { kind: lines, number, ...(several ? { part: partNumber(part) } : {}) }
        const named = (beads: readonly LayoutPosition[]) => beads.map(({ row, column }) => ({ row, column }))
        passes.push({ step, positions: named(read), ...(sides ? { sides } : {}), ...(words ? { words: named(words) } : {}), ...(spine ? { spine } : {}) })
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

/** A Custom frame's Row order (ticket 0594): its passes chained part after part, then its joins, so a (part, step)
 * pointer is one number. Worked one way only, whichever way the rows were set to run. */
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
    passAt: (position) => passOfBead.get(keyOf(position)) ?? Number.POSITIVE_INFINITY,
    positionsOf: (pass) => passes[pass]?.positions ?? [],
    lineOf: () => undefined,
    stepOf: (pass) => passes[pass]?.step,
    sidesOf: (pass) => passes[pass]?.sides,
    spineOf: (pass) => passes[pass]?.spine,
    wordsOf: (pass) => passes[pass]?.words,
  }
  layoutOrders.set(layout, order)
  return order
}
