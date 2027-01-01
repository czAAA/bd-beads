import type { FrameSheet, Rect } from './canvas'
import { frameGeometry } from './frameShape'
import type { FrameRef, GridPosition, Layer } from './grid'
import { frameGeometryOf } from './frameGeometryOf'
import { canvasOf, frameById, frameIdOf, framesOf, type Layered } from './layerRecord'
import { canvasWeave, cellWidthMm, frameWeave } from './layerWeave'
import type { Cover } from './margin'
import { nearestQuarterTurn } from './canvasOrientation'
import { tableTurnOf, turnedPoint, type TablePoint } from './table'
import { describeWeave, positionStep } from './weave'

// Layers differ only by quarter turns, so every sheet is upright.

/** In bead positions, on every side but the top as seen: fixed, not a setting. Its sheet's scale goes by it. Kept
 * here, which `margin` reads, so the two do not import each other. */
export const MARGIN = 4

/** On the side on top as seen, where the sheet's band holds two rows: the tools and the facts. */
export const MARGIN_TOP = 5

/** The way up on screen, as a unit step along axes that show `turn` degrees clockwise; leaning, as at the nearest
 * quarter turn. */
export function upAt(turn: number): TablePoint {
  return turnedPoint({ x: 0, y: -1 }, -nearestQuarterTurn(turn))
}

/** In mm. */
export interface SheetBox {
  left: number
  top: number
  right: number
  bottom: number
}

/** `sheet` is the Frame with its keep-out margin round it, `step` one of its bead positions along the Table's axes. */
export interface FrameBoxes {
  frame: SheetBox
  sheet: SheetBox
  step: TablePoint
}

/** In mm on the Table: its centre and the rectangle its geometry gives, turned by its quarter turn. None for a Frame
 * the Project lacks. */
export function frameBoxesOf(project: Layered, ref: FrameRef): FrameBoxes | undefined {
  const frame = frameById(project, ref)
  if (!frame) return undefined
  const geometry = frameGeometryOf(project, ref)
  const extent = geometry.drawn ?? geometry.extent()!
  const mm = cellWidthMm(project, ref)
  const [width, height] = [extent.width * mm, extent.height * mm]
  const step = positionStep(frameWeave(project, ref))
  const sideways = (frame.quarterTurns ?? 0) % 2 === 1
  const position = { x: (sideways ? step.down : step.across) * mm, y: (sideways ? step.across : step.down) * mm }
  const box = { left: frame.centre.x - width / 2, top: frame.centre.y - height / 2, right: frame.centre.x + width / 2, bottom: frame.centre.y + height / 2 }
  const sheet = boxGrown(box, position, MARGIN)
  const up = upAt(tableTurnOf(project))
  const [x, y] = [up.x * (MARGIN_TOP - MARGIN) * position.x, up.y * (MARGIN_TOP - MARGIN) * position.y]
  return { frame: box, sheet: { left: sheet.left + Math.min(0, x), top: sheet.top + Math.min(0, y), right: sheet.right + Math.max(0, x), bottom: sheet.bottom + Math.max(0, y) }, step: position }
}

/** By as many of its bead positions on every side. */
export function boxGrown(box: SheetBox, step: TablePoint, positions: number): SheetBox {
  const [x, y] = [step.x * positions, step.y * positions]
  return { left: box.left - x, top: box.top - y, right: box.right + x, bottom: box.bottom + y }
}

/** In mm: sheets that only share an edge are clear. */
const TOUCH = 1e-6

export function boxesMeet(a: SheetBox, b: SheetBox): boolean {
  return a.left < b.right - TOUCH && b.left < a.right - TOUCH && a.top < b.bottom - TOUCH && b.top < a.bottom - TOUCH
}

/** Its left and top edges are in, or with `open`, none on its edge. */
function boxHolds(box: SheetBox, { x, y }: TablePoint, open = false): boolean {
  if (open) return x > box.left + TOUCH && x < box.right - TOUCH && y > box.top + TOUCH && y < box.bottom - TOUCH
  return x >= box.left && x < box.right && y >= box.top && y < box.bottom
}

/** Its origin in mm and its quarter turn. */
function canvasPlace(project: Layered): { origin: TablePoint; turn: number; mm: number } {
  const { orientation, origin } = canvasOf(project)
  return { origin: origin ?? { x: 0, y: 0 }, turn: orientation, mm: cellWidthMm(project, 'canvas') }
}

