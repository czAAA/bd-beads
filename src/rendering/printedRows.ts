import { rotationSwapsAxes, type FrameRef } from '../domain/grid'
import { laidTurnOf } from '../domain/framePlacement'
import { frameById, type Layered } from '../domain/layerRecord'
import { frameWeave } from '../domain/layerWeave'
import { projectDimensions } from '../domain/projectExtent'
import { frameRowMarks } from '../domain/rowProgress'
import { rowLabel, type PlacedNumbers, type RowNumbers } from '../domain/rowNumbers'
import { columnOffset, describeWeave } from '../domain/weave'
import { cellSizePx } from './cellSize'

/** One number a printed ruler shows beside a row. */
export interface PrintedRowNumber extends RowNumbers {
  text: string
  /** How far along the ruler its beads lie from where their row stands, in px at zoom 1. */
  off: number
  /** Peyote's odd rows, in the outer of its two columns. */
  outer: boolean
  /** Which line of the picture it stands on, from 1: what "every 5th" counts. */
  line: number
}

/** A Frame's own rows as paper numbers them: by the order woven, as the screen does (ticket 1508). */
export interface PrintedRows {
  /** A Frame lying a quarter round: its rows run across the page, numbered above and below. */
  across: boolean
  /** Peyote, two numbers a line, in two columns. */
  two: boolean
  /** At the displayed index along the rulers, none for a row no pass weaves. */
  at(index: number): readonly PrintedRowNumber[]
  /** The longest number's text. */
  widest: string
  /** The longest a column holds: peyote's "1&2" spans both of them, so one number sizes each. */
  widestInColumn: string
}

/** None for the Canvas, nor for a Custom frame, whose parts number their own. */
export function printedRows(project: Layered, ref: FrameRef): PrintedRows | undefined {
  const frame = frameById(project, ref)
  if (!frame || frame.shape) return undefined
  const weave = frameWeave(project, ref)
  const { twoPasses, columnCycle } = describeWeave(weave)
  const rotation = laidTurnOf(project, ref)
  // Turned, the Frame's first row may lie at the far end of the page.
  const reversed = rotation === 90 || rotation === 180
  const { rows } = projectDimensions(project, ref)
  const height = cellSizePx(weave.technique, weave.cell).height
  const farthest = Math.max(...Array.from({ length: columnCycle }, (_, column) => columnOffset(weave, column, height)))
  const offsetOf = (column: number) => {
    const off = columnOffset(weave, column, height)
    return reversed ? farthest - off : off
  }
  const marks = frameRowMarks(project, ref)
  const numbered = (mark: PlacedNumbers): PrintedRowNumber => {
    // Level with its own half's beads, or between the two halves'.
    const columns = mark.column !== undefined ? [mark.column] : twoPasses ? [0, columnCycle / 2] : [0]
    return {
      first: mark.first,
      last: mark.last,
      text: rowLabel(mark),
      off: columns.reduce((sum, column) => sum + offsetOf(column), 0) / columns.length,
      outer: twoPasses && mark.first === mark.last && mark.last % 2 === 1,
      line: twoPasses ? Math.ceil(mark.last / 2) : mark.first,
    }
  }
  const all = Array.from({ length: rows }, (_, row) => marks(row).map(numbered))
  if (reversed) all.reverse()
  const widest = all.flat().reduce((long, { text }) => (text.length >= long.length ? text : long), '')
  const widestInColumn = twoPasses ? String(Math.max(...all.flat().map(({ last }) => last), 0)) : widest
  return { across: rotationSwapsAxes(rotation), two: twoPasses, at: (index) => all[index] ?? [], widest, widestInColumn }
}
