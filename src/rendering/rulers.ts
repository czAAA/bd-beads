import type { Rect } from '../domain/canvas'
import { frameShapeOf, turnedGrid } from '../domain/frameShape'
import { laidRect } from '../domain/frameOrientation'
import { nearestQuarterTurn } from '../domain/canvasOrientation'
import { frameAngleOf } from '../domain/table'
import { describeWeave, type Weave } from '../domain/weave'
import type { FrameRef, GridPosition } from '../domain/grid'
import { canvasWeave, frameScale as frameBeadScale, frameWeave } from '../domain/layerWeave'
import { hasGuides, type Selection } from '../domain/selection'
import type { MarginForm } from './marginForm'
import { rulerScale, type RulerScale } from './rulerScale'
import { ruledPieces, type RuledPieces } from './ruledPieces'
import { CELL_SIZE_PX, cellSizePx } from './cellSize'
import { frameGeometryOf } from '../domain/frameGeometryOf'
import type { LoopPart, PartGrid, PartGrids } from '../domain/partGrid'
import { gridBox, beadStepPx, type Region, type SurfaceView, type ViewLayer } from './surfaceView'
import { type Layered, frameById } from '../domain/layerRecord'

// The rulers and their lines on the Canvas (ADR 0026): row and column numbers along the left and the top of the Frame
// and of each Piece as seen, whatever is turned (ticket 1170). Plain geometry in viewport px, so tests find numbers and dots as a pointer would (ADR 0033).
// Numbers are display-only (ticket 447).

// From this column number a ruler number is turned a quarter and read upward, so three digits take no more width than
// two (Rulers card).
const TURNED_FROM = 100
/** DM Mono's advance, as a share of its size: what a number's box is worked out from. */
const MONO_ADVANCE = 0.6
// The most half the band of numbers counts for when the dots stand on its line, as a share of the numbers' size: a
// 2-digit row number's, so only wider ones (3 digits, or turned) are held back.
const DOT_BAND_HALF_MAX = 0.6
/** The clear space kept between two neighbouring numbers when the Ruler step is chosen (ADR 0033). */
const RULER_NUMBER_GAP_PX = 4
// Below this zoom a ruler drops the Ruler step and shows only its first and last numbers (ADR 0033, tickets 303,
// 1278); from it up the step applies.
export const ENDS_ONLY_BELOW_ZOOM = 0.5
// A stepped number this close to the last one, in beads, is left out so the two never touch (Rulers card, ticket 1278).
const NEAR_LAST_BEADS = 2

/** Something rulers hang from: a rectangle of beads and the line round it. */
export interface RuledBox extends Rect {
  kind: 'frame' | 'piece'
  /** The layer it is measured on (ticket 1216): a Frame's box its Frame, a Piece's the Canvas. */
  layer: ViewLayer
  /** How far outside its beads its line sits. */
  outset: number
  /** False for the box round every bead of a layer whose Pieces aren't counted yet (ticket 0716): numbers, no line. */
  outlined?: false
  /** The part of a Custom frame drawn in parts whose own grid it is (ticket 1371), as its columns are named: each
   * earring's top and fringe. Its rows and columns are that grid's. */
  part?: number
  /** Of a Looped fringe's loops (ticket 1437), which have no rows and columns: where they lie in the viewport. */
  loops?: RuledLoops
}

/** An earring's loops as their ruler numbers them, in the viewport: the box round them, both ends of every loop and the
 * way from there to the top, where the numbers stand. */
interface RuledLoops {
  shown: Region
  ends: readonly { number: number; column: number; x: number; y: number }[]
  up: { x: number; y: number }
}

/** Where a ruled box lies in the viewport. */
export function shownBox(surface: SurfaceView, box: RuledBox): Region {
  if (box.loops) return box.loops.shown
  return box.part === undefined ? surface.laidBox(box, box.layer) : surface.beadBox(box, box.layer)
}

/** A part's box in the viewport from one of its rows on: what the number over a strand hung in a diamond's notch stands
 * off (ticket 1433). */
function partShownFrom(surface: SurfaceView, box: RuledBox, row: number): Region {
  return shownBox(surface, { ...box, row, rows: box.row + box.rows - row })
}

/** One number on a ruler, where it is in the viewport and what a click on it selects. */
export interface RulerLabel {
  text: string
  /** The centre of the number's box in viewport px, and its size; a turned number's box is already turned. */
  x: number
  y: number
  width: number
  height: number
  turned: boolean
  /** Every 5th number. */
  fifth: boolean
  /** Whose ruler it is: the Frame's, drawn at its sheet's scale, or a Piece area's, at the zoom's (ticket 1012). */
  kind: RuledBox['kind']
  axis: 'row' | 'column'
  /** The part whose ruler it is, as `RuledBox.part`. */
  part?: number
  /** Zero-based along its ruler: the row or column of the ruled box it numbers. */
  index: number
  /** The row or column of beads a click on it marks out, over the whole ruled box. */
  selection: Selection
  /** The position of that row or column in its layer (a Frame's own), for the current row and the cursor. */
  position: number
}

/** What decides which boxes carry rulers. */
export type RuledProject = Layered

