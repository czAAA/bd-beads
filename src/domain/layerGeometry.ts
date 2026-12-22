import { partGrids, type PartGrids } from './partGrid'
import type { Rect } from './canvas'
import type { ShapedSheet } from './frameShape'
import { layoutNeighbors, layoutPosition, layoutPositionAt, type FrameLayout, type LayoutPoint, type LayoutSymmetry, quarterTurnMatrix, type Matrix } from './frameLayout'
import type { GridDimensions, GridPosition } from './grid'
import { describeWeave, type Weave } from './weave'
import { insideBounds, type Box, type SpanAxis } from './weaveGeometry'

// One set of questions every Layer answers (ADR 0078), in bead widths from its first position's corner (a cell is 1
// wide). A grid answers from its Weave, a Custom frame from its layout.

/** An upright bead's rectangle, and the angle it is turned by about the rectangle's centre (radians, clockwise on
 * screen). */
export interface BeadPlace {
  box: Box
  angle: number
}

/** Positions are the Layer's own (a Frame's from its first row and column, a Custom frame's by round and place);
 * points are in bead widths from the Layer's first position's corner. */
export interface LayerGeometry {
  /** Whether its positions are a grid's rows and columns, its beads upright in them (the Canvas, a Frame without a
   * shape): Pieces are found on them, rulers number them and a chart rules lines between. */
  readonly grid: boolean
  /** Whether it has rows and columns of its own, upright or turned: a Selection, Copy, Paste, Rotate and a move
   * count in those. On a Custom frame they count in the cells of the rectangle it lies in, by where its beads are on
   * screen. */
  readonly inRows: boolean
  /** Within the Layer's edge; none on an open Canvas, which has no edge. */
  positions(): readonly GridPosition[]
  hasPosition(position: GridPosition): boolean
  /** Where a Fill spreads: each a position the Layer has. */
  neighbors(position: GridPosition): GridPosition[]
  /** The lines a Fill floods a span at a time, and which positions of the line either side a bead of `line` touches,
   * as offsets from its own. None on a Custom frame, whose beads touch by its layout. */
  readonly spans?: { along: SpanAxis; reach: (line: number, toLine: number) => readonly [number, number] }
  /** On a Custom frame drawn in parts: a Fringe earring's. */
  readonly parts?: PartGrids
  /** None where the Layer has no such position. */
  place(position: GridPosition): BeadPlace | undefined
  /** None between beads, on a Seam, Off-shape or off the Layer. */
  positionAt(point: LayoutPoint): GridPosition | undefined
  /** A Custom frame's is its rectangle; none on an open Canvas. */
  extent(): Box | undefined
  /** A turned grid's drawn size: smaller than `extent()`, the whole-cell rectangle that covers it, by up to half a
   * bead on a staggered Weave. What a sheet, a hit test and a gap test measure. None elsewhere. */
  readonly drawn?: Box
  /** A row at a time as a drawing lays them down, a later row's beads over an earlier one's. On a grid `rows` keeps
   * only those rows, so redrawing a band of a big Frame walks the band alone; a Custom frame's are all its
   * positions. */
  positionsIn(box: Box, rows?: { first: number; last: number }): GridPosition[]
  /** From point to point; none on a grid. */
  seams(): readonly (readonly [LayoutPoint, LayoutPoint])[]
  /** About its layout's centre, as placed. Only a layout with one has it. */
  symmetry?: () => LayoutSymmetry & { centre: LayoutPoint }
  /** A turned grid's matrix from a point of its own grid, upright, to where it is drawn, in the same units.
   * Everything measured in its rows and columns (a Selection's box, the cell under a pointer, an outline) goes
   * through it. None elsewhere. */
  readonly ownToLaid?: Matrix
}

/** The Canvas (open, with no `bounds`), a Frame without a shape (from 0, 0), or any rectangle of a Weave's positions
 * whose edge is the Layer's. */
