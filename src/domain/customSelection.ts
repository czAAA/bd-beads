import { colorAt, type BeadChange } from './canvas'
import { laidSize } from './frameOrientation'
import { beadUnder, keyOf, landingAt, layoutPosition, type FrameLayout, type LayoutPoint, type LayoutPosition } from './frameLayout'
import type { GridPosition } from './grid'
import { layoutPlacement, type LayoutPlacement } from './layerGeometry'
import { frameLayoutOf } from './frameShape'
import type { LayerSheet } from './layers'
import type { LoopPart, PartGrid, PartGrids } from './partGrid'
import { describeWeave, type Weave } from './weave'

// A Selection over a Custom frame (ticket 0594) is a rectangle of its cells on screen, holding each bead whose centre lies
// in it; Paste and Rotate put a bead on the nearest free position of the panel under it, or drop it. Each function takes
// the Frame's layer (`layerSheet`). A column that names a Looped fringe's loops keeps it to those (ticket 1437).

/** A bead copied from a Custom frame (or a block's cell, placed as a bead): where its centre lies from the block's
 * anchor bead, in cell widths on screen, and its color. */
export interface PlacedColor extends LayoutPoint {
  color: string
}

/** A Selection's rectangle of the Frame's cells, counted from its first row and column. */
type CellRectangle = { top: number; left: number; rows: number; columns: number }

/** The Custom frame's layout as placed in its rectangle, only `loops`' beads of it where given. */
function placementOf(sheet: LayerSheet, loops?: LoopPart): LayoutPlacement {
  const frame = { ...sheet.frame!, ...sheet.weave }
  const placement = layoutPlacement(frameLayoutOf(frame)!, laidSize(frame), sheet.weave)
  return loops ? { ...placement, layout: loops.layout } : placement
}

/** The loops a Selection's or a cell's column names, none for any other column. */
function loopsNamed(sheet: LayerSheet, column: number): LoopPart | undefined {
  const part = partsOf(sheet)?.of(column)
  return part?.grid === false ? part : undefined
}

/** A position's centre on screen, in cell widths from the Frame's first position's corner. */
function centreOf(placement: LayoutPlacement, position: LayoutPoint): LayoutPoint {
  return { x: placement.x + position.x * placement.scale, y: placement.y + position.y * placement.scale }
}

/** The cell geometry of a Weave in cell widths: its description and a cell's height. */
function cellsOf(weave: Weave): { description: ReturnType<typeof describeWeave>; aspect: number } {
  const description = describeWeave(weave)
  return { description, aspect: description.cellAspect }
}

/** The Selection's rectangle on screen, in cell widths: its rows and columns with the half bead a shifted line adds, as
 * its outline is drawn. */
function regionOf(weave: Weave, selection: CellRectangle) {
  const { description, aspect } = cellsOf(weave)
  const { x, y, width, height } = description.blockBox({ row: selection.top, column: selection.left, rows: selection.rows, columns: selection.columns }, 1, aspect)
  return { left: x, right: x + width, top: y, bottom: y + height }
}

/** A Selection's rectangle on screen. */
function selectedRegion(sheet: LayerSheet, selection: CellRectangle) {
  const loops = loopsNamed(sheet, selection.left)
  return regionOf(sheet.weave, loops ? inPart(loops, selection) : selection)
}

/** The beads of a Custom frame whose centres lie in a rectangle of its cells, in reading order on screen (top to bottom,
 * then left to right). Empty positions are included: a Selection fills them too. */
export function positionsInRectangle(sheet: LayerSheet, selection: CellRectangle): LayoutPosition[] {
  const placement = placementOf(sheet, loopsNamed(sheet, selection.left))
  const region = selectedRegion(sheet, selection)
  return placement.layout.positions
    .filter((position) => {
      const { x, y } = centreOf(placement, position)
      return x >= region.left && x <= region.right && y >= region.top && y <= region.bottom
    })
    .sort((a, b) => a.y - b.y || a.x - b.x)
}

