import type { FrameSheet, Rect } from './canvas'
import type { FrameEdge } from './frame'
import { frameShapeOf, shapeSide, turnedGrid } from './frameShape'
import type { GridDimensions, GridPosition, FrameRef } from './grid'
import { turnedGridSize } from './layerGeometry'
import { frameWeave } from './layerWeave'
import { stitchOf } from './stagger'
import type { Weave } from './weave'
import { type Layered, frameById } from './layerRecord'

// Rotate Frame turns the Frame on the Canvas like a sheet of A4 on an A1: its beads keep their own rows and columns,
// and the rectangle it covers turns (ADR 0079).

type Oriented = Pick<FrameSheet, 'rows' | 'columns' | 'shape' | 'quarterTurns'> & Weave

/** A Custom frame's turned layout already sets its rectangle; any other Frame's Width and Height swap as seen. */
export function laidSize(frame: Oriented): GridDimensions {
  return frameShapeOf(frame) ? { rows: frame.rows, columns: frame.columns } : turnedGridSize(frame)
}

/** From its own first row and column. What its margin, line and handles go by; not a Frame, whose own rows and
 * columns its geometry is built from. */
export function laidRect(frame: Pick<Rect, 'rows' | 'columns'> & Oriented): Rect {
  return { row: 0, column: 0, ...(!frame.quarterTurns || frameShapeOf(frame) ? { rows: frame.rows, columns: frame.columns } : laidSize(frame)) }
}

/** None without a Frame. */
export function laidFrame(project: Layered, ref: FrameRef): Rect | undefined {
  const frame = frameById(project, ref)
  return frame && laidRect({ ...frame, ...frameWeave(project, ref) })
}

function liesAcross(frame: Pick<FrameSheet, 'shape' | 'quarterTurns'>): boolean {
  return (frame.quarterTurns ?? 0) % 2 === 1 && !frameShapeOf(frame)
}

/** Swapped on a Frame whose rows run down the screen; the same on the Canvas (no `frame`) and everywhere else. */
export function seenMm(frame: Pick<FrameSheet, 'shape' | 'quarterTurns'> | undefined, { widthMm, heightMm }: { widthMm: number; heightMm: number }): { widthMm: number; heightMm: number } {
  return frame && liesAcross(frame) ? { widthMm: heightMm, heightMm: widthMm } : { widthMm, heightMm }
}

/** Swapped while it lies a quarter or three quarters round; a Custom frame's rectangle already lies as it is turned. */
export function seenSize(frame: Pick<FrameSheet, 'rows' | 'columns' | 'shape' | 'quarterTurns'>): GridDimensions {
  return liesAcross(frame) ? { columns: frame.rows, rows: frame.columns } : { columns: frame.columns, rows: frame.rows }
}

/** The one lying under `seen`: turned a quarter clockwise, its top on the right. A Custom frame's rectangle already
 * lies as seen. */
export function ownEdge(frame: Pick<FrameSheet, 'shape' | 'quarterTurns'>, seen: FrameEdge): FrameEdge {
  return turnedGrid(frame) ? shapeSide(seen, frame.quarterTurns) : seen
}

/** What an arrow key asks of a Selection on a turned Frame; elsewhere the step as it is. */
export function ownStep(frame: Pick<FrameSheet, 'shape' | 'quarterTurns'> | undefined, rows: number, columns: number): [rows: number, columns: number] {
  let step: [number, number] = [rows, columns]
  if (!frame || !turnedGrid(frame)) return step
  // A quarter turn back at a time: what is seen going down goes along its own row.
  for (let turn = 0; turn < frame.quarterTurns!; turn += 1) step = [0 - step[1], step[0]]
  return step
}

/** `seenSize` undone. */
export function ownSize(frame: Pick<FrameSheet, 'shape' | 'quarterTurns'>, seen: GridDimensions): GridDimensions {
  return seenSize({ ...frame, ...seen })
}

/** `cell` is of the rectangle the Frame lies in. Each own edge under a dragged one moves by its own steps (whole
 * cycles for its top and left) to the count whose turned extent comes nearest the pointer. */
export function turnedWithEdges(frame: Pick<Rect, 'rows' | 'columns'> & Oriented, edges: readonly FrameEdge[], cell: GridPosition): Rect {
  const laid = laidRect(frame)
  const at = cell
  const asked: Record<FrameEdge, number> = { top: laid.rows - at.row, bottom: at.row + 1, left: laid.columns - at.column, right: at.column + 1 }
  const own: Rect = { row: 0, column: 0, rows: frame.rows, columns: frame.columns }
  return edges.reduce((rect, seen) => withOwnSide(frame, rect, seen, asked[seen]), own)
}

/** Between two counts as near the larger, so an edge goes out as soon as an upright one would and comes in a whole
 * step later; between counts that lie as large, the one nearest where it was. */
function withOwnSide(frame: Oriented, rect: Rect, seen: FrameEdge, wanted: number): Rect {
  const own = ownEdge(frame, seen)
  const across = own === 'top' || own === 'bottom' ? 'rows' : 'columns'
  const along = seen === 'top' || seen === 'bottom' ? 'rows' : 'columns'
  const step = own === 'top' ? stitchOf(frame).rows : own === 'left' ? stitchOf(frame).columns : 1
  const count = rect[across]
  const reach = (n: number) => laidSize({ ...frame, rows: rect.rows, columns: rect.columns, [across]: n })[along]
  let best = { n: count, off: Infinity, reach: 0 }
  // Turned, a count lies at most a few times longer or shorter than it is (a Bead's cell is never 4 times as tall as wide).
  const most = Math.max(count, wanted) * 4 + 8
  for (let n = ((count - 1) % step) + 1; n <= most; n += step) {
    const each = { n, reach: reach(n), off: Math.abs(reach(n) - wanted) }
    const nearer = each.off < best.off || (each.off === best.off && (each.reach > best.reach || (each.reach === best.reach && Math.abs(n - count) < Math.abs(best.n - count))))
    if (nearer) best = each
  }
  const grown = best.n - count
  return {
    row: own === 'top' ? rect.row - grown : rect.row,
    column: own === 'left' ? rect.column - grown : rect.column,
    rows: across === 'rows' ? best.n : rect.rows,
    columns: across === 'columns' ? best.n : rect.columns,
  }
}