function partsOf(project: RuledProject, ref: FrameRef): PartGrids | undefined {
  const frame = frameById(project, ref)
  return frame && frameShapeOf(frame) ? frameGeometryOf(project, ref).parts : undefined
}

/** A box round each part's own grid, without a line (ticket 1371): the numbers hang from the beads' edges. */
function partBoxes(parts: readonly PartGrid[], ref: FrameRef): RuledBox[] {
  return parts.map(({ base, span }) => ({ ...span, column: span.column + base, part: base, kind: 'frame', layer: ref, outset: 0, outlined: false }))
}

/** A box round each earring's loops, their ends as its columns (ticket 1437). `size` is how many times larger than the
 * Canvas's the Frame's beads are drawn. */
function loopBoxes(loops: readonly LoopPart[], surface: SurfaceView, ref: FrameRef, size: number): RuledBox[] {
  const shown = ({ x, y }: { x: number; y: number }) => surface.gridToPoint(x * CELL_SIZE_PX * size, y * CELL_SIZE_PX * size, ref)
  return loops.map(({ base, box, ends, up }) => {
    const [from, to] = [shown(box), shown({ x: box.x + box.width, y: box.y + box.height })]
    const region = { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), width: Math.abs(to.x - from.x), height: Math.abs(to.y - from.y) }
    const ruled = { shown: region, ends: ends.map(({ number, column, at }) => ({ number, column, ...shown(at) })), up: surface.gridDirection(up.x, up.y, ref) }
    return { row: 0, column: base, rows: 1, columns: ends.length, part: base, loops: ruled, kind: 'frame', layer: ref, outset: 0, outlined: false }
  })
}

// The boxes that carry rulers: the Frame as it lies (ticket 0667), then every Piece area of more than 4 beads near the
// viewport, with the Rulers on (ticket 1012). A Custom frame has none of its own (its beads lie in rounds, ticket 0592);
// one drawn in parts has one a part (`partBoxes`, ticket 1371).
function ruledBoxes(project: RuledProject, scale: RulerScale, pieces: RuledPieces, ref: FrameRef): RuledBox[] {
  const frame = frameById(project, ref)
  const own: RuledBox[] = []
  if (frame && !frameShapeOf(frame)) {
    // Counted from the Frame's own first row and column, wherever it lies.
    const { rows, columns } = laidRect({ ...frame, cell: frameWeave(project, ref).cell })
    own.push({ row: 0, column: 0, rows, columns, kind: 'frame', layer: ref, outset: scale.frameOutset })
  }
  return [
    ...own,
    ...(pieces.areas ?? [])
      .filter(hasGuides)
      .map((piece) => ({ ...piece, kind: 'piece' as const, layer: 'canvas' as const, outset: scale.pieceOutset, ...(pieces.uncounted ? { outlined: false as const } : {}) })),
  ]
}

/** The Ruler steps in order: every bead, then 5, 10, 50, 100, 500... (ADR 0033). */
function* rulerSteps(): Generator<number> {
  yield 1
  yield 5
  let step = 10
  let fiveNext = true
  for (;;) {
    yield step
    step *= fiveNext ? 5 : 2
    fiveNext = !fiveNext
  }
}

// The Ruler step (ADR 0033): the smallest of 1, 5, 10, 50... beads between numbers that keeps each clear of the next
// along its own axis.
function rulerStep(spacing: { x: number; y: number }, sizes: readonly { width: number; height: number }[]): number {
  for (const step of rulerSteps()) {
    const clear = sizes.every(
      (size) => step * Math.abs(spacing.x) >= size.width + RULER_NUMBER_GAP_PX || step * Math.abs(spacing.y) >= size.height + RULER_NUMBER_GAP_PX,
    )
    if (clear || step >= 1e7) {
      return step
    }
  }
  return 1
}

function labelBox(text: string, turned: boolean, fontPx: number): { width: number; height: number } {
  const width = text.length * fontPx * MONO_ADVANCE
  return turned ? { width: fontPx, height: width } : { width, height: fontPx }
}


/** How far outside the viewport a box still counts as near it. */
const NEAR_VIEWPORT_PX = 40

// Below this bead pitch (px) a dot per bead would run together into a line, so only every 5th bead keeps its dot (ADR
// 0033).
const DOT_EVERY_BEAD_FROM_PX = 6

/** A bead's mark on a ruler: where it sits in the viewport, and what a press on it selects. */
export interface RulerDot {
  /** The part whose ruler it is, as `RuledBox.part`. */
  part?: number
  x: number
  y: number
  /** Every 5th bead: drawn bolder. */
  fifth: boolean
  /** Whether this bead already carries a number at the current Ruler step. */
  numbered: boolean
  /** Whose ruler it is, as for a number. */
  kind: RuledBox['kind']
  axis: 'row' | 'column'
  index: number
  selection: Selection
  position: number
  /** The unit direction away from the ruled box, in the viewport, and the bead pitch along the ruler in px. */
  normal: [number, number]
  pitch: number
  // Half the thickness of the band the ruler's numbers fill, across the ruler: where the dot's line sits and how far a
  // press on the ruler reaches.
  half: number
}

