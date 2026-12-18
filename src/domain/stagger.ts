import type { GridPosition } from './grid'
import type { CopiedBlock } from './selection'
import { describeWeave, wholeCycles, type Weave } from './weave'

// A piece keeps its shape wherever it goes (spec 1374): on brick stitch and peyote every other line sits half a bead
// along, so beads that change lines are re-staggered, each line sliding a bead to keep touching as it did. Always from
// the beads as copied or lifted, never from a re-staggered result, so going back gives the start.

/** Which lines of a Weave shift (brick stitch's rows, peyote's columns) and how many shift together (the Drop). */
export interface Stagger {
  along: 'rows' | 'columns'
  drop: number
}

/** A copied block's stagger: `start` is the line of the stagger's cycle, in the layer it was taken from, that its first
 * line was on (the layer's own line, plus where the layer's stagger starts, ticket 1403). */
export interface BlockStagger extends Stagger {
  start: number
}

/** A Weave's stagger; none for one whose lines stand straight (loom). */
export function staggerOf(weave: Weave): Stagger | undefined {
  const { rowCycle, columnCycle } = describeWeave(weave)
  if (rowCycle > 1) return { along: 'rows', drop: rowCycle / 2 }
  return columnCycle > 1 ? { along: 'columns', drop: columnCycle / 2 } : undefined
}

/** Where the Weave's stagger starts: the line of its cycle the layer's own first line is (ticket 1403). */
export const staggerStartOf = (weave: Weave): number => describeWeave(weave).staggerStart

/** How many lines a stitch takes along each axis (ticket 1403): a Drop's N where that axis staggers, else 1. What a Frame's
 * start and its top or left edge go by, so no stitch is split. */
export function stitchOf(weave: Weave): { rows: number; columns: number } {
  const stagger = staggerOf(weave)
  return { rows: stagger?.along === 'rows' ? stagger.drop : 1, columns: stagger?.along === 'columns' ? stagger.drop : 1 }
}

export const mod = (value: number, by: number): number => ((value % by) + by) % by

/** Whether a line sits half a bead along (1) or not (0). */
const shiftOf = (line: number, drop: number): number => mod(Math.floor(line / drop), 2)

/** Whether going `lines` along the stagger swaps the shifted lines with the others. */
const swaps = (lines: number, drop: number): boolean => mod(lines / drop, 2) === 1

/** The move nearest one by `rows` and `columns` that a piece can make with its shape: every line, or with a Drop every
 * Drop-th one, as a shorter step splits the dropped beads. */
export function wholeShift(weave: Weave, rows: number, columns: number): { rows: number; columns: number } {
  const stagger = staggerOf(weave)
  if (!stagger) return { rows, columns }
  return stagger.along === 'rows' ? { rows: wholeCycles(rows, stagger.drop), columns } : { rows, columns: wholeCycles(columns, stagger.drop) }
}

/** The move a step of `rows` and `columns` on the keys makes: a bead, or a Drop's worth of lines along the stagger. */
export function shiftStep(weave: Weave, rows: number, columns: number): { rows: number; columns: number } {
  const stagger = staggerOf(weave)
  if (!stagger) return { rows, columns }
  return stagger.along === 'rows' ? { rows: rows * stagger.drop, columns } : { rows, columns: columns * stagger.drop }
}

/** Where each position of a piece goes, moved by a `wholeShift` of `rows` and `columns` from the Selection whose top
 * left is `from`: the line `from` is on moves straight, every other one slides to keep touching it. */
export function shiftedPiece(weave: Weave, from: GridPosition, rows: number, columns: number): (cell: GridPosition) => GridPosition {
  const straight = ({ row, column }: GridPosition) => ({ row: row + rows, column: column + columns })
  const stagger = staggerOf(weave)
  if (!stagger) return straight
  const { along, drop } = stagger
  if (!swaps(along === 'rows' ? rows : columns, drop)) return straight
  const line = along === 'rows' ? ('row' as const) : ('column' as const)
  const across = along === 'rows' ? ('column' as const) : ('row' as const)
  const first = staggerStartOf(weave)
  const kept = shiftOf(from[line] + first, drop)
  return (cell) => {
    const to = straight(cell)
    to[across] += shiftOf(cell[line] + first, drop) - kept
    return to
  }
}

