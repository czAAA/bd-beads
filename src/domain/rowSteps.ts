import type { Rect } from './canvas'
import type { WeaveGeometry } from './weaveGeometry'

/** The first and last of a run of rows, as the Frame numbers them. */
interface RowSpan {
  top: number
  bottom: number
}

type FirstRowWeave = Pick<WeaveGeometry, 'twoPasses' | 'passes' | 'shifted' | 'staggers' | 'rowCycle'> & { staggerStart: number }

/** Visits the position of every bead. */
type EachBead = (visit: (row: number, column: number) => void) => void

/** A Technique's two answers about a drawing: which of its rows is woven first, and which is next. */
export interface RowSteps {
  /** `fromLast` where the weaving goes on toward the Frame's first row. Without `eachBead`, every row is as wide. */
  first(drawing: Rect, weave: FirstRowWeave, eachBead?: EachBead): { row: number; fromLast: boolean }
  /** The row after those `woven`, of a drawing that holds more. */
  next(woven: RowSpan, drawing: RowSpan, fromLast: boolean): number
}

export const fromTop: RowSteps['first'] = ({ row }) => ({ row, fromLast: false })

/** From the bottom, but from the top where both edges of the first string stick out toward the work (half of peyote's
 * odd counts): row 3 would have no edge to start at, and from the other end has two. */
export const fromBottom: RowSteps['first'] = ({ row, rows, column, columns }, { twoPasses, passes }) => {
  const inRowThree = (along: number) => passes.of(1, along, true) === 1
  const upward = !twoPasses || inRowThree(column) || inRowThree(column + columns - 1)
  return upward ? { row: row + rows - 1, fromLast: true } : { row, fromLast: false }
}

/** A shifted and an unshifted block of Drop rows. */
const DROP_BLOCKS_A_CYCLE = 2

/** The rows woven in one pass: the N of a Drop's block where rows stagger (brick stitch), else 1. The blocks are
 * counted from the stagger's own top. */
export function blockRows({ shifted, staggers, twoPasses, rowCycle }: Omit<FirstRowWeave, 'passes' | 'staggerStart'>): number {
  return shifted && staggers === 'rows' && !twoPasses ? rowCycle / DROP_BLOCKS_A_CYCLE : 1
}

/** From the widest block of rows (the lowest of several), first bead to last, gaps included, so the work only narrows:
 * toward the first row, or away from it where that block is the drawing's first and there is nothing above. */
export const fromWidest: RowSteps['first'] = ({ row: top, rows }, weave, eachBead) => {
  const bottom = top + rows - 1
  const block = blockRows(weave)
  const blockOf = (row: number) => Math.floor((row + weave.staggerStart) / block)
  const ends = new Map<number, { left: number; right: number }>()
  eachBead?.((row, column) => {
    const known = ends.get(blockOf(row))
    ends.set(blockOf(row), { left: Math.min(column, known?.left ?? column), right: Math.max(column, known?.right ?? column) })
  })
  const reach = (at: number) => {
    const known = ends.get(at)
    return known ? known.right - known.left + 1 : 0
  }
  let widest = blockOf(bottom)
  for (let at = widest - 1; at >= blockOf(top); at -= 1) if (reach(at) > reach(widest)) widest = at
  const start = widest * block - weave.staggerStart
  return widest === blockOf(top) && widest !== blockOf(bottom) ? { row: top, fromLast: false } : { row: Math.min(bottom, start + block - 1), fromLast: true }
}

/** On to the far end, then back to the rows behind the first, which were painted after it was chosen. */
export const onward: RowSteps['next'] = ({ top, bottom }, drawing, fromLast) => {
  if (fromLast) return top > drawing.top ? top - 1 : bottom + 1
  return bottom < drawing.bottom ? bottom + 1 : top - 1
}