/** Where numbers stop on the left and the top, in viewport px, and what is taken from the right and bottom: the room
 * a number is in view in. */
interface Pin {
  left: number
  top: number
  right?: number
  bottom?: number
}

export interface RulerLayoutOptions {
  /** The numbers' size in px at zoom 1: 11, or 12 on a phone. It grows or shrinks with the zoom (`RulerScale`). */
  fontPx: number
  /** Whether the Piece areas' rulers and rectangles are drawn (the Rulers toggle). The Frame's numbers, dots and line do
   * not depend on it (ticket 1012). */
  numbers: boolean
  /** The form of the Frame's margin sheet, which its numbers hang on: only the full form has room for them and their
   * dots (MarginSheet card, ticket 0658). Full when left out. */
  sheet?: MarginForm
  /** The margin sheet's scale (`marginScale`, ticket 0698): a Frame's numbers stand on its sheet and are drawn at it in
   * place of the zoom's own rule; a Piece's keep the zoom's. Left out, the zoom's rule for both. */
  sheetScale?: number
  /** The Frame is expanded (MarginSheet card, Expand the Frame; ticket 1169): its numbers keep their size at every zoom,
   * the Ruler step always kept, never only the first and last numbers. */
  expanded?: boolean
  /** The expanded Frame's numbers' size in px (ticket 1194: it grows with the bead); the 100% ones when left out. */
  expandedFontPx?: number
  /** Where the expanded Frame's room starts on the left and top, in viewport px (ticket 1260): numbers its rows would
   * carry past there stay at it, over a header that hides the beads under them. The first and last numbers drawn are
   * those inside the room (ticket 1278). */
  pin?: Pin
  /** The Pieces to rule, when the caller holds them through a stroke (`ruledPieces`, ticket 0674); counted from the
   * beads otherwise. */
  pieces?: RuledPieces
}

/** What the rulers of one view are: what to draw, and what a point of the viewport selects. */
export interface RulerLayout {
  /** What the parts of a Piece area's rulers measure at this zoom: the numbers' size, their gap to the line and the
   * dots' radii. */
  scale: RulerScale
  /** The same for the Frame's, whose numbers stand on its margin sheet and follow the sheet's scale (ticket 0698). */
  frameScale: RulerScale
  /** Whether the Piece areas' rulers and rectangles are drawn (the Rulers toggle); the Frame's always are. */
  numbers: boolean
  /** The boxes near the viewport that carry rulers, for their lines. */
  boxes: RuledBox[]
  /** The coarsest Ruler step among the boxes: beads between numbers, 1 with none. */
  step: number
  /** Whether the current pass is marked: the margin sheet is there, not in the bare form (tickets 0682, 0685). */
  passMark: boolean
  /** The margin sheet's scale, which the current pass's mark is drawn at too (ticket 0698). */
  sheetScale: number
  /** The numbers to draw: a Piece's none while `numbers` is off, the Frame's none while its sheet has no room. */
  labels: RulerLabel[]
  // The dots to draw: the beads without a number, all of them or only every 5th below DOT_EVERY_BEAD_FROM_PX of pitch;
  // on the same terms as the numbers.
  dots: RulerDot[]
  /** The paper under the Frame's numbers held at the room's edge, drawn over the beads they run past (ticket 1260). */
  headers: Region[]
}

interface BoxLayout {
  labels: RulerLabel[]
  beads: RulerDot[]
  headers?: Region[]
  /** The Ruler step of the box's coarser ruler, in beads between numbers. */
  step: number
}

/** A grid that counts its own rows and columns where each bead lies, not by the rectangle it is laid in, whose rows and
 * columns are not its own: a Frame's lying turned (ticket 0667), or a part's of a Custom frame (ticket 1371). */
interface OwnGrid {
  /** Its first row and column, and how many it has. */
  row: number
  column: number
  rows: number
  columns: number
  turns: number
  /** The middle of one of its cells, in the viewport. */
  centre(cell: GridPosition): { x: number; y: number }
  /** Its rectangle as shown, whose sides its numbers hang from. */
  shown: Region
  /** False for a part whose columns have no ruler (a Fringe earring's top). */
  numbersColumns?: false
  /** How many rows, from its first, have a number, where not all do (`PartGrid.numberedRows`). */
  numberedRows?: number
  /** The row the numbers over a column stand over (`PartGrid.numbersOver`), and where that is not its first, the
   * rectangle as shown from that row on. */
  numbersOver?(column: number): number
  shownFrom?(row: number): Region
  /** The number of each column, where they are a Looped fringe's loop ends (ticket 1437): the same on both ends of a loop,
   * always between the loops and their top, and no row has one. */
  loopNumbers?: readonly number[]
}

// Where a turned grid's own steps lie in the rectangle it is laid in, as `turnPoint` turns them: its own column step and its own row
// step, in laid px.
const TURNED_STEPS: Record<number, [[number, number], [number, number]]> = { 0: [[1, 0], [0, 1]], 1: [[0, 1], [-1, 0]], 2: [[-1, 0], [0, -1]], 3: [[0, -1], [1, 0]] }