/** The cell of a Weave whose box holds a point on screen, in cell widths. */
function cellAt(weave: Weave, { x, y }: LayoutPoint): GridPosition {
  const { description, aspect } = cellsOf(weave)
  return description.nearestPosition(x, y, 1, aspect)
}

/** A cell's centre on screen in a Weave, in cell widths. */
function cellCentre(weave: Weave, cell: GridPosition): LayoutPoint {
  const { description, aspect } = cellsOf(weave)
  return description.center(cell, 1, aspect)
}

/** A cell and the eight cells round it. */
function cellsAround(cell: GridPosition): GridPosition[] {
  return [-1, 0, 1].flatMap((rows) => [-1, 0, 1].map((columns) => ({ row: cell.row + rows, column: cell.column + columns })))
}

/** The Custom frame's cell aimed at one of its beads, named by round and place: a cell whose centre lies on that bead
 * where one does, so a Paste aimed there lands its anchor on it (Ctrl+V under a tool that hovers beads); else the cell
 * holding the bead's centre. Any other position is returned as it is. */
export function cellOfBead(sheet: LayerSheet, position: GridPosition): GridPosition {
  const placement = placementOf(sheet)
  const found = layoutPosition(placement.layout, position)
  if (!found) return position
  const part = partsOf(sheet)?.at(centreOf(placement, found))
  if (part?.grid) return part.cellAt(centreOf(placement, found))
  const weave = sheet.weave
  const holding = cellAt(weave, centreOf(placement, found))
  const near = cellsAround(holding)
  const onBead = (cell: GridPosition) => {
    const { x, y } = cellCentre(weave, cell)
    return beadUnder(placement.layout, (x - placement.x) / placement.scale, (y - placement.y) / placement.scale) === found
  }
  // The cell holding the centre first, if its own centre is on the bead; else a neighbour whose centre is.
  const cell = (onBead(holding) ? holding : near.find(onBead)) ?? holding
  return part ? { row: cell.row, column: cell.column + part.base } : cell
}

/** The copied beads of a Custom frame's Selection (Copy keeps each bead's place on screen): their centres from the first
 * bead's in reading order, and the same beads as a block of the Frame's cells, for a Paste onto a rectangle. */
export function copiedFromCustom(sheet: LayerSheet, selection: CellRectangle): { points: PlacedColor[]; cells: (GridPosition & { color: string })[] } | undefined {
  const weave = sheet.weave
  const drawn = drawnBeads(sheet, positionsInRectangle(sheet, selection))
  if (drawn.length === 0) return undefined
  return { points: fromFirst(drawn), cells: drawn.map((bead) => ({ ...cellAt(weave, bead), color: bead.color })) }
}

/** The painted ones of some positions, each with its centre on screen and its color. */
function drawnBeads(sheet: LayerSheet, positions: readonly GridPosition[]): PlacedColor[] {
  const placement = placementOf(sheet)
  return positions.flatMap((position) => {
    const color = colorAt(sheet.beads, position.row, position.column)
    return color ? [{ ...centreOf(placement, layoutPosition(placement.layout, position)!), color }] : []
  })
}

/** Beads' places from the first one's. */
function fromFirst(beads: readonly PlacedColor[]): PlacedColor[] {
  const first = beads[0]!
  return beads.map(({ x, y, color }) => ({ x: x - first.x, y: y - first.y, color }))
}

/** The part grids of a Custom frame drawn in parts (ticket 1370), none for any other. */
function partsOf(sheet: LayerSheet): PartGrids | undefined {
  return sheet.geometry.parts
}

/** The part with a grid of its own that a Selection's column names: none for a rectangle's, nor for a Looped fringe's loops
 * (ticket 1437), over which a Selection is by where the beads lie on screen. */
export function partGridOf(sheet: LayerSheet, column: number): PartGrid | undefined {
  const part = partsOf(sheet)?.of(column)
  return part?.grid ? part : undefined
}

/** A part's painted beads in its own rows and columns. */
export function partBeads({ beads }: LayerSheet, part: PartGrid): BeadChange[] {
  return part.cells.flatMap(({ name, cell }) => {
    const color = colorAt(beads, name.row, name.column)
    return color ? [{ ...cell, color }] : []
  })
}