export function gridGeometry(weave: Weave, bounds?: Rect): LayerGeometry {
  const description = describeWeave(weave)
  const height = description.cellAspect
  const has = (position: GridPosition): boolean => insideBounds(bounds, position)
  const box = (position: GridPosition): Box => description.box(position, 1, height)
  const extent = bounds && description.blockBox(bounds, 1, height)
  // A stagger is counted from the first position, so the description takes an edge from it. A rectangle elsewhere is
  // hit as the open Weave is, then cut to its edge.
  const within = bounds && bounds.row === 0 && bounds.column === 0 ? bounds : undefined
  return {
    grid: true,
    inRows: true,
    positions: () => {
      if (!bounds) return []
      const all: GridPosition[] = []
      for (let row = bounds.row; row < bounds.row + bounds.rows; row += 1) {
        for (let column = bounds.column; column < bounds.column + bounds.columns; column += 1) {
          all.push({ row, column })
        }
      }
      return all
    },
    hasPosition: has,
    neighbors: (position) => description.neighbors(bounds, position).filter(has),
    spans: description.spans,
    place: (position) => (has(position) ? { box: box(position), angle: 0 } : undefined),
    positionAt: ({ x, y }) => {
      const found = description.positionAt(x, y, 1, height, within)
      return found && has(found) ? found : undefined
    },
    extent: () => extent,
    positionsIn: ({ x, y, width, height: deep }, rows) => {
      const seen = description.visible({ left: x, right: x + width, top: y, bottom: y + deep }, 1, height)
      const [visibleFirst, visibleLast] = rows ? [Math.max(seen.firstRow, rows.first), Math.min(seen.lastRow, rows.last)] : [seen.firstRow, seen.lastRow]
      const [firstRow, lastRow] = bounds ? [Math.max(bounds.row, visibleFirst), Math.min(bounds.row + bounds.rows - 1, visibleLast)] : [visibleFirst, visibleLast]
      const found: GridPosition[] = []
      for (let row = firstRow; row <= lastRow; row += 1) {
        const { first, last } = seen.columnsOf(row)
        const [from, to] = bounds ? [Math.max(bounds.column, first), Math.min(bounds.column + bounds.columns - 1, last)] : [first, last]
        for (let column = from; column <= to; column += 1) if (has({ row, column })) found.push({ row, column })
      }
      return found
    },
    seams: () => [],
  }
}

/** In cell widths from the first position's corner: a bead width is a cell's width, smaller only where the Bead's
 * cell makes the rectangle shorter than the layout, and centred. The renderer, the hit test and a Selection all
 * place it here, so they agree where each bead is. */
export interface LayoutPlacement {
  layout: FrameLayout
  scale: number
  x: number
  y: number
}

export function layoutPlacement(layout: FrameLayout, frame: Pick<ShapedSheet, 'rows' | 'columns'>, weave: Weave): LayoutPlacement {
  const description = describeWeave(weave)
  const extent = description.blockExtent(frame.columns, frame.rows, 1, description.cellAspect)
  const scale = Math.min(1, extent.width / layout.width, extent.height / layout.height)
  return { layout, scale, x: (extent.width - layout.width * scale) / 2, y: (extent.height - layout.height * scale) / 2 }
}

/** A bead is a cell wide, as deep as the Bead's cell where the rounds leave it room, turned to its panel. */
export function layoutGeometry(layout: FrameLayout, frame: ShapedSheet): LayerGeometry {
  const { scale, x, y } = layoutPlacement(layout, frame, frame)
  const description = describeWeave(frame)
  const width = scale
  const height = scale * Math.min(description.cellAspect, layout.beadDepth)
  const rectangle = description.blockBox({ row: 0, column: 0, rows: frame.rows, columns: frame.columns }, 1, description.cellAspect)
  const at = (point: LayoutPoint): LayoutPoint => ({ x: x + point.x * scale, y: y + point.y * scale })
  const all = (): GridPosition[] => layout.positions.map(({ row, column }) => ({ row, column }))
  const parts = partGrids(layout, frame, frame.quarterTurns ?? 0, { scale, x, y })
  return {
    ...(parts ? { parts } : {}),
    grid: false,
    inRows: false,
    positions: all,
    hasPosition: (position) => layoutPosition(layout, position) !== undefined,
    neighbors: (position) => layoutNeighbors(layout, position),
    place: (position) => {
      const found = layoutPosition(layout, position)
      if (!found) return undefined
      const centre = at(found)
      return { box: { x: centre.x - width / 2, y: centre.y - height / 2, width, height }, angle: found.angle }
    },
    positionAt: (point) => {
      const off = point.x < 0 || point.y < 0 || point.x >= rectangle.width || point.y >= rectangle.height
      return off ? undefined : layoutPositionAt(layout, (point.x - x) / scale, (point.y - y) / scale)
    },
    extent: () => rectangle,
    // A Custom frame is small: every bead is drawn.
    positionsIn: all,
    seams: () => layout.seams.map(([from, to]) => [at(from), at(to)] as const),
    ...(layout.symmetry ? { symmetry: () => ({ ...layout.symmetry!, centre: at(layout.centre) }) } : {}),
  }
}

/** `quarterTurns` are clockwise. */
type TurnedGrid = Pick<ShapedSheet, 'rows' | 'columns' | 'quarterTurns'> & Weave

/** Undoes `turns` quarters clockwise with y down of a block `width` by `height`. */
function unturnPoint({ x, y }: LayoutPoint, width: number, height: number, turns: number): LayoutPoint {
  if (turns === 1) return { x: y, y: height - x }
  if (turns === 2) return { x: width - x, y: height - y }
  if (turns === 3) return { x: width - y, y: x }
  return { x, y }
}

