import type { FrameRef } from '../domain/grid'
import { colorAt } from '../domain/canvas'
import { rowOrderOf, turnedGrid } from '../domain/frameShape'
import type { LayerGeometry } from '../domain/layerGeometry'
import { beadsOfLayer, frameById } from '../domain/layerRecord'
import { frameWeave } from '../domain/layerWeave'
import { ownRowWayOf } from '../domain/rowProgress'
import { beadRoundness, describeWeave, type Weave } from '../domain/weave'
import type { VisiblePositions } from '../domain/weaveGeometry'
import { BEAD_GAP_PX, bodyCorner, drawsTouching, type ProjectTheme } from './beadLook'
import { CELL_SIZE_PX, cellSizePx } from './cellSize'
import type { DrawnProject } from './projectRenderer'
import { beadInSpace, type Space } from './space'
import { inGridPx, positionBoxPx } from './surfaceView'

// The beads of Row progress's passes as the shapes they are drawn by: the overlay's raised current pass and glints, and
// the done rows' shadow drawn with the Frame's beads.

/** How much larger than its neighbours a bead of the current pass is drawn on every side, in the layer's px (ticket
 * 1032, BeadBoard card): two touching beads' rings then share one `marker` line. */
export const RAISE_PX = 1

/** How a box centred on 0, 0 lies in its layer: turned to `angle` about its middle, which is at `centre`. */
export interface Turn {
  centre: { x: number; y: number }
  angle: number
}

/** A box as it goes into a path: where it lies, or centred on 0, 0 and turned. */
export interface PathBox {
  x: number
  y: number
  width: number
  height: number
  turned?: Turn
}

/** A bead the current pass weaves: its cell, top left, and its color. On a Custom frame (ticket 0594) or a turned one
 * its box is turned, `byQuarters` where the turn is a turned Frame's, by whole quarters (ticket 0667). */
export interface PassBead extends PathBox {
  color: string
  turned?: Turn & { radius: number; byQuarters?: boolean }
}

/** Where a point of a turned box, counted from its middle, lies in the layer. */
export function turnedPoint({ centre, angle }: Turn, u: number, v: number): [number, number] {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  return [centre.x + u * cos - v * sin, centre.y + u * sin + v * cos]
}

/** Points of a turned box, counted from its middle, where they lie in the layer. */
export function inLayer(turn: Turn, points: readonly { x: number; y: number }[]): { x: number; y: number }[] {
  return points.map((point) => {
    const [x, y] = turnedPoint(turn, point.x, point.y)
    return { x, y }
  })
}

/** Float noise of a turned box's edges (60 as 59.99999999999999) would keep touching beads from joining. */
const settled = (px: number) => Math.round(px * 1e6) / 1e6

/** A turned Frame's bead with the turn folded into its box (ticket 1265): upright, so it joins its neighbours and goes
 * into a path as an upright Frame's does. A Custom frame's bead keeps its own angle. */
export function folded<Cell extends PassCell>(bead: Cell): Cell {
  if (!bead.turned?.byQuarters) return bead
  const { centre, angle } = bead.turned
  const sideways = Math.round(angle / (Math.PI / 2)) % 2 !== 0
  const [width, height] = sideways ? [bead.height, bead.width] : [bead.width, bead.height]
  return { ...bead, x: settled(centre.x - width / 2), y: settled(centre.y - height / 2), width, height, turned: undefined }
}

/** Where a position's bead is in its layer's Weave, in grid px. */
export type BoxOf = (row: number, column: number) => { x: number; y: number; width: number; height: number }

/** `positionBoxPx` with the Weave's geometry looked up once, not for every bead of a big block or shape (ticket 0675). */
export function boxesOf(weave: Weave): BoxOf {
  const description = describeWeave(weave)
  const size = cellSizePx(weave.technique, weave.cell)
  return (row, column) => description.box({ row, column }, size.width, size.height)
}

/** An upright pass bead's corner radius, `by` px rounder as its box grows `by` px on every side (ticket 1032). */
export function cornerOf(weave: Weave, by: number): number {
  return beadRoundness(weave.technique, weave.cell) * CELL_SIZE_PX + by
}

