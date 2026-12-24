import type { Rect } from './canvas'
import type { GridDimensions, GridPosition } from './grid'
import type { BeadCell } from './weave'

// A Technique's entry names its geometry kind with values, and one module per kind answers every layout question from
// them (ADR 0078). A new kind is a module and a case in weave.ts's switch.

interface LinesGeometry {
  /** In beads. */
  shift: number
  cellAspect: number
  /** Share of the bead's width. */
  roundness: number
  /** `twoAfterFirst` is peyote's: the beads nearer the lines woven, then the rest. */
  passes: 'one' | 'twoAfterFirst'
  /** Lines straight beside each other before the next block shifts: 1, every other. */
  block: number
}

/** Loom and brick stitch. */
export interface RowsGeometry extends LinesGeometry {
  kind: 'rows'
  /** Every other row (or block of rows) sits `shift` of a bead across. */
  shifted: boolean
}

/** Peyote: every other column (or block of columns) sits `shift` of a bead down. */
export interface ColumnsGeometry extends LinesGeometry {
  kind: 'columns'
}

/** Values and enums only, never expressions. */
export type GeometryRef = RowsGeometry | ColumnsGeometry

/** A bead touches those beside it in the line. */
export type SpanAxis = 'row' | 'column'

/** In grid space. */
export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** In whatever unit the cell size was given in. */
export interface CellCenter {
  x: number
  y: number
}

export interface VisiblePositions {
  firstRow: number
  lastRow: number
  columnsOf(row: number): { first: number; last: number }
}

/** What a Technique's setting may set in place of its entry's own. */
export type GeometryNumber<G extends GeometryRef = GeometryRef> = G extends unknown ? { [K in keyof G]-?: G[K] extends number ? K : never }[keyof G] : never

/** Built once per Weave. */
export interface WeaveGeometry {
  /** Every other line (or block of lines) sits `shift` of a bead along. */
  shifted: boolean
  shift: number
  /** Rows sit sideways, columns sit down. */
  staggers: 'rows' | 'columns'
  /** In px: the Bead's own cell's. */
  cellAspect: number
  /** In the Technique's own cell. */
  roundness: number
  /** After how many rows the stagger repeats, 1 where rows stand straight; Frame starts, edges and moves go by
   * multiples. */
  rowCycle: number
  /** 1 where columns stand straight. */
  columnCycle: number
  /** In the unit of the cell size passed (px, or mm of a Bead). */
  box(position: GridPosition, cellWidth: number, cellHeight: number): Box
  /** From an unshifted row: 0 unless rows shift. */
  rowOffset(row: number, cellWidth: number): number
  /** From an unshifted column: 0 unless columns shift. */
  columnOffset(column: number, cellHeight: number): number
  /** Rows and columns are counted in positions. */
  blockExtent(columns: number, rows: number, cellWidth: number, cellHeight: number): { width: number; height: number }
  /** From the grid's top-left, with the room a shifted line takes on the right (a row) or below (a column),
   * whichever lines it holds. What a Frame's line goes round. */
  blockBox(block: Rect, cellWidth: number, cellHeight: number): Box
  /** Between a block's positions and the ones round it: half a bead round its first and last lines' middles across
   * the stagger, and a quarter bead along it, between a shifted line's cells and an unshifted one's. Where Position
   * marks stop round a Frame's margin. */
  boundary(block: Rect, cellWidth: number, cellHeight: number): Box
  /** Undefined between beads; `within` is a block from row 0, column 0. */
  positionAt(x: number, y: number, cellWidth: number, cellHeight: number, within?: GridDimensions): GridPosition | undefined
  /** Gaps included. */
  nearestPosition(x: number, y: number, cellWidth: number, cellHeight: number): GridPosition
  /** Those whose beads can touch the area. */
  visible(area: { left: number; right: number; top: number; bottom: number }, cellWidth: number, cellHeight: number): VisiblePositions
  /** Its size and the bead boxes it holds, from its top-left: a bead across and a cycle of rows down, or a cycle of
   * columns across and a bead down, at least two. */
  tile(cellWidth: number, cellHeight: number): { size: { width: number; height: number }; beads: Box[] }
  /** Of a Frame's top-left bead's corner from the grid's top-left, in the unit of the cell size passed. */
  origin(position: GridPosition, cellWidth: number, cellHeight: number): CellCenter
  /** From the grid's top-left, in the unit of the cell size passed. */
  center(position: GridPosition, cellWidth: number, cellHeight: number): CellCenter
  /** Only those inside `bounds` when given. */
  neighbors(bounds: Rect | undefined, position: GridPosition): GridPosition[]
  /** The lines a Fill floods a span at a time: rows where rows are staggered, columns where columns are. */
  spans: {
    along: SpanAxis
    /** Which positions of `toLine`, a line beside `line`, a bead of `line` touches, as offsets from its own position
     * along the line (the cross-line part of `neighbors`). */
    reach(line: number, toLine: number): readonly [number, number]
  }
  /** After the first line (peyote: the half nearer the lines woven first). */
  twoPasses: boolean
  /** Lines are counted from the Frame's first in weaving order. */
  passes: {
    count(lines: number): number
    /** Zero-based; `along` is the bead's position along its line. `reversed` where the lines are counted from the
     * Frame's far end, which turns a two-pass line's halves round. */
    of(line: number, along: number, reversed?: boolean): number
    /** What the rulers number and what the current-line marker sits on. */
    lineOf(pass: number): number
  }
  /** A quarter turn clockwise, both positions counted from the top-left of a block of `block` positions. */
  turned(position: GridPosition, block: GridDimensions): GridPosition
}