/** A part's Selection rectangle in the rows and columns the part counts in. */
export function inPart<S extends CellRectangle>(part: PartGrid | LoopPart, selection: S): S {
  return { ...selection, left: selection.left - part.base }
}

/** The names of the beads in a part's Selection, in its cells' reading order. */
export function partPositions(part: PartGrid, selection: CellRectangle): GridPosition[] {
  const { top, left, rows, columns } = inPart(part, selection)
  return part.cells
    .filter(({ cell }) => cell.row >= top && cell.row < top + rows && cell.column >= left && cell.column < left + columns)
    .sort((a, b) => a.cell.row - b.cell.row || a.cell.column - b.cell.column)
    .map(({ name }) => name)
}

/** A part's copied beads as they lay on screen, for a Paste onto another Custom frame. */
export function partPoints(sheet: LayerSheet, positions: readonly GridPosition[]): PlacedColor[] | undefined {
  const drawn = drawnBeads(sheet, positions)
  return drawn.length ? fromFirst(drawn) : undefined
}

/** The part a Paste aimed at a cell lands on, and the cell in the part's own rows and columns: the cell's own part, else
 * the one under the cell's centre. None on a Custom frame with no parts, or over loops, which have no grid. */
export function partAim(sheet: LayerSheet, at: GridPosition): { part: PartGrid; cell: GridPosition } | undefined {
  const parts = partsOf(sheet)
  if (!parts) return undefined
  const named = parts.of(at.column)
  const point = named ? undefined : cellCentre(sheet.weave, at)
  const part = named ?? parts.at(point!)
  if (!part.grid) return undefined
  const cell = point ? part.cellAt(point) : at
  return { part, cell: { row: cell.row, column: cell.column - part.base } }
}

/** A block's cells as beads on screen (a Paste of a rectangle's copy onto a Custom frame): each cell's centre from the
 * anchor cell's, in the Frame's own Weave. */
export function pointsOfCells(sheet: LayerSheet, cells: readonly (GridPosition & { color: string })[], anchor: GridPosition): PlacedColor[] {
  const weave = sheet.weave
  const from = cellCentre(weave, anchor)
  return cells.map((cell) => {
    const { x, y } = cellCentre(weave, cell)
    return { x: x - from.x, y: y - from.y, color: cell.color }
  })
}

/** Beads closer than this to the position under them still find a free one of its panel, in bead widths: a neighbour. */
const REACH = 1.7

/** The free position of a panel nearest a point, within a neighbour's reach; none past it. */
function nearestFree(layout: FrameLayout, panel: number, x: number, y: number, taken: ReadonlySet<string>): GridPosition | undefined {
  let best: { position: LayoutPosition; distance: number } | undefined
  for (const position of layout.positions) {
    if (position.panel !== panel || taken.has(keyOf(position))) continue
    const distance = Math.hypot(position.x - x, position.y - y)
    if (distance <= REACH && (!best || distance < best.distance)) best = { position, distance }
  }
  return best && { row: best.position.row, column: best.position.column }
}

/** Where beads on screen (in cell widths from the first position's corner) land on a Custom frame: each on the position
 * under it, or the nearest free one of its panel; one on a Seam or Off-shape, or with none free near, is dropped.
 * `column`, the aimed cell's or the Selection's, keeps them to the loops it names. */
export function landOnLayout(sheet: LayerSheet, points: readonly PlacedColor[], column: number): { landed: BeadChange[]; dropped: number } {
  const landings = landingsOf(sheet, points, loopsNamed(sheet, column))
  const landed = landings.flatMap((free, index) => (free ? [{ ...free, color: points[index]!.color }] : []))
  return { landed, dropped: points.length - landed.length }
}