/** The corner of what is laid round or over a bead of the Weave, `by` px outside its box, as `theme` draws the bead
 * (a touching round one is not the pill its cell's corner says, ticket 1252). */
export function drawnCornerOf(weave: Weave, by: number, theme: ProjectTheme): number {
  const box = boxesOf(weave)(0, 0)
  return bodyCorner(cornerOf(weave, by), box.width + by * 2, box.height + by * 2, theme)
}

/** `drawnCornerOf` for a bead lying at its panel's angle, which carries its own corner. */
export function turnedCornerOf(bead: PassCell, theme: ProjectTheme): number {
  return bodyCorner(bead.turned!.radius, bead.width, bead.height, theme)
}

/** A pass bead drawn `by` px larger on every side, its corner `by` px rounder where it carries its own (ticket 1032). */
export function raisedBy<Cell extends PassCell>(bead: Cell, by: number): Cell {
  if (by === 0) return bead
  const turned = bead.turned && { ...bead.turned, radius: bead.turned.radius + by }
  return { ...bead, x: bead.x - by, y: bead.y - by, width: bead.width + by * 2, height: bead.height + by * 2, turned }
}

/** A position of a pass: its bead's box and color, null where it holds none (raised all the same, ticket 1251). */
export type PassCell = Omit<PassBead, 'color'> & { color: string | null }

export const isPainted = (cell: PassCell): cell is PassBead => cell.color !== null

/** The positions the `passes` weave, each pass's in order along its line (on peyote's later lines only half the line
 * is); none when the Frame has no such pass. */
export function passCells(project: DrawnProject, space: Space, geometry: LayerGeometry, passes: readonly number[], ref: FrameRef, view?: VisiblePositions): PassCell[] {
  if (!space.hasFrame) {
    return []
  }
  const weave = frameWeave(project, ref)
  const frame = frameById(project, ref)
  // The Frame's Row order in its own rows (turned, it lies in others: ticket 0667), or one over the Project drawn alone,
  // measured as its space is.
  const { rows, columns } = frame ?? space
  const order = rowOrderOf({ ...weave, shape: frame?.shape, settings: frame?.settings, quarterTurns: frame?.quarterTurns, rows, columns }, ownRowWayOf(project, undefined, ref))
  if (frame && !geometry.grid) {
    // A Custom frame's pass is its layout's beads, named by round and place, each at its panel's angle (ticket 0594); a
    // turned Frame's is its own grid's, all at its turn.
    const byQuarters = turnedGrid(frame)
    const beads = beadsOfLayer(project, ref)!
    return passes.flatMap((pass) => order.positionsOf(pass)).flatMap((position) => {
      const color = colorAt(beads, position.row, position.column)
      const place = geometry.place(position)
      if (!place) return []
      const { x, y, width, height } = inGridPx(place.box)
      const radius = beadRoundness(weave.technique, weave.cell) * width
      return [{ x: -width / 2, y: -height / 2, width, height, color, turned: { centre: { x: x + width / 2, y: y + height / 2 }, angle: place.angle, radius, byQuarters } }]
    })
  }
  return passes.flatMap((pass) => order.positionsOf(pass)).flatMap((position) => {
    const row = space.origin.row + position.row
    const column = space.origin.column + position.column
    // Empty positions are drawn too, so a long line is cut to the view's: the cost follows what is in it.
    const columns = view && row >= view.firstRow && row <= view.lastRow ? view.columnsOf(row) : undefined
    if (view && (!columns || column < columns.first || column > columns.last)) return []
    return [{ ...positionBoxPx(weave, row, column), color: beadInSpace(project, space, row, column, ref) }]
  })
}

/** How much larger than a bead's box its body is where it casts a raised bead's shadow: the raise, less the gap a bead
 * that doesn't touch its neighbours stands in by. */
export function casterGrowth(weave: Weave, theme: ProjectTheme): number {
  const box = boxesOf(weave)(0, 0)
  return RAISE_PX - (drawsTouching(cornerOf(weave, 0), box.width, theme) ? 0 : BEAD_GAP_PX / 2)
}