// Numbers and bead marks of one ruled box touching the viewport. Each number is pushed off the line by half the widest
// number's size so it stands RULER_GAP_PX clear on one line at any rotation; numbers stay upright, only column numbers
// from 100 up turn. The Ruler step is worked out once per axis.
function layBox(box: RuledBox, weave: Weave, place: { origin: { x: number; y: number }; layer: ViewLayer; size?: number; stepped?: boolean; own?: OwnGrid; pin?: Pin }, surface: SurfaceView, viewport: { width: number; height: number }, scale: RulerScale): BoxLayout {
  const { fontPx, gap } = scale
  // The box counted from the layer's first position, and where that sits in grid px (ticket 492).
  const own = place.own
  const start = own ? { row: own.row, column: own.column } : { row: box.row, column: box.column }
  const margin = fontPx * 4
  const beads: RulerDot[] = []

  const description = describeWeave(weave)
  const count = own ? { columns: own.columns, rows: own.rows } : { columns: box.columns, rows: box.rows }
  const cell = cellSizePx(weave.technique, weave.cell)
  // A bead's step across and a row's down in grid px, and where a bead's middle sits.
  const { across: beadAcross, down: rowDown } = beadStepPx(weave)
  const middle = { x: cell.width / 2, y: cell.height / 2 }
  const area = gridBox(weave, { ...start, ...count })
  const lastRow = start.row + count.rows - 1
  const lastColumn = start.column + count.columns - 1
  const bottom = area.y + area.height
  const right = area.x + area.width
  const left = area.x

  // The widest column numbers: the longest upright one (under 100) and the longest turned one.
  const lastNumber = own?.loopNumbers ? Math.max(...own.loopNumbers) : count.columns
  const columnSizes = [labelBox(String(Math.min(lastNumber, TURNED_FROM - 1)), false, fontPx)]
  if (lastNumber >= TURNED_FROM) {
    columnSizes.push(labelBox(String(lastNumber), true, fontPx))
  }
  const rowSize = labelBox(String(count.rows), false, fontPx)
  // Every number is centred on the line the dots stand on, so a 1-digit row number is as far from the beads as a
  // 2-digit one.
  const columnBand = { width: Math.max(...columnSizes.map((size) => size.width)), height: Math.max(...columnSizes.map((size) => size.height)) }
  // A turned grid's own steps on screen: along its own axes, the way its surface lies them, by what a bead step is there.
  const ownSteps = own && (() => {
    const [column, row] = TURNED_STEPS[own.turns % 4]!.map(([x, y]) => surface.gridDirection(x, y, place.layer))
    const [a, b] = [own.centre(start), own.centre({ row: start.row, column: start.column + 2 })]
    const perGridPx = Math.hypot(b.x - a.x, b.y - a.y) / (2 * beadAcross)
    return { column: column!, row: row!, perGridPx }
  })()
  const { column: columnStepOnScreen, row: rowStepOnScreen } = ownSteps
    ? { column: { x: ownSteps.column.x * ownSteps.perGridPx * beadAcross, y: ownSteps.column.y * ownSteps.perGridPx * beadAcross }, row: { x: ownSteps.row.x * ownSteps.perGridPx * rowDown, y: ownSteps.row.y * ownSteps.perGridPx * rowDown } }
    : surface.beadStep(place.layer)
  const endsOnly = !place.stepped && surface.zoom < ENDS_ONLY_BELOW_ZOOM
  const columnStep = endsOnly ? count.columns : rulerStep(columnStepOnScreen, columnSizes)
  const rowStep = endsOnly ? count.rows : rulerStep(rowStepOnScreen, [rowSize])
  const columnPitch = Math.hypot(columnStepOnScreen.x, columnStepOnScreen.y)
  const rowPitch = Math.hypot(rowStepOnScreen.x, rowStepOnScreen.y)

  // A step outward from a side, from the layer's own px (`size` grid px each, its Bead's, ticket 0665) and then once
  // turned.
  const size = place.size ?? 1
  /** Where a side of the box points on screen. A turned grid's own sides are its own axes' steps. */
  const directionOf = (normal: [number, number]) => {
    if (!ownSteps) return surface.gridDirection(normal[0], normal[1], place.layer)
    return { x: normal[0] * ownSteps.column.x + normal[1] * ownSteps.row.x, y: normal[0] * ownSteps.column.y + normal[1] * ownSteps.row.y }
  }
  const outward = (gridX: number, gridY: number, normal: [number, number], bead: GridPosition) => {
    const { x: nx, y: ny } = directionOf(normal)
    if (own) {
      // Level with the bead's middle, out on the box's side: one straight line however the beads are staggered
      // (ticket 1248).
      const middleOf = own.centre(bead)
      const shown = (normal[1] < 0 && bead.row !== own.row && own.shownFrom?.(bead.row)) || own.shown
      const edgeX = nx > 0 ? shown.x + shown.width : shown.x
      const edgeY = ny > 0 ? shown.y + shown.height : shown.y
      const out = Math.abs(nx) > Math.abs(ny) ? (edgeX - middleOf.x) / nx : (edgeY - middleOf.y) / ny
      return { x: middleOf.x + nx * out, y: middleOf.y + ny * out, nx, ny }
    }
    const { x, y } = surface.gridToPoint(place.origin.x + gridX * size, place.origin.y + gridY * size, place.layer)
    return { x, y, nx, ny }
  }
  // A ruler counts left to right or top to bottom as seen (ticket 1165): from its far end where a turned Canvas shows
  // the box's own columns or rows running the other way, a step along them pointing left or up (a quarter turn's unit).
  const backwards = ({ x, y }: { x: number; y: number }) => x + y < 0
  const fromEnd = { column: backwards(directionOf([1, 0])), row: backwards(directionOf([0, 1])) }
  const seen = (label: { x: number; y: number; width: number; height: number }) =>
    label.x + label.width / 2 > -margin && label.x - label.width / 2 < viewport.width + margin && label.y + label.height / 2 > -margin && label.y - label.height / 2 < viewport.height + margin
  const dotSeen = (spot: { x: number; y: number }) => spot.x > -margin && spot.x < viewport.width + margin && spot.y > -margin && spot.y < viewport.height + margin

  // How far each header reaches: set by the first number held at the room's edge.
  const held = { left: 0, top: 0 }
  /** The numbers and dots of a side that runs across the screen: the top, or under a Looped fringe turned half round. */
  const onTop = new Set<object>()
  /** A number's or dot's place, held at the room's left or top edge where its side runs past it (ticket 1260). */
  const pinned = <T extends { x: number; y: number }>(spot: T, nx: number, ny: number, size: { width: number; height: number }): T => {
    const pin = place.pin
    if (!pin) return spot
    const top = -ny > Math.abs(nx)
    const least = (top ? pin.top : pin.left) + gap + (top ? size.height : size.width) / 2
    if ((top ? spot.y : spot.x) >= least) return spot
    if (top) held.top = Math.max(held.top, least + size.height / 2 + gap)
    else if (-nx >= Math.abs(ny)) held.left = Math.max(held.left, least + size.width / 2 + gap)
    else return spot
    return top ? { ...spot, y: least } : { ...spot, x: least }
  }

  /** Every bead's number near the viewport, drawn or not, and the Ruler step along it. */
  const candidates: Record<'row' | 'column', { number: number; label: RulerLabel }[]> = { row: [], column: [] }
  const stepOf = { row: rowStep, column: columnStep }

  /** One bead of a ruler: where its number would stand, and its mark. */
  const along = (
    axis: 'row' | 'column',
    index: number,
    gridX: number,
    gridY: number,
    normal: [number, number],
    selection: Selection,
    position: number,
    bead: GridPosition,
  ) => {
    const column = axis === 'column'
    const number = own?.loopNumbers?.[index] ?? (fromEnd[axis] ? (column ? count.columns : count.rows) - index : index + 1)
    const text = String(number)
    const turned = column && number >= TURNED_FROM
    const band = column ? columnBand : rowSize
    const half = column ? columnBand.height / 2 : rowSize.width / 2
    // Below the zoom where only the end numbers are drawn the dots hug the line, as there is no row of numbers for them
    // to line up with (ticket 378); above it they stand no further out than a 2-digit number's half, so a turned
    // 3-digit number or a wide row number does not push them off the line (ticket 377).
    const dotHalf = endsOnly ? scale.dotRadius : Math.min(half, fontPx * DOT_BAND_HALF_MAX)
    const { x, y, nx, ny } = outward(gridX, gridY, normal, bead)

    const dotAway = box.outset + gap + dotHalf
    // Unlike in `pinned`, a side facing down counts: its numbers run across the screen too, but are held at no edge.
    const top = Math.abs(ny) > Math.abs(nx)
    const dot = pinned({ x: x + nx * dotAway, y: y + ny * dotAway }, nx, ny, band)
    if (dotSeen(dot)) {
      const mark = { ...dot, fifth: number % 5 === 0, numbered: false, kind: box.kind, axis, index, selection, position, normal: [nx, ny] as [number, number], pitch: column ? columnPitch : rowPitch, half: dotHalf }
      if (top) onTop.add(mark)
      beads.push(mark)
    }
    const numberBox = labelBox(text, turned, fontPx)
    const reach = gap + (Math.abs(nx) * (column ? band.width : rowSize.width) + Math.abs(ny) * (column ? band.height : rowSize.height)) / 2
    const spot = pinned({ x: x + nx * (box.outset + reach), y: y + ny * (box.outset + reach), ...numberBox }, nx, ny, column ? columnBand : rowSize)
    if (seen(spot)) {
      const label = { text, ...spot, turned, fifth: number % 5 === 0, kind: box.kind, axis, index, selection, position, ...(box.part === undefined ? {} : { part: box.part }) }
      if (top) onTop.add(label)
      candidates[axis].push({ number, label })
    }
  }

  // A row of numbers stands over the beads of the row it runs along, shifted with them.
  const columnsAt = (alongRow: number, gridY: number, normal: [number, number]) => {
    for (let index = 0; index < count.columns; index += 1) {
      const gridX = area.x + description.rowOffset(alongRow, cell.width) + index * beadAcross + middle.x
      const marked = { top: start.row, left: (box.part ?? 0) + start.column + index, rows: count.rows, columns: 1, layer: box.layer }
      const over = (normal[1] < 0 && own?.numbersOver?.(start.column + index)) || alongRow
      along('column', index, gridX, gridY, normal, marked, start.column + index, { row: over, column: start.column + index })
    }
  }
  // A column of numbers stands beside the beads of the column it runs along, shifted with them (ticket 0734).
  const rowsAt = (alongColumn: number, gridX: number, normal: [number, number]) => {
    for (let index = 0; index < (own?.numberedRows ?? count.rows); index += 1) {
      const gridY = area.y + description.columnOffset(alongColumn, cell.height) + index * rowDown + middle.y
      const first = start.row + index
      const marked = { top: first, left: (box.part ?? 0) + start.column, rows: 1, columns: count.columns, layer: box.layer }
      along('row', index, gridX, gridY, normal, marked, first, { row: first, column: alongColumn })
    }
  }

  // Every box's rulers stand along its left and its top as seen, whichever way the Canvas or the Frame is turned
  // (ticket 1170): the sides whose outward step points more left than up or down, or more up than across.
  const side = (normal: [number, number], lay: () => void) => {
    const { x, y } = directionOf(normal)
    if (-x > Math.abs(y) || -y > Math.abs(x)) lay()
  }
  if (own?.loopNumbers) {
    columnsAt(start.row, area.y, [0, -1])
  } else {
    if (own?.numbersColumns !== false) side([0, -1], () => columnsAt(start.row, area.y, [0, -1]))
    side([-1, 0], () => rowsAt(start.column, left, [-1, 0]))
    if (own?.numbersColumns !== false) side([0, 1], () => columnsAt(lastRow, bottom, [0, 1]))
    side([1, 0], () => rowsAt(lastColumn, right, [1, 0]))
  }
  const headers: Region[] = []
  if (held.top) headers.push({ x: 0, y: 0, width: viewport.width, height: held.top })
  if (held.left) headers.push({ x: 0, y: 0, width: held.left, height: viewport.height })
  // A number carried under the other side's header is hidden there, not drawn over it.
  const shown = <T extends { x: number; y: number }>(item: T) => !headers.length || (onTop.has(item) ? item.x >= held.left : item.y >= held.top)
  // The room a number is in view in: the viewport, less what covers its sides and the headers. An unmeasured viewport
  // has no edge.
  const edge = Number.isFinite(viewport.width) ? 0 : -Infinity
  const room = {
    left: Math.max(edge, held.left || edge, place.pin?.left ?? edge),
    top: Math.max(edge, held.top || edge, place.pin?.top ?? edge),
    right: viewport.width - (place.pin?.right ?? 0),
    bottom: viewport.height - (place.pin?.bottom ?? 0),
  }
  const inView = (label: RulerLabel) =>
    onTop.has(label)
      ? label.x - label.width / 2 >= room.left && label.x + label.width / 2 <= room.right
      : label.y - label.height / 2 >= room.top && label.y + label.height / 2 <= room.bottom
  const numbersOf = own?.loopNumbers ? loopNumbers : rulerNumbers
  const labels = (['column', 'row'] as const).flatMap((axis) => numbersOf(candidates[axis].filter(({ label }) => shown(label)), stepOf[axis], inView))
  const drawn = new Set(labels.map((label) => `${label.axis}:${label.index}`))
  const marks = beads.filter(shown).map((bead) => ({ ...bead, numbered: drawn.has(`${bead.axis}:${bead.index}`) }))
  return { labels, beads: marks, headers, step: Math.max(columnStep, rowStep) }
}

