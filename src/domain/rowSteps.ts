import type { Rect } from './canvas'
import type { WeaveGeometry } from './weaveGeometry'

/** The first and last of a run of rows, as the Frame numbers them. */
interface RowSpan {
  top: number
  bottom: number
}

/** A Technique's two answers about a drawing: which of its rows is woven first, and which is next. */
export interface RowSteps {
  /** `fromLast` where the weaving goes on toward the Frame's first row. */
  first(drawing: Rect, weave: Pick<WeaveGeometry, 'twoPasses' | 'passes'>): { row: number; fromLast: boolean }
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

/** On to the far end, then back to the rows behind the first, which were painted after it was chosen. */
export const onward: RowSteps['next'] = ({ top, bottom }, drawing, fromLast) => {
  if (fromLast) return top > drawing.top ? top - 1 : bottom + 1
  return bottom < drawing.bottom ? bottom + 1 : top - 1
}