/** `width` and `height` are in cell widths. */
function coveringSize(description: ReturnType<typeof describeWeave>, width: number, height: number): GridDimensions {
  const aspect = description.cellAspect
  // The half bead a shifted row adds across, or a shifted column down.
  const extra = description.blockExtent(1, 1, 1, aspect)
  const columns = Math.max(1, Math.ceil(width - (extra.width - 1) - 1e-9))
  const rows = Math.max(1, Math.ceil((height - (extra.height - aspect)) / aspect - 1e-9))
  return { rows, columns }
}

/** Its size as it lies, its rectangle on the Canvas in its own Weave's cells, and where the turned grid sits in that
 * rectangle, centred as `layoutPlacement` centres a layout. */
function turnedGridPlacement(sheet: TurnedGrid) {
  const description = describeWeave(sheet)
  const aspect = description.cellAspect
  const turns = (sheet.quarterTurns ?? 0) % 4
  const own = description.blockExtent(sheet.columns, sheet.rows, 1, aspect)
  const lying = turns % 2 === 1 ? { width: own.height, height: own.width } : own
  const laid = coveringSize(description, lying.width, lying.height)
  const extent = description.blockExtent(laid.columns, laid.rows, 1, aspect)
  const scale = Math.min(1, extent.width / lying.width, extent.height / lying.height)
  return { description, aspect, turns, own, lying, laid, scale, x: (extent.width - lying.width * scale) / 2, y: (extent.height - lying.height * scale) / 2 }
}

/** Its own rows and columns where it is upright. Width and Height swap as seen. */
export function turnedGridSize(sheet: TurnedGrid): GridDimensions {
  return sheet.quarterTurns ? turnedGridPlacement(sheet).laid : { rows: sheet.rows, columns: sheet.columns }
}

/** Its positions and a Fill's neighbours are its own grid's, no longer the Canvas's (not `grid`); where a bead lies
 * and which bead a point is on are the grid's turned. */
export function turnedGridGeometry(sheet: TurnedGrid): LayerGeometry {
  const upright = gridGeometry(sheet, { row: 0, column: 0, rows: sheet.rows, columns: sheet.columns })
  const { description, aspect, turns, own, lying, laid, scale, x, y } = turnedGridPlacement(sheet)
  const rectangle = description.blockBox({ row: 0, column: 0, rows: laid.rows, columns: laid.columns }, 1, aspect)
  // The own grid turned `turns` quarters clockwise with y down (as `turnedLayout` turns one), scaled into the rectangle.
  const [a, b, c, d, e, f] = quarterTurnMatrix(turns, own)
  const ownToLaid: Matrix = [a * scale, b * scale, c * scale, d * scale, x + e * scale, y + f * scale]
  const toRectangle = (point: LayoutPoint): LayoutPoint => ({
    x: ownToLaid[0] * point.x + ownToLaid[2] * point.y + ownToLaid[4],
    y: ownToLaid[1] * point.x + ownToLaid[3] * point.y + ownToLaid[5],
  })
  const toOwn = (point: LayoutPoint): LayoutPoint => unturnPoint({ x: (point.x - x) / scale, y: (point.y - y) / scale }, own.width, own.height, turns)
  return {
    grid: false,
    inRows: true,
    positions: upright.positions,
    hasPosition: upright.hasPosition,
    neighbors: upright.neighbors,
    spans: upright.spans,
    place: (position) => {
      if (!upright.hasPosition(position)) return undefined
      const centre = toRectangle(description.center(position, 1, aspect))
      return { box: { x: centre.x - scale / 2, y: centre.y - (scale * aspect) / 2, width: scale, height: scale * aspect }, angle: (turns * Math.PI) / 2 }
    },
    positionAt: (point) => {
      const off = point.x < 0 || point.y < 0 || point.x >= rectangle.width || point.y >= rectangle.height
      return off ? undefined : upright.positionAt(toOwn(point))
    },
    extent: () => rectangle,
    drawn: { x, y, width: lying.width * scale, height: lying.height * scale },
    positionsIn: (box) => {
      const corners = [toOwn({ x: box.x, y: box.y }), toOwn({ x: box.x + box.width, y: box.y + box.height })]
      const left = Math.min(corners[0]!.x, corners[1]!.x)
      const top = Math.min(corners[0]!.y, corners[1]!.y)
      return upright.positionsIn({ x: left, y: top, width: Math.abs(corners[0]!.x - corners[1]!.x), height: Math.abs(corners[0]!.y - corners[1]!.y) })
    },
    seams: () => [],
    ownToLaid,
  }
}