export type GeometryStrategy<G extends GeometryRef> = (geometry: G, cell: BeadCell | undefined, start: number) => WeaveGeometry

/** Beads don't overlap, and the stagger shows whole in a block's first cycle of lines, so those and the last line reach
 * as far as any bead. A block whose lines all lie alike takes no half bead for the shift, unlike `blockBox`. */
export function beadsBox(geometry: Pick<WeaveGeometry, 'box' | 'rowCycle' | 'columnCycle'>, { row, column, rows, columns }: Rect, cellWidth: number, cellHeight: number): Box {
  const reaching = (first: number, count: number, cycle: number) => [...Array.from({ length: Math.min(count, cycle) }, (_, line) => first + line), first + count - 1]
  const corners = reaching(row, rows, geometry.rowCycle).flatMap((r) => reaching(column, columns, geometry.columnCycle).map((c) => geometry.box({ row: r, column: c }, cellWidth, cellHeight)))
  const x = Math.min(...corners.map((box) => box.x))
  const y = Math.min(...corners.map((box) => box.y))
  return { x, y, width: Math.max(...corners.map((box) => box.x + box.width)) - x, height: Math.max(...corners.map((box) => box.y + box.height)) - y }
}

/** Whether the bead at `along` a line sits further on than its neighbours, as the Frame's own lines are counted:
 * peyote's shifted columns, half a bead lower. None where the line's beads lie level, which weaves even beads first. */
type FurtherAlong = (along: number) => boolean | undefined

/** Lines are counted from the Frame's first in weaving order. `twoPasses` is peyote's: the beads nearer the lines
 * already woven first. `further` says which beads of a line those are not. */
export function linePasses(twoPasses: boolean, further: FurtherAlong = () => undefined): WeaveGeometry['passes'] {
  // Woven from the far end, the beads further on in the Frame's own lines are the nearer ones, so they come first.
  const second = (along: number, reversed: boolean | undefined): boolean => {
    const ahead = further(along)
    return ahead === undefined ? along % 2 === 1 : ahead !== !!reversed
  }
  return {
    count: (lines) => (!twoPasses || lines <= 0 ? Math.max(0, lines) : 1 + (lines - 1) * 2),
    of: (line, along, reversed) => (!twoPasses || line === 0 ? line : (line - 1) * 2 + 1 + (second(along, reversed) ? 1 : 0)),
    lineOf: (pass) => (twoPasses && pass > 0 ? Math.ceil(pass / 2) : pass),
  }
}

/** Anywhere when there is none. */
export function insideBounds(bounds: Rect | undefined, position: GridPosition): boolean {
  return !bounds || (position.row >= bounds.row && position.row < bounds.row + bounds.rows && position.column >= bounds.column && position.column < bounds.column + bounds.columns)
}

/** From the cell's top-left. A corner can't be rounder than half the shorter side (a pill). */
export function inRoundedCorner(x: number, y: number, wanted: number, width: number, height: number): boolean {
  const radius = Math.min(wanted, width / 2, height / 2)
  if (radius <= 0) {
    return false
  }
  const cornerX = x < radius ? radius : x > width - radius ? width - radius : x
  const cornerY = y < radius ? radius : y > height - radius ? height - radius : y
  return (x - cornerX) ** 2 + (y - cornerY) ** 2 > radius ** 2
}
