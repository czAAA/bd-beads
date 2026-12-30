import type { FrameRef, GridPosition } from '../domain/grid'
import { colorAt } from '../domain/canvas'
import { rowOrderOf, turnedGrid } from '../domain/frameShape'
import type { LayerGeometry } from '../domain/layerGeometry'
import { beadsOfLayer, frameById } from '../domain/layerRecord'
import { frameWeave } from '../domain/layerWeave'
import { frameRowOrder } from '../domain/rowProgress'
import { cellKey } from '../domain/selection'
import { beadRoundness, describeWeave, type Weave } from '../domain/weave'
import type { VisiblePositions } from '../domain/weaveGeometry'
import { BEAD_GAP_PX, bodyCorner, drawsTouching, type DrawingContext, type ProjectTheme } from './beadLook'
import { CELL_SIZE_PX, cellSizePx } from './cellSize'
import type { DrawnProject } from './projectRenderer'
import { beadInSpace, type Space } from './space'
import { inGridPx, positionBoxPx } from './surfaceView'

/** On every side, in the layer's px. */
export const RAISE_PX = 1

/** To `angle` about the middle of a box centred on 0, 0; that middle is at `centre`. */
export interface Turn {
  centre: { x: number; y: number }
  angle: number
}

/** Where the box lies, or centred on 0, 0 and turned. */
export interface PathBox {
  x: number
  y: number
  width: number
  height: number
  turned?: Turn
}

/** `x` and `y` are its cell's top left. On a Custom frame or a turned one its box is turned, `byQuarters` where the
 * turn is a turned Frame's. */
export interface PassBead extends PathBox {
  color: string
  /** Its layer's own. */
  position: GridPosition
  turned?: Turn & { radius: number; byQuarters?: boolean }
}

/** `u` and `v` count from the box's middle. */
export function turnedPoint({ centre, angle }: Turn, u: number, v: number): [number, number] {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  return [centre.x + u * cos - v * sin, centre.y + u * sin + v * cos]
}

/** `points` count from the box's middle. */
export function inLayer(turn: Turn, points: readonly { x: number; y: number }[]): { x: number; y: number }[] {
  return points.map((point) => {
    const [x, y] = turnedPoint(turn, point.x, point.y)
    return { x, y }
  })
}

/** Float noise of a turned box's edges (60 as 59.99999999999999) would keep touching beads from joining. */
const settled = (px: number) => Math.round(px * 1e6) / 1e6

/** Upright, so it joins its neighbours and goes into a path as an upright Frame's does. A Custom frame's bead keeps
 * its own angle. */
export function folded<Cell extends PassCell>(bead: Cell): Cell {
  if (!bead.turned?.byQuarters) return bead
  const { centre, angle } = bead.turned
  const sideways = Math.round(angle / (Math.PI / 2)) % 2 !== 0
  const [width, height] = sideways ? [bead.height, bead.width] : [bead.width, bead.height]
  return { ...bead, x: settled(centre.x - width / 2), y: settled(centre.y - height / 2), width, height, turned: undefined }
}

export function roundedRect(context: DrawingContext, x: number, y: number, width: number, height: number, radius: number): void {
  if (typeof context.roundRect === 'function') {
    context.roundRect(x, y, width, height, radius)
    return
  }
  context.moveTo(x + radius, y)
  context.arcTo(x + width, y, x + width, y + height, radius)
  context.arcTo(x + width, y + height, x, y + height, radius)
  context.arcTo(x, y + height, x, y, radius)
  context.arcTo(x, y, x + width, y, radius)
}

// Turned in its points: the transform never changes while a path is being built, which WebKit pays for by the square of
// its shapes. It starts mid side, so it needs no closing.
export function boxPath(context: DrawingContext, { x, y, width, height, turned }: PathBox, radius: number): void {
  if (!turned) {
    roundedRect(context, x, y, width, height, radius)
    return
  }
  const at = (u: number, v: number) => turnedPoint(turned, u, v)
  const corner = Math.max(0, Math.min(radius, width / 2, height / 2))
  const start = at(x + width / 2, y)
  const corners = [at(x + width, y), at(x + width, y + height), at(x, y + height), at(x, y)]
  context.moveTo(...start)
  corners.forEach((point, index) => context.arcTo(...point, ...(corners[index + 1] ?? start), corner))
  context.lineTo(...start)
}

/** In its layer's Weave, in grid px. */
export type BoxOf = (row: number, column: number) => { x: number; y: number; width: number; height: number }