/** The position each point on screen lands on, in order, or none for one that is dropped (see `landOnLayout`). */
function landingsOf(sheet: LayerSheet, points: readonly LayoutPoint[], loops?: LoopPart): (GridPosition | undefined)[] {
  const placement = placementOf(sheet, loops)
  const { layout } = placement
  const taken = new Set<string>()
  return points.map((point) => {
    const x = (point.x - placement.x) / placement.scale
    const y = (point.y - placement.y) / placement.scale
    const under = landingAt(layout, x, y)
    const free = under && !taken.has(keyOf(under)) ? { row: under.row, column: under.column } : under && nearestFree(layout, under.panel, x, y, taken)
    if (free) taken.add(keyOf(free))
    return free
  })
}

/** A grid's beads copied onto a Custom frame (Frame from Selection, tickets 0669, 1215): each, from the Frame's cell it
 * is on, lands as a Paste lands it; one that lands on a Seam or Off-shape is left out. `cells` are in the Frame's own
 * rows and columns: what landed, by layout position. */
export function copiedOntoLayout(sheet: LayerSheet, cells: readonly (GridPosition & { color: string })[]): BeadChange[] {
  const landings = landingsOf(sheet, cells.map((cell) => cellCentre(sheet.weave, cell)))
  const landed: BeadChange[] = []
  landings.forEach((free, index) => {
    if (free) landed.push({ ...free, color: cells[index]!.color })
  })
  return landed
}

/** Where a Paste aimed at a Custom frame's cell puts the anchor bead, on screen in cell widths: on the centre of the bead
 * under the cell's centre (`aimedBead`), so a copy laid on the same shape lands bead for bead; the cell's centre on a
 * Seam or Off-shape. */
export function aimOf(sheet: LayerSheet, cell: GridPosition): LayoutPoint {
  const loops = loopsNamed(sheet, cell.column)
  const placement = placementOf(sheet, loops)
  const part = partGridOf(sheet, cell.column)
  if (part) {
    // A part's cell: the centre of its bead, else where the part's grid puts the cell.
    const own = { row: cell.row, column: cell.column - part.base }
    const name = part.nameAt(own)
    if (name) return centreOf(placement, layoutPosition(placement.layout, name)!)
    const { x, y } = describeWeave(part.weave).center(own, 1, part.weave.cell!.aspect)
    const [a, b, c, d, e, f] = part.ownToLaid
    return { x: a * x + c * y + e, y: b * x + d * y + f }
  }
  const aim = cellCentre(sheet.weave, loops ? { row: cell.row, column: cell.column - loops.base } : cell)
  const under = beadUnder(placement.layout, (aim.x - placement.x) / placement.scale, (aim.y - placement.y) / placement.scale)
  return under ? centreOf(placement, under) : aim
}

/** A Custom frame's Selection turned a quarter clockwise about its middle on screen (Rotate, ticket 0594): where each of
 * its beads lands, how many land on a Seam or Off-shape, and every bead it lifts. */
export function turnedOnLayout(sheet: LayerSheet, selection: CellRectangle): { lifted: BeadChange[]; landed: BeadChange[]; dropped: number } {
  const placement = placementOf(sheet)
  const region = selectedRegion(sheet, selection)
  const middle = { x: (region.left + region.right) / 2, y: (region.top + region.bottom) / 2 }
  const beads = positionsInRectangle(sheet, selection).flatMap((position) => {
    const color = colorAt(sheet.beads, position.row, position.column)
    return color ? [{ position, color }] : []
  })
  // A quarter turn clockwise on screen, y down: right becomes down.
  const points = beads.map(({ position, color }) => {
    const { x, y } = centreOf(placement, position)
    return { x: middle.x - (y - middle.y), y: middle.y + (x - middle.x), color }
  })
  return { lifted: beads.map(({ position, color }) => ({ row: position.row, column: position.column, color })), ...landOnLayout(sheet, points, selection.left) }
}

/** How many beads of a Custom frame a set of landings replaced: positions that held another color and were not lifted. */
export function coveredOnLayout({ beads }: LayerSheet, landed: readonly BeadChange[], lifted: readonly BeadChange[]): number {
  const liftedKeys = new Set(lifted.map(keyOf))
  return landed.filter(({ row, column }) => !liftedKeys.has(keyOf({ row, column })) && colorAt(beads, row, column) !== null).length
}