// A hover asks for the same re-staggered block at every bead, so each is made once.
const swapped = new WeakMap<CopiedBlock, CopiedBlock>()

/** The block with its shifted lines swapped for the others, its anchor the same bead; a bead wider across. */
function swappedBlock(block: CopiedBlock, stagger: BlockStagger): CopiedBlock {
  const known = swapped.get(block)
  if (known) return known
  const { along, drop, start } = stagger
  const inRows = along === 'rows'
  const rows = block.rows + (inRows ? 0 : 1)
  const columns = block.columns + (inRows ? 1 : 0)
  const colors: (string | null)[][] = Array.from({ length: rows }, () => Array.from({ length: columns }, () => null))
  for (let row = 0; row < block.rows; row += 1) {
    for (let column = 0; column < block.columns; column += 1) {
      const slide = shiftOf(start + (inRows ? row : column), drop)
      colors[row + (inRows ? 0 : slide)]![column + (inRows ? slide : 0)] = block.colors[row]![column] ?? null
    }
  }
  const { anchor } = block
  const slide = shiftOf(start + (inRows ? anchor.row : anchor.column), drop)
  const made: CopiedBlock = {
    ...block,
    rows,
    columns,
    colors,
    anchor: inRows ? { row: anchor.row, column: anchor.column + slide } : { row: anchor.row + slide, column: anchor.column },
    stagger: { along, drop, start: start + drop },
  }
  swapped.set(block, made)
  return made
}

/** A block as it lands on a Weave aimed at `at` (its anchor bead's position), re-staggered for the line it lands on, and
 * where that bead goes: with a Drop, the nearest line the shape can take. As it is where the staggers do not line up. */
export function restaggered(block: CopiedBlock, weave: Weave, at: GridPosition): { block: CopiedBlock; at: GridPosition } {
  const target = staggerOf(weave)
  const from = block.stagger
  if (!target || !from || target.along !== from.along || target.drop !== from.drop) return { block, at }
  const line = from.along === 'rows' ? ('row' as const) : ('column' as const)
  const first = staggerStartOf(weave)
  const corner = at[line] - block.anchor[line]
  const lines = Math.round((corner + first - from.start) / from.drop) * from.drop
  const landing = { ...at, [line]: from.start + lines - first + block.anchor[line] }
  return { block: swaps(lines, from.drop) ? swappedBlock(block, from) : block, at: landing }
}

/** A block's stagger after a quarter turn clockwise of its `rows` lines: rows turn into columns and back, which runs the
 * lines the other way or shifts them the other way. */
export function turnedStagger({ along, drop, start }: BlockStagger, rows: number): BlockStagger {
  const turned = along === 'rows' ? drop - start - rows : start + drop
  return { along: along === 'rows' ? 'columns' : 'rows', drop, start: mod(turned, 2 * drop) }
}

/** A block's beads as they lie from a layer's first row or column, its first line unshifted (with a Drop, as near it as
 * the shape allows), in reading order: what a Motif keeps, so it needs no stagger of its own. */
export function fromFirstLine(block: CopiedBlock, weave: Weave): (GridPosition & { color: string })[] {
  const inColumns = block.stagger?.along === 'columns'
  const [line, across] = inColumns ? (['column', 'row'] as const) : (['row', 'column'] as const)
  const first = block.stagger ? mod(block.stagger.start, block.stagger.drop) : 0
  const laid = block.stagger ? restaggered(block, weave, { ...block.anchor, [line]: first + block.anchor[line] }).block : block
  const cells = laid.colors.flatMap((each, row) => each.flatMap((color, column) => (color ? [{ row, column, color }] : [])))
  const least = cells.reduce((low, cell) => Math.min(low, cell[across]), Infinity)
  return cells.map((cell) => ({ ...cell, [line]: cell[line] + first, [across]: cell[across] - least }))
}