/** In mm; `point` is from the Canvas's origin along its own axes, in its bead widths. */
export function tablePointOfCanvas(project: Layered, point: TablePoint): TablePoint {
  const { origin, turn, mm } = canvasPlace(project)
  const turned = turnedPoint({ x: point.x * mm, y: point.y * mm }, turn)
  return { x: origin.x + turned.x, y: origin.y + turned.y }
}

/** Of its bead's centre, in mm. */
export function tablePointOf(project: Layered, position: GridPosition): TablePoint {
  const { origin, turn, mm } = canvasPlace(project)
  const weave = describeWeave(canvasWeave(project))
  const centre = weave.center(position, 1, weave.cellAspect)
  const turned = turnedPoint({ x: centre.x * mm, y: centre.y * mm }, turn)
  return { x: origin.x + turned.x, y: origin.y + turned.y }
}

/** By their bead centres, as the rectangle round them; none where no bead centre lies inside. A bead whose centre is
 * on the edge is half under it: `open` leaves it out, so a staggered Canvas takes the same positions at the top as
 * at the bottom (a peyote Frame's sheet, which the view fits to). */
function positionsUnder(project: Layered, box: SheetBox, open = false): Rect | undefined {
  const { origin, turn, mm } = canvasPlace(project)
  const weave = describeWeave(canvasWeave(project))
  // In the Canvas's own bead widths: turned back by its quarter turn, which keeps it upright.
  const corners = [
    { x: box.left, y: box.top },
    { x: box.right, y: box.bottom },
  ].map(({ x, y }) => turnedPoint({ x: x - origin.x, y: y - origin.y }, -turn))
  const area = {
    left: Math.min(...corners.map((c) => c.x)) / mm,
    right: Math.max(...corners.map((c) => c.x)) / mm,
    top: Math.min(...corners.map((c) => c.y)) / mm,
    bottom: Math.max(...corners.map((c) => c.y)) / mm,
  }
  const seen = weave.visible(area, 1, weave.cellAspect)
  const inside = (row: number, column: number) => boxHolds(box, tablePointOf(project, { row, column }), open)
  // The first and last few positions of a row are all that can differ between rows (a stagger is half a bead), so a big
  // sheet costs the same as a small one.
  const edges = (row: number): [number, number] | undefined => {
    const { first, last } = seen.columnsOf(row)
    let [low, high] = [Infinity, -Infinity]
    for (let at = 0; at < 3 && first + at <= last; at += 1) {
      if (inside(row, first + at)) low = Math.min(low, first + at)
      if (inside(row, last - at)) high = Math.max(high, last - at)
    }
    return low > high ? undefined : [low, high]
  }
  const rowsHit: number[] = []
  for (let row = seen.firstRow; row <= seen.lastRow && rowsHit.length < 2; row += 1) if (edges(row)) rowsHit.push(row)
  const bottoms: number[] = []
  for (let row = seen.lastRow; row >= seen.firstRow && bottoms.length < 2; row -= 1) if (edges(row)) bottoms.push(row)
  if (rowsHit.length === 0) return undefined
  const [top, bottom] = [rowsHit[0]!, bottoms[0]!]
  let [left, right] = [Infinity, -Infinity]
  for (const row of [...rowsHit, ...bottoms]) {
    const [low, high] = edges(row)!
    left = Math.min(left, low)
    right = Math.max(right, high)
  }
  return { row: top, column: left, rows: bottom - top + 1, columns: right - left + 1 }
}

/** Positions under the Frame are hidden and not counted, those under its margin besides refuse a press. */
export interface FrameCover extends Cover {
  ref: FrameRef
}

const memo = new Map<string, FrameCover[]>()
const MAX_MEMO = 64
const byLayers = new WeakMap<Layered['layers'], readonly FrameCover[]>()

/** In layer order, only Frames that cover a Canvas position. Worked out from where the layers lie, so a bead edit
 * does not redo it. */
export function coversOf(project: Layered): readonly FrameCover[] {
  const known = byLayers.get(project.layers)
  if (known) return known
  const refs = framesOf(project).map(frameIdOf)
  const { origin, turn, mm } = canvasPlace(project)
  const key = JSON.stringify([canvasWeave(project), mm, turn, origin, nearestQuarterTurn(tableTurnOf(project)), refs.map((ref) => frameKey(project, ref))])
  let covers = memo.get(key)
  if (!covers) {
    covers = refs.flatMap((ref) => {
      const boxes = frameBoxesOf(project, ref)!
      const [frame, sheet] = [positionsUnder(project, boxes.frame), positionsUnder(project, boxes.sheet, true)]
      return sheet ? [{ ref, frame: frame ?? { row: sheet.row, column: sheet.column, rows: 0, columns: 0 }, sheet }] : []
    })
    if (memo.size >= MAX_MEMO) memo.clear()
    memo.set(key, covers)
  }
  byLayers.set(project.layers, covers)
  return covers
}