/** `positionBoxPx` with the Weave's geometry looked up once, not for every bead of a big block or shape. */
export function boxesOf(weave: Weave): BoxOf {
  const description = describeWeave(weave)
  const size = cellSizePx(weave.technique, weave.cell)
  return (row, column) => description.box({ row, column }, size.width, size.height)
}

export function cornerOf(weave: Weave, by: number): number {
  return beadRoundness(weave.technique, weave.cell) * CELL_SIZE_PX + by
}

/** For what is laid round or over a bead, `by` px outside its box, as `theme` draws the bead: a touching round one
 * is not the pill its cell's corner says. */
export function drawnCornerOf(weave: Weave, by: number, theme: ProjectTheme): number {
  const box = boxesOf(weave)(0, 0)
  return bodyCorner(cornerOf(weave, by), box.width + by * 2, box.height + by * 2, theme)
}

/** For a bead lying at its panel's angle, which carries its own corner. */
export function turnedCornerOf(bead: PassCell, theme: ProjectTheme): number {
  return bodyCorner(bead.turned!.radius, bead.width, bead.height, theme)
}

export function raisedBy<Cell extends PassCell>(bead: Cell, by: number): Cell {
  if (by === 0) return bead
  const turned = bead.turned && { ...bead.turned, radius: bead.turned.radius + by }
  return { ...bead, x: bead.x - by, y: bead.y - by, width: bead.width + by * 2, height: bead.height + by * 2, turned }
}

/** A null `color` is an empty position, raised all the same. */
export type PassCell = Omit<PassBead, 'color'> & { color: string | null }

export const positionKey = ({ row, column }: GridPosition): string => cellKey(row, column)

export const isPainted = (cell: PassCell): cell is PassBead => cell.color !== null

/** Each pass's in order along its line (on peyote's later lines only half the line is); none when the Frame has no
 * such pass. */
export function passCells(project: DrawnProject, space: Space, geometry: LayerGeometry, passes: readonly number[], ref: FrameRef, view?: VisiblePositions): PassCell[] {
  if (!space.hasFrame) {
    return []
  }
  const frame = frameById(project, ref)
  // In the Frame's own rows (turned, it lies in others), or over the Project drawn alone, measured as its space is.
  const order = frame ? frameRowOrder(project, ref) : rowOrderOf({ ...frameWeave(project, ref), rows: space.rows, columns: space.columns })
  // Drawn along the line whichever end it is picked up from, so each ring lies over its neighbour's the same way.
  const alongLine = (pass: number) => (order.backwardOf?.(pass) ? order.positionsOf(pass).reverse() : order.positionsOf(pass))
  return cellsAt(project, space, geometry, passes.flatMap(alongLine), ref, view)
}

/** Each in its layer's px, painted or not, in the order given. */
export function cellsAt(project: DrawnProject, space: Space, geometry: LayerGeometry, positions: readonly GridPosition[], ref: FrameRef, view?: VisiblePositions): PassCell[] {
  const weave = frameWeave(project, ref)
  const frame = frameById(project, ref)
  if (frame && !geometry.grid) {
    // A Custom frame's pass is its layout's beads, named by round and place, each at its panel's angle; a turned
    // Frame's is its own grid's, all at its turn.
    const byQuarters = turnedGrid(frame)
    const beads = beadsOfLayer(project, ref)!
    return positions.flatMap((position) => {
      const color = colorAt(beads, position.row, position.column)
      const place = geometry.place(position)
      if (!place) return []
      const { x, y, width, height } = inGridPx(place.box)
      const radius = beadRoundness(weave.technique, weave.cell) * width
      return [{ x: -width / 2, y: -height / 2, width, height, color, position, turned: { centre: { x: x + width / 2, y: y + height / 2 }, angle: place.angle, radius, byQuarters } }]
    })
  }
  return positions.flatMap((position) => {
    const row = space.origin.row + position.row
    const column = space.origin.column + position.column
    // Empty positions are drawn too, so a long line is cut to the view's: the cost follows what is in it.
    const columns = view && row >= view.firstRow && row <= view.lastRow ? view.columnsOf(row) : undefined
    if (view && (!columns || column < columns.first || column > columns.last)) return []
    return [{ ...positionBoxPx(weave, row, column), color: beadInSpace(project, space, row, column, ref), position }]
  })
}

/** Over the bead's box: the raise, less the gap a bead that doesn't touch its neighbours stands in by. */
export function casterGrowth(weave: Weave, theme: ProjectTheme): number {
  const box = boxesOf(weave)(0, 0)
  return RAISE_PX - (drawsTouching(cornerOf(weave, 0), box.width, theme) ? 0 : BEAD_GAP_PX / 2)
}