/** Whether two numbers of one ruler stand clear of each other. */
const clearOf = (a: RulerLabel, b: RulerLabel) =>
  Math.abs(a.x - b.x) >= (a.width + b.width) / 2 + RULER_NUMBER_GAP_PX || Math.abs(a.y - b.y) >= (a.height + b.height) / 2 + RULER_NUMBER_GAP_PX

/** The numbers of one ruler to draw (Rulers card, ticket 1278): the last and the first in view whatever the Ruler step
 * (the first giving way where the two would touch), then each the step reaches that stands clear of them. */
function rulerNumbers(candidates: readonly { number: number; label: RulerLabel }[], step: number, inView: (label: RulerLabel) => boolean): RulerLabel[] {
  const viewed = candidates.filter(({ label }) => inView(label)).sort((a, b) => a.number - b.number)
  const first = viewed[0]
  const last = viewed.at(-1)
  const ends = last ? [last, ...(first !== last && clearOf(first!.label, last.label) ? [first!] : [])] : []
  const fits = ({ number, label }: (typeof candidates)[number]) =>
    ends.every((end) => clearOf(label, end.label)) && !(step > 1 && last && Math.abs(last.number - number) <= NEAR_LAST_BEADS)
  return candidates.filter((candidate) => ends.includes(candidate) || (candidate.number % step === 0 && fits(candidate))).map(({ label }) => label)
}