/** What decides where its sheet lies: its place, size, Weave and Bead, never its beads. */
function frameKey(project: Layered, ref: FrameRef): unknown[] {
  const { centre, angle, rows, columns, shape, settings } = frameById(project, ref)!
  return [ref, centre, angle, rows, columns, shape, settings, frameWeave(project, ref), cellWidthMm(project, ref)]
}

/** The Frame whose rectangle holds its bead centre, the one drawn on top where several do, else the Canvas. For a
 * position that names no layer. */
export function layerUnder(project: Layered, position: GridPosition): Layer {
  const point = tablePointOf(project, position)
  const covering = framesOf(project).filter((frame) => boxHolds(frameBoxesOf(project, frameIdOf(frame))!.frame, point))
  const top = covering.at(-1)
  return top ? frameIdOf(top) : 'canvas'
}

/** By the Frame's own row and column; none where the bead centre lies between the Frame's beads. The one place that
 * finds a Frame's cell from a Canvas position. */
export function cellUnder(project: Layered, ref: FrameRef, position: GridPosition): GridPosition | undefined {
  const boxes = frameBoxesOf(project, ref)
  if (!boxes) return undefined
  const point = tablePointOf(project, position)
  const mm = cellWidthMm(project, ref)
  const geometry = frameGeometryOf(project, ref)
  // The Frame box is the drawn grid; the geometry's own coordinates start at its covering rectangle, `drawn` in from there.
  const { x = 0, y = 0 } = geometry.drawn ?? {}
  return geometry.positionAt({ x: (point.x - boxes.frame.left) / mm + x, y: (point.y - boxes.frame.top) / mm + y })
}

/** On the Table, in the Weave and Bead of the Frame named. What a resize works its centre out from. `covering` asks
 * for the whole-cell rectangle round a turned grid instead (an older file saved the Frame's corner of it). */
export function extentMmOf(project: Layered, ref: FrameRef, sheet: Pick<FrameSheet, 'rows' | 'columns' | 'shape' | 'settings' | 'quarterTurns'>, covering = false): TablePoint {
  const geometry = frameGeometry({ ...sheet, ...frameWeave(project, ref) })
  const { width, height } = (!covering && geometry.drawn) || geometry.extent()!
  const mm = cellWidthMm(project, ref)
  return { x: width * mm, y: height * mm }
}

/** On the Table, in mm: what a Frame made there is centred on, so it starts where its copied beads are. */
export function canvasRectCentre(project: Layered, rect: Rect): TablePoint {
  const { origin, turn, mm } = canvasPlace(project)
  const weave = describeWeave(canvasWeave(project))
  const box = weave.blockBox(rect, 1, weave.cellAspect)
  const turned = turnedPoint({ x: (box.x + box.width / 2) * mm, y: (box.y + box.height / 2) * mm }, turn)
  return { x: origin.x + turned.x, y: origin.y + turned.y }
}

/** Across and down on the Table, in mm. */
export function canvasRectExtent(project: Layered, rect: Rect): TablePoint {
  const { mm, turn } = canvasPlace(project)
  const weave = describeWeave(canvasWeave(project))
  const box = weave.blockBox(rect, 1, weave.cellAspect)
  const [width, height] = [box.width * mm, box.height * mm]
  return (turn / 90) % 2 === 1 ? { x: height, y: width } : { x: width, y: height }
}

/** Its middle, from the Canvas's origin along its own axes, in its bead widths. None where the Frame has no such
 * position. */
export function frameBeadOnCanvas(project: Layered, ref: FrameRef, position: GridPosition): TablePoint | undefined {
  const boxes = frameBoxesOf(project, ref)
  const place = frameGeometryOf(project, ref).place(position)
  if (!boxes || !place) return undefined
  const { origin, turn, mm } = canvasPlace(project)
  const own = cellWidthMm(project, ref)
  const table = { x: boxes.frame.left + (place.box.x + place.box.width / 2) * own, y: boxes.frame.top + (place.box.y + place.box.height / 2) * own }
  const local = turnedPoint({ x: table.x - origin.x, y: table.y - origin.y }, -turn)
  return { x: local.x / mm, y: local.y / mm }
}
