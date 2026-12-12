import { colorAt, withColors, type BeadChange, type BeadMap } from './canvas'
import { isFrameLayer, type GridPosition } from './grid'
import { layerSheet, onLayer } from './layers'
import { canvasOf } from './layerRecord'
import type { Project } from './project'
import { isInFinishedRow } from './rowProgress'
import { cellKey, movedSelection, selectableOn, selectionCells, selectionLayer, type Selection } from './selection'
import { shiftedPiece, shiftStep, wholeShift } from './stagger'

// Moving a Piece (ticket 1013): its move grip carries its beads, their shape kept (spec 1374). No move puts a bead off
// what its layer shows (the Frame's edge, its keep-out margin) or into a row marked done, nor onto another bead unless
// asked to cover it (a drag, ticket 1162), its beads then taking those places as a Paste's do.

/** The Project with a Selection's beads moved, and the Selection where they went. */
export interface MovedSelection {
  project: Project
  selection: Selection
}

const weaveOf = (project: Project, selection: Selection) => layerSheet(project, selectionLayer(selection)).weave

/** The move nearest one by `rows` and `columns` that keeps the Selection's beads touching as they do (spec 1374). */
export function wholeMove(project: Project, selection: Selection, rows: number, columns: number): { rows: number; columns: number } {
  return wholeShift(weaveOf(project, selection), rows, columns)
}

/** The move a step of `rows` and `columns` on the keys makes (see `wholeMove`). */
export function stepMove(project: Project, selection: Selection, rows: number, columns: number): { rows: number; columns: number } {
  return shiftStep(weaveOf(project, selection), rows, columns)
}

/** Where a `wholeMove` takes each position of a Selection: the drift of a half bead re-staggers its lines. */
function positionsMoved(project: Project, selection: Selection, rows: number, columns: number): (cell: GridPosition) => GridPosition {
  return shiftedPiece(weaveOf(project, selection), { row: selection.top, column: selection.left }, rows, columns)
}

/** The Selection a move leaves behind: the rectangle moved, or for a Piece's shape, that shape moved and the box round
 * it, which a slid line may make a bead wider or narrower. */
export function selectionAfterMove(project: Project, selection: Selection, rows: number, columns: number): Selection {
  if (!selection.cells) return movedSelection(selection, rows, columns)
  const cells = selection.cells.map(positionsMoved(project, selection, rows, columns))
  let [top, left, bottom, right] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const { row, column } of cells) {
    ;[top, left, bottom, right] = [Math.min(top, row), Math.min(left, column), Math.max(bottom, row), Math.max(right, column)]
  }
  return { ...selection, top, left, rows: bottom - top + 1, columns: right - left + 1, cells }
}

/** A Selection's beads and where they may lie: what a move, whole or in a carry's every step, is worked out from, so
 * each step re-staggers from the beads as they were lifted. */
function liftedFrom(project: Project, selection: Selection) {
  const layer = selectionLayer(selection)
  const sheet = layerSheet(project, layer)
  if (!sheet.geometry.inRows) return undefined
  const selectable = selectableOn(project, sheet)
  const finished = (cell: GridPosition) => isFrameLayer(layer) && isInFinishedRow(project, { ...cell, layer }, layer)
  const lifted: BeadChange[] = []
  for (const { row, column } of selectionCells(sheet, selection, selectable)) {
    const color = colorAt(sheet.beads, row, column)
    if (color) lifted.push({ row, column, color })
  }
  if (lifted.length === 0) return undefined
  const own = new Set(lifted.map(({ row, column }) => cellKey(row, column)))
  /** Whether the beads can lie `rows` and `columns` away, over any bead in the way or, without `cover`, not. A step
   * the shape can't take (`wholeMove`) is none. */
  const lands = (byRows: number, byColumns: number, cover: boolean) => {
    const whole = wholeShift(sheet.weave, byRows, byColumns)
    if (whole.rows !== byRows || whole.columns !== byColumns) return false
    const taken = (at: GridPosition) => !cover && !own.has(cellKey(at.row, at.column)) && colorAt(sheet.beads, at.row, at.column) !== null
    const to = positionsMoved(project, selection, byRows, byColumns)
    return !lifted.some(finished) && !lifted.some((bead) => {
      const at = to(bead)
      return !selectable(at.row, at.column) || finished(at) || taken(at)
    })
  }
  return { layer, lifted, own, lands }
}

/** A Selection's beads moved by whole beads on its layer, the Selection going with them; with `cover`, over any bead
 * in the way. None when the move can't be made whole (see above), or there is nothing to move. */
export function moveLayerSelection(project: Project, selection: Selection, rows: number, columns: number, { cover = false }: { cover?: boolean } = {}): MovedSelection | undefined {
  const held = liftedFrom(project, selection)
  if (!held || (rows === 0 && columns === 0) || !held.lands(rows, columns, cover)) return undefined
  const { layer, lifted } = held
  const to = positionsMoved(project, selection, rows, columns)
  const landed = lifted.map(({ row, column, color }) => ({ ...to({ row, column }), color }))
  const moved = onLayer(project, layer, ({ beads }) => withColors(beads, [...lifted.map(({ row, column }) => ({ row, column, color: null })), ...landed]))
  return { project: moved, selection: selectionAfterMove(project, selection, rows, columns) }
}

/** A Canvas Piece held for a carry (ticket 1151): the Project with its beads lifted out, the Project of those beads alone,
 * both made once, and whether a move over any bead in the way can be made, worked out without building the moved Project. */
export interface PieceCarry {
  lifted: Project
  piece: Project
  lands: (rows: number, columns: number) => boolean
}

/** The Canvas Piece a Selection holds, as a carry sees it; none on the Frame, or with no bead to carry. */
export function pieceCarry(project: Project, selection: Selection): PieceCarry | undefined {
  const held = liftedFrom(project, selection)
  if (!held || held.layer !== 'canvas') return undefined
  const { lifted, own } = held
  const gone = lifted.map(({ row, column }) => ({ row, column, color: null }))
  const only = (beads: BeadMap): BeadMap => {
    const rows: BeadMap = {}
    for (const row in beads) for (const column in beads[row]!) if (own.has(cellKey(Number(row), Number(column)))) (rows[row] ??= {})[column] = beads[row]![column]!
    return rows
  }
  const canvas = canvasOf(project)
  return {
    lifted: onLayer(project, 'canvas', ({ beads }) => withColors(beads, gone)),
    piece: onLayer({ ...project, layers: [project.layers[0]] }, 'canvas', () => only(canvas.beads)),
    lands: (rows, columns) => held.lands(rows, columns, true),
  }
}