/** The numbers of a Looped fringe's loops to draw (ticket 1437): `rulerNumbers`' choice, the same at both ends of a loop,
 * and none whose two ends lie too near to read apart, as the innermost loops' may. */
function loopNumbers(candidates: readonly { number: number; label: RulerLabel }[], step: number, inView: (label: RulerLabel) => boolean): RulerLabel[] {
  const apart = candidates.filter((end) => candidates.every((other) => other === end || other.number !== end.number || clearOf(other.label, end.label)))
  const seen = [...apart.filter(({ label }) => inView(label)), ...apart.filter(({ label }) => !inView(label))]
  const oneEnd = seen.filter((end, index) => seen.findIndex(({ number }) => number === end.number) === index)
  const numbers = new Set(rulerNumbers(oneEnd, step, inView).map(({ text }) => text))
  return apart.map(({ label }) => label).filter(({ text }) => numbers.has(text))
}

// The rulers of one Canvas view (`surface` must be one); drawing and picking read this one value. A 0 by 0 viewport has
// no edge to cut at.
export function rulerLayout(project: RuledProject, surface: SurfaceView, { fontPx, numbers, sheet = 'full', sheetScale, expanded = false, expandedFontPx, pin, pieces: given }: RulerLayoutOptions, ref: FrameRef): RulerLayout {
  const pieces = given ?? ruledPieces(undefined, project, { numbers, stroking: false })
  const measured = surface.viewport.width > 0 && surface.viewport.height > 0
  const viewport = measured ? surface.viewport : { width: Infinity, height: Infinity }
  const scale = rulerScale(surface.zoom, fontPx)
  // The Frame's numbers stand on its sheet, and grow and shrink with it (ticket 0698); expanded, the sheet is at 1 and
  // they keep their size, their gap too, whatever the zoom (tickets 1169, 1194).
  const atFull = rulerScale(1, fontPx)
  const frameScale = expanded ? { ...scale, fontPx: expandedFontPx ?? atFull.fontPx, gap: atFull.gap } : sheetScale !== undefined ? { ...scale, fontPx: fontPx * sheetScale } : scale
  const scaleOf = (kind: RuledBox['kind']) => (kind === 'frame' ? frameScale : scale)
  const reachOf = (kind: RuledBox['kind']) => scaleOf(kind).fontPx * 4 + scale.frameOutset + NEAR_VIEWPORT_PX
  const { all: parts = [], loops = [] } = partsOf(project, ref) ?? {}
  const boxes = [...partBoxes(parts, ref), ...loopBoxes(loops, surface, ref, frameBeadScale(project, ref)), ...ruledBoxes(project, scale, pieces, ref)].filter((box) => {
    const shown = shownBox(surface, box)
    const reach = reachOf(box.kind)
    return shown.x + shown.width > -reach && shown.x < viewport.width + reach && shown.y + shown.height > -reach && shown.y < viewport.height + reach
  })
  const frame = frameById(project, ref)
  const turnedOwn = frame && turnedGrid(frame) ? { row: 0, column: 0, rows: frame.rows, columns: frame.columns, turns: frame.quarterTurns! } : undefined
  // Which parts reach the Frame's left and top as seen: only their numbers are held at an expanded room's edge, and no
  // other part's is drawn over the paper under those.
  const partShown = new Map(boxes.filter((box) => box.part !== undefined).map((box) => [box.part, shownBox(surface, box)]))
  const reaches = (part: number, side: 'x' | 'y') => partShown.get(part)![side] - Math.min(...[...partShown.values()].map((shown) => shown[side])) < (CELL_SIZE_PX * surface.zoom) / 2
  const whole = frame && parts.length ? surface.laidBox({ ...laidRect({ ...frame, cell: frameWeave(project, ref).cell }), row: 0, column: 0 }, ref) : undefined
  const partPlace = (box: RuledBox) => {
    const part = parts.find(({ base }) => base === box.part)!
    const centre = ({ row, column }: GridPosition) => {
      const cell = surface.beadBox({ row, column: column + part.base, rows: 1, columns: 1 }, ref)
      return { x: cell.x + cell.width / 2, y: cell.y + cell.height / 2 }
    }
    // A side of the Frame's own hangs its numbers where a plain Frame's line would stand, off its rectangle.
    const shown = { ...partShown.get(part.base)! }
    for (const [side, length] of [['x', 'width'], ['y', 'height']] as const) {
      if (!whole || !reaches(part.base, side)) continue
      const edge = Math.min(shown[side], whole[side] - frameScale.frameOutset)
      shown[length] += shown[side] - edge
      shown[side] = edge
    }
    const shownFrom = (row: number) => partShownFrom(surface, box, row)
    const own: OwnGrid = { ...part.span, turns: part.turns, centre, shown, numberedRows: part.numberedRows, numbersOver: part.numbersOver, shownFrom, ...(part.strands ? {} : { numbersColumns: false }) }
    const held = pin && { ...pin, left: reaches(part.base, 'x') ? pin.left : -Infinity, top: reaches(part.base, 'y') ? pin.top : -Infinity }
    return { weave: part.weave, own, pin: held }
  }
  // The loops' numbers stand off the Frame's sides, so none is held at an expanded room's edge.
  const loopPlace = (box: RuledBox, { ends, shown }: RuledLoops) => {
    const own: OwnGrid = { row: 0, column: 0, rows: 1, columns: ends.length, turns: frame!.quarterTurns ?? 0, centre: ({ column }) => ends[column]!, shown, loopNumbers: ends.map(({ number }) => number) }
    return { weave: loops.find(({ base }) => base === box.part)!.weave, own, pin: pin && { ...pin, left: -Infinity, top: -Infinity } }
  }
  const laid = boxes.map((box) => {
    const held = pin ? { pin } : {}
    if (box.kind === 'piece') return { box, ...layBox(box, canvasWeave(project), { origin: { x: 0, y: 0 }, layer: 'canvas' }, surface, viewport, scale) }
    const frameAt = { origin: { x: 0, y: 0 }, layer: ref, size: frameBeadScale(project, ref), stepped: expanded }
    if (box.part !== undefined) {
      const { weave, own, pin: partPin } = box.loops ? loopPlace(box, box.loops) : partPlace(box)
      return { box, ...layBox(box, weave, { ...frameAt, own, ...(partPin ? { pin: partPin } : {}) }, surface, viewport, frameScale) }
    }
    const own = turnedOwn && { ...turnedOwn, centre: (cell: GridPosition) => surface.beadToPoint(cell, ref), shown: surface.laidBox(box, box.layer) }
    return { box, ...layBox(box, frameWeave(project, ref), { ...frameAt, ...held, ...(own ? { own } : {}) }, surface, viewport, frameScale) }
  })
  const headers = laid.flatMap((each) => each.headers ?? [])
  const underHeader = ({ part, x, y }: { part?: number; x: number; y: number }) =>
    part !== undefined && headers.some((header) => (header.width === viewport.width ? y < header.height && !reaches(part, 'y') : x < header.width && !reaches(part, 'x')))
  // A Frame's numbers need the room of its sheet's full form; a Piece's follow the Rulers toggle.
  const numbered = laid.filter(({ box }) => (box.kind === 'frame' ? expanded || sheet === 'full' : numbers))
  const everyLabel = numbered.flatMap((each) => each.labels).filter((label) => !underHeader(label))
  const everyBead = numbered.flatMap((each) => each.beads.map((bead) => ({ ...bead, ...(each.box.part === undefined ? {} : { part: each.box.part }) }))).filter((bead) => !underHeader(bead))

  return {
    scale,
    frameScale,
    numbers,
    boxes,
    step: Math.max(1, ...laid.map((box) => box.step)),
    passMark: expanded || sheet !== 'bare',
    sheetScale: expanded ? (expandedFontPx ?? fontPx) / fontPx : (sheetScale ?? 1),
    labels: everyLabel,
    dots: everyBead.filter((dot) => !dot.numbered && (dot.fifth || dot.pitch >= DOT_EVERY_BEAD_FROM_PX)),
    headers,
  }
}

/** How thick the Frame's numbers stand on the left and on the top as seen, at `fontPx` (ticket 1169): the slim sheet of
 * an expanded Frame is as wide there as they are. A Frame seen turned a quarter (its own turn and the Table's, never
 * the Canvas's, spec 1234) numbers its columns on the left and its rows on top. None for a Custom frame but one drawn in parts, whose longest rulers count. */
export function frameNumberBands(project: RuledProject, fontPx: number, ref: FrameRef): { left: number; top: number } {
  const frame = frameById(project, ref)
  if (!frame) return { left: 0, top: 0 }
  const parts = partsOf(project, ref)?.all ?? []
  if (frameShapeOf(frame) && !parts.length) return { left: 0, top: 0 }
  const rows = parts.length ? Math.max(...parts.map(({ span }) => span.rows)) : frame.rows
  const columns = parts.length ? Math.max(...parts.map(({ span, strands }) => (strands ? span.columns : 0))) : frame.columns
  const across = nearestQuarterTurn(frameAngleOf(project, ref)) % 180 !== 0
  const row = labelBox(String(rows), false, fontPx)
  const columnSizes = [labelBox(String(Math.min(columns, TURNED_FROM - 1)), false, fontPx), ...(columns >= TURNED_FROM ? [labelBox(String(columns), true, fontPx)] : [])]
  const column = { width: Math.max(...columnSizes.map((size) => size.width)), height: Math.max(...columnSizes.map((size) => size.height)) }
  return across ? { left: column.width, top: row.height } : { left: row.width, top: column.height }
}

/** The part of a ruler layout one kind of box carries (ticket 1187): the Frame's rulers lie on its own surface, the
 * Pieces' on the Canvas's. Only the Frame's mark the current pass. */
export function rulersOf(layout: RulerLayout, kind: RuledBox['kind']): RulerLayout {
  const own = <T extends { kind: RuledBox['kind'] }>(items: readonly T[]): T[] => items.filter((item) => item.kind === kind)
  return { ...layout, boxes: own(layout.boxes), labels: own(layout.labels), dots: own(layout.dots), headers: kind === 'frame' ? layout.headers : [], passMark: kind === 'frame' && layout.passMark }
}
