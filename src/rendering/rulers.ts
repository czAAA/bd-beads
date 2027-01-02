import type { Rect } from '../domain/canvas'
import { frameShapeOf, turnedGrid } from '../domain/frameShape'
import { passStartOf, type PassStart } from '../domain/passStart'
import { MARGIN_PX } from './marginSizes'
import { rowEdgePx } from './rowOutline'
import { laidRect } from '../domain/frameOrientation'
import { nearestQuarterTurn } from '../domain/canvasOrientation'
import { frameAngleOf } from '../domain/table'
import { describeWeave, type Weave } from '../domain/weave'
import type { FrameRef, GridPosition } from '../domain/grid'
import { canvasWeave, frameScale as frameBeadScale, frameWeave } from '../domain/layerWeave'
import { hasGuides, type Selection } from '../domain/selection'
import type { MarginForm } from './marginForm'
import { frameOutsetPx, rulerScale, type RulerScale } from './rulerScale'
import { NEEDLE_PX, needleCovers, needleEnd, needleRoom, needleScaleAt, SIDEWAYS_NEEDLE_SHARE, type Needle, type NumberLine } from './needle'
import { ruledPieces, type RuledPieces } from './ruledPieces'
import { CELL_SIZE_PX, cellSizePx } from './cellSize'
import { frameGeometryOf } from '../domain/frameGeometryOf'
import type { LoopPart, PartGrid, PartGrids } from '../domain/partGrid'
import { beadPitchPx, gridBox, beadStepPx, type Region, type SurfaceView, type ViewLayer } from './surfaceView'
import { type Layered, frameById, rowMarksOn } from '../domain/layerRecord'
import { frameRowOrder, rowProgressOf, rowProgressOn } from '../domain/rowProgress'
import { rowLabel, type RowMark } from '../domain/rowNumbers'

// Numbers stand on the left and the top as seen, whatever is turned. Columns count as they are seen; a Frame's rows
// count in the order woven (ticket 1508). Plain geometry in viewport px, so tests find numbers and dots as a pointer
// would (ADR 0033).

/** Between peyote's two columns of row numbers: 5px at 11px (Rulers card), as a share of the numbers' size. */
export const COLUMN_GAP_SHARE = 5 / 11
/** The same over a sheet's Frame lying sideways, where the two stand one over the other under the line of facts (ticket
 * 1558). */
const STACKED_GAP_SHARE = 1 / 11

// From this column number a ruler number is turned a quarter and read upward, so three digits take no more width than
// two.
const TURNED_FROM = 100
/** DM Mono's, as a share of its size: what a number's box is worked out from. */
const MONO_ADVANCE = 0.6
// The most half the band of numbers counts for when the dots stand on its line, as a share of the numbers' size: a
// 2-digit row number's, so only wider ones (3 digits, or turned) are held back.
const DOT_BAND_HALF_MAX = 0.6
/** Kept between two neighbouring numbers when the Ruler step is chosen (ADR 0033). */
const RULER_NUMBER_GAP_PX = 4
// Below this zoom a ruler drops the Ruler step and shows only its first and last numbers (ADR 0033).
export const ENDS_ONLY_BELOW_ZOOM = 0.5
/** Between a needle's thread and a strand's number beyond it. */
const NUMBER_CLEAR_PX = 3
/** Shorter than this a line from a number is left out. */
const NUMBER_LINE_LEAST_PX = 3

// A stepped number this close to the last one, in beads, is left out so the two never touch.
const NEAR_LAST_BEADS = 2

/** A rectangle of beads and the line round it. */
export interface RuledBox extends Rect {
  kind: 'frame' | 'piece'
  /** A Frame's box is measured on its Frame, a Piece's on the Canvas. */
  layer: ViewLayer
  /** From its beads to its line. */
  outset: number
  /** False for the box round every bead of a layer whose Pieces aren't counted yet: numbers, no line. */
  outlined?: false
  /** The part of a Custom frame whose own grid the box is, as its columns are named: each earring's top and fringe.
   * Its rows and columns are that grid's. */
  part?: number
  /** A Looped fringe's loops have no rows and columns: where they lie in the viewport. */
  loops?: RuledLoops
}

/** In the viewport: the box round them, both ends of every loop and the way from there to the top, where the numbers
 * stand. */
interface RuledLoops {
  shown: Region
  ends: readonly { number: number; column: number; x: number; y: number }[]
  up: { x: number; y: number }
}

export function shownBox(surface: SurfaceView, box: RuledBox): Region {
  if (box.loops) return box.loops.shown
  return box.part === undefined ? surface.laidBox(box, box.layer) : surface.beadBox(box, box.layer)
}

/** From one of the part's rows on: what the number over a strand hung in a diamond's notch stands off. */
function partShownFrom(surface: SurfaceView, box: RuledBox, row: number): Region {
  return shownBox(surface, { ...box, row, rows: box.row + box.rows - row })
}

export interface RulerLabel {
  text: string
  /** The centre of the number's box in viewport px, and its size; a turned number's box is already turned. */
  x: number
  y: number
  width: number
  height: number
  turned: boolean
  fifth: boolean
  /** The Frame's is drawn at its sheet's scale, a Piece area's at the zoom's. */
  kind: RuledBox['kind']
  axis: 'row' | 'column'
  /** As `RuledBox.part`. */
  part?: number
  /** Zero-based along its ruler. */
  index: number
  /** What a click on it marks out, over the whole ruled box. */
  selection: Selection
  /** In its layer (a Frame's own), for the current row and the cursor. */
  position: number
  /** On a Frame's row numbered as woven, the pass that weaves it: what the current-pass mark goes by. */
  pass?: number
}

export type RuledProject = Layered

function partsOf(project: RuledProject, ref: FrameRef): PartGrids | undefined {
  const frame = frameById(project, ref)
  return frame && frameShapeOf(frame) ? frameGeometryOf(project, ref).parts : undefined
}

/** Without a line: the numbers hang from the beads' edges. */
function partBoxes(parts: readonly PartGrid[], ref: FrameRef): RuledBox[] {
  return parts.map(({ base, span }) => ({ ...span, column: span.column + base, part: base, kind: 'frame', layer: ref, outset: 0, outlined: false }))
}

/** The loops' ends are its columns. `size` is how many times larger than the Canvas's the Frame's beads are drawn. */
function loopBoxes(loops: readonly LoopPart[], surface: SurfaceView, ref: FrameRef, size: number): RuledBox[] {
  const shown = ({ x, y }: { x: number; y: number }) => surface.gridToPoint(x * CELL_SIZE_PX * size, y * CELL_SIZE_PX * size, ref)
  return loops.map(({ base, box, ends, up }) => {
    const [from, to] = [shown(box), shown({ x: box.x + box.width, y: box.y + box.height })]
    const region = { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), width: Math.abs(to.x - from.x), height: Math.abs(to.y - from.y) }
    const ruled = { shown: region, ends: ends.map(({ number, column, at }) => ({ number, column, ...shown(at) })), up: surface.gridDirection(up.x, up.y, ref) }
    return { row: 0, column: base, rows: 1, columns: ends.length, part: base, loops: ruled, kind: 'frame', layer: ref, outset: 0, outlined: false }
  })
}

// The Frame as it lies, then every Piece area of more than 4 beads near the viewport, with the Rulers on. A Custom
// frame has none of its own (its beads lie in rounds); one drawn in parts has one a part (`partBoxes`).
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

/** 1, then 5, 10, 50, 100, 500... (ADR 0033). */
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

// The smallest step that keeps each number clear of the next along its own axis (ADR 0033).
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


/** A Frame's rows, or an earring's top's, as their ruler numbers them (ticket 1508): by the order woven, not by where
 * they lie. */
interface RowNumbering {
  marks(row: number): readonly RowMark[]
  /** Peyote's two halves of a line, each with its own number, in two columns: a column of each. */
  halves?: readonly [number, number]
  /** The highest number. */
  widest: number
  /** The passes whose numbers are drawn whatever the Ruler step. */
  forced: ReadonlySet<number>
}

/** The room a ruler's row numbers take: one column of `size`, or peyote's two, `gap` apart. */
function rowBand(widest: number, two: boolean, fontPx: number): { size: { width: number; height: number }; gap: number; band: { width: number; height: number } } {
  const size = labelBox(String(widest), false, fontPx)
  if (!two) return { size, gap: 0, band: size }
  const gap = fontPx * COLUMN_GAP_SHARE
  // The first line's "1&2" spans both.
  const column = { width: Math.max(size.width, (labelBox('1&2', false, fontPx).width - gap) / 2), height: size.height }
  return { size: column, gap, band: { width: column.width * 2 + gap, height: column.height * 2 + gap } }
}

/** Outside the viewport, where a box still counts as near it. */
const NEAR_VIEWPORT_PX = 40

// Below this bead pitch (px) a dot per bead would run together into a line, so only every 5th bead keeps its dot (ADR
// 0033).
const DOT_EVERY_BEAD_FROM_PX = 6

export interface RulerDot {
  /** As `RuledBox.part`. */
  part?: number
  x: number
  y: number
  fifth: boolean
  /** At the current Ruler step. */
  numbered: boolean
  kind: RuledBox['kind']
  axis: 'row' | 'column'
  index: number
  selection: Selection
  position: number
  /** The unit direction away from the ruled box, in the viewport, and the bead pitch along the ruler in px. */
  normal: [number, number]
  pitch: number
  // Half the thickness of the band of numbers, across the ruler: where the dot's line sits and how far a press on the
  // ruler reaches.
  half: number
}

/** Where numbers stop on the left and the top, in viewport px, and what is taken from the right and bottom. */
interface Pin {
  left: number
  top: number
  right?: number
  bottom?: number
}

export interface RulerLayoutOptions {
  /** In px at zoom 1: 11, or 12 on a phone. It grows or shrinks with the zoom (`RulerScale`). */
  fontPx: number
  /** The Rulers toggle: the Piece areas' rulers and rectangles. The Frame's numbers, dots and line do not depend on
   * it. */
  numbers: boolean
  /** Only the full form has room for the Frame's numbers and their dots. Full when left out. */
  sheet?: MarginForm
  /** `marginScale`: a Frame's numbers are drawn at it in place of the zoom's own rule; a Piece's keep the zoom's.
   * Left out, the zoom's rule for both. */
  sheetScale?: number
  /** The expanded Frame's numbers keep their size at every zoom, the Ruler step always kept, never only the first
   * and last numbers. */
  expanded?: boolean
  /** In px; the 100% size when left out. */
  expandedFontPx?: number
  /** False where no needle stands and no number makes room for one: the Homepage's cuff. */
  needle?: false
  /** On a tablet's expanded sheet, whose needle follows the bead. */
  needleByBead?: boolean
  /** Where the expanded Frame's room starts on the left and top, in viewport px: numbers its rows would carry past
   * there stay at it, over a header that hides the beads under them. The first and last numbers drawn are those
   * inside the room. */
  pin?: Pin
  /** When the caller holds them through a stroke (`ruledPieces`); counted from the beads otherwise. */
  pieces?: RuledPieces
}

export interface RulerLayout {
  /** For a Piece area's rulers, at this zoom. */
  scale: RulerScale
  /** For the Frame's, whose numbers follow its margin sheet's scale. */
  frameScale: RulerScale
  /** The Rulers toggle: the Piece areas' rulers and rectangles; the Frame's are always drawn. */
  numbers: boolean
  /** Near the viewport. */
  boxes: RuledBox[]
  /** The coarsest among the boxes: beads between numbers, 1 with none. */
  step: number
  /** Whether the current pass is marked: not on the bare form. */
  passMark: boolean
  /** The current pass's mark is drawn at it too. */
  sheetScale: number
  /** A Piece's none while `numbers` is off, the Frame's none while its sheet has no room. */
  labels: RulerLabel[]
  // The beads without a number, all of them or only every 5th below DOT_EVERY_BEAD_FROM_PX of pitch; on the same terms
  // as the numbers.
  dots: RulerDot[]
  /** The paper under the Frame's numbers held at the room's edge, drawn over the beads they run past. */
  headers: Region[]
  /** At the current row's first bead (ticket 1512); none where the pass mark is not, nor once every pass is done. */
  needle?: Needle
  numberLines: NumberLine[]
}

interface BoxLayout {
  labels: RulerLabel[]
  beads: RulerDot[]
  headers?: Region[]
  /** Of the box's coarser ruler, in beads between numbers. */
  step: number
}

/** A grid that counts its own rows and columns where each bead lies, not by the rectangle it is laid in: a Frame's
 * lying turned, or a part's of a Custom frame. */
interface OwnGrid {
  /** Its first row and column, and how many it has. */
  row: number
  column: number
  rows: number
  columns: number
  turns: number
  /** The middle of the cell, in the viewport. */
  centre(cell: GridPosition): { x: number; y: number }
  /** Its rectangle as shown, whose sides its numbers hang from. */
  shown: Region
  /** False for a part whose columns have no ruler (a Fringe earring's top). */
  numbersColumns?: false
  /** From its first, where not all have a number (`PartGrid.numberedRows`). */
  numberedRows?: number
  /** The row the numbers over a column stand over (`PartGrid.numbersOver`), and where that is not its first, the
   * rectangle as shown from that row on. */
  numbersOver?(column: number): number
  shownFrom?(row: number): Region
  /** The number of each column of a Looped fringe's loop ends: the same on both ends of a loop, always between the
   * loops and their top, and no row has one. */
  loopNumbers?: readonly number[]
}

// As `turnPoint` turns them: a turned grid's own column step and its own row step, in laid px, by quarter turns.
const TURNED_STEPS: Record<number, [[number, number], [number, number]]> = { 0: [[1, 0], [0, 1]], 1: [[0, 1], [-1, 0]], 2: [[-1, 0], [0, -1]], 3: [[0, -1], [1, 0]] }

// Each number is pushed off the line by half the widest number's size so it stands RULER_GAP_PX clear on one line at
// any rotation; numbers stay upright, only column numbers from 100 up turn. The Ruler step is worked out once per axis.
function layBox(box: RuledBox, weave: Weave, place: { origin: { x: number; y: number }; layer: ViewLayer; size?: number; stepped?: boolean; own?: OwnGrid; rows?: RowNumbering; pin?: Pin; room?: number }, surface: SurfaceView, viewport: { width: number; height: number }, scale: RulerScale): BoxLayout {
  const { fontPx, gap } = scale
  // Counted from the layer's first position, and where that sits in grid px.
  const own = place.own
  const start = own ? { row: own.row, column: own.column } : { row: box.row, column: box.column }
  const margin = fontPx * 4
  const beads: RulerDot[] = []

  const description = describeWeave(weave)
  const count = own ? { columns: own.columns, rows: own.rows } : { columns: box.columns, rows: box.rows }
  const cell = cellSizePx(weave.technique, weave.cell)
  // In grid px, and where a bead's middle sits.
  const { across: beadAcross, down: rowDown } = beadStepPx(weave)
  const middle = { x: cell.width / 2, y: cell.height / 2 }
  const area = gridBox(weave, { ...start, ...count })
  const lastRow = start.row + count.rows - 1
  const lastColumn = start.column + count.columns - 1
  const bottom = area.y + area.height
  const right = area.x + area.width
  const left = area.x

  // The longest upright number (under 100) and the longest turned one.
  const lastNumber = own?.loopNumbers ? Math.max(...own.loopNumbers) : count.columns
  const columnSizes = [labelBox(String(Math.min(lastNumber, TURNED_FROM - 1)), false, fontPx)]
  if (lastNumber >= TURNED_FROM) {
    columnSizes.push(labelBox(String(lastNumber), true, fontPx))
  }
  const numbering = place.rows
  const halves = numbering?.halves
  const { size: rowSize, gap: columnGap, band: rowsBand } = rowBand(numbering?.widest ?? count.rows, !!halves, fontPx)
  // Every number is centred on the line the dots stand on, so a 1-digit row number is as far from the beads as a
  // 2-digit one.
  const columnBand = { width: Math.max(...columnSizes.map((size) => size.width)), height: Math.max(...columnSizes.map((size) => size.height)) }
  // Along a turned grid's own axes, the way its surface lies them, by what a bead step is there.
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

  // From the layer's own px (`size` grid px each, its Bead's) and then once turned.
  const size = place.size ?? 1
  /** On screen. A turned grid's own sides are its own axes' steps. */
  const directionOf = (normal: [number, number]) => {
    if (!ownSteps) return surface.gridDirection(normal[0], normal[1], place.layer)
    return { x: normal[0] * ownSteps.column.x + normal[1] * ownSteps.row.x, y: normal[0] * ownSteps.column.y + normal[1] * ownSteps.row.y }
  }
  const outward = (gridX: number, gridY: number, normal: [number, number], bead: GridPosition) => {
    const { x: nx, y: ny } = directionOf(normal)
    if (own) {
      // Level with the bead's middle, out on the box's side: one straight line however the beads are staggered.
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
  // A ruler counts left to right or top to bottom as seen: from its far end where a turned Canvas shows the box's own
  // columns or rows running the other way, a step along them pointing left or up (a quarter turn's unit).
  const backwards = ({ x, y }: { x: number; y: number }) => x + y < 0
  const fromEnd = { column: backwards(directionOf([1, 0])), row: backwards(directionOf([0, 1])) }
  const seen = (label: { x: number; y: number; width: number; height: number }) =>
    label.x + label.width / 2 > -margin && label.x - label.width / 2 < viewport.width + margin && label.y + label.height / 2 > -margin && label.y - label.height / 2 < viewport.height + margin
  const dotSeen = (spot: { x: number; y: number }) => spot.x > -margin && spot.x < viewport.width + margin && spot.y > -margin && spot.y < viewport.height + margin

  // Set by the first number held at the room's edge.
  const held = { left: 0, top: 0 }
  /** Of a side that runs across the screen: the top, or under a Looped fringe turned half round. */
  const onTop = new Set<object>()
  /** Held at the room's left or top edge where its side runs past it. */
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

  /** Near the viewport, drawn or not. */
  const candidates: Record<'row' | 'column', Numbered[]> = { row: [], column: [] }
  const stepOf = { row: rowStep, column: columnStep }

  /** `woven` where the row is numbered as woven: its marks, and where a column of the row's beads is level. */
  const along = (
    axis: 'row' | 'column',
    index: number,
    gridX: number,
    gridY: number,
    normal: [number, number],
    selection: Selection,
    position: number,
    bead: GridPosition,
    woven?: { marks: readonly RowMark[]; level: (column: number) => { gridY: number; bead: GridPosition } },
  ) => {
    const column = axis === 'column'
    const counted = own?.loopNumbers?.[index] ?? (fromEnd[axis] ? (column ? count.columns : count.rows) - index : index + 1)
    // The Ruler step and every 5th count whole rows: peyote's two numbers are one line's.
    const number = !woven ? counted : woven.marks.length === 0 ? undefined : halves ? Math.ceil(woven.marks.at(-1)!.last / 2) : woven.marks[0]!.first
    const fifth = number !== undefined && number % 5 === 0
    const turned = column && counted >= TURNED_FROM
    const band = column ? columnBand : rowsBand
    const half = column ? columnBand.height / 2 : rowSize.width / 2
    // Where only the end numbers are drawn the dots hug the line, as there is no row of numbers for them to line up
    // with; above that zoom they stand no further out than a 2-digit number's half, so a turned 3-digit number or a
    // wide row number does not push them off the line.
    const dotHalf = endsOnly ? scale.dotRadius : Math.min(half, fontPx * DOT_BAND_HALF_MAX)
    const base = outward(gridX, gridY, normal, bead)
    const { x, y, nx, ny } = base

    // Unlike in `pinned`, a side facing down counts: its numbers run across the screen too, but are held at no edge.
    const top = Math.abs(ny) > Math.abs(nx)
    // Row numbers and their dots stand off by the needle's room (ticket 1512). Over a sheet's Frame lying sideways
    // there is none: its tools are there. The expanded sheet (`stepped`) is fitted with it.
    const room = column || (top && !place.stepped) ? 0 : (place.room ?? 0)
    const dotAway = box.outset + gap + room + dotHalf
    const dot = pinned({ x: x + nx * dotAway, y: y + ny * dotAway }, nx, ny, column ? columnBand : rowSize)
    if (dotSeen(dot)) {
      const mark = { ...dot, fifth, numbered: false, kind: box.kind, axis, index, selection, position, normal: [nx, ny] as [number, number], pitch: column ? columnPitch : rowPitch, half: dotHalf }
      if (top) onTop.add(mark)
      beads.push(mark)
    }
    if (number === undefined) return

    /** A size's extent from the line outward. */
    const outwardExtent = (size: { width: number; height: number }) => Math.abs(nx) * size.width + Math.abs(ny) * size.height
    const stacked = top && halves && !place.stepped
    const halvesGap = stacked ? fontPx * STACKED_GAP_SHARE : columnGap
    const reach = gap + room + (outwardExtent(band) - (stacked && !column ? columnGap - halvesGap : 0)) / 2
    // The band's middle, the whole of it held at an expanded room's edge.
    const middleOfBand = pinned({ x: x + nx * (box.outset + reach), y: y + ny * (box.outset + reach) }, nx, ny, band)
    const written = (text: string, size: { width: number; height: number }, level: { x: number; y: number }, out: number, pass?: number) => {
      // Level with its own beads, `out` from the band's middle.
      const spot = { x: middleOfBand.x + level.x - x + nx * out, y: middleOfBand.y + level.y - y + ny * out, ...size }
      if (!seen(spot)) return []
      const label: RulerLabel = { text, ...spot, turned, fifth, kind: box.kind, axis, index, selection, position, ...(box.part === undefined ? {} : { part: box.part }), ...(pass === undefined ? {} : { pass }) }
      if (top) onTop.add(label)
      return [label]
    }
    const labels = woven
      ? woven.marks.flatMap((mark) => {
          const text = rowLabel(mark)
          const size = labelBox(text, false, fontPx)
          // Its own half's beads, or between the two halves'.
          const columns = mark.column !== undefined ? [mark.column] : halves
          const points = (columns ?? []).map((each) => {
            const at = woven.level(each)
            return outward(gridX, at.gridY, normal, at.bead)
          })
          const level = points.length ? { x: points.reduce((sum, p) => sum + p.x, 0) / points.length, y: points.reduce((sum, p) => sum + p.y, 0) / points.length } : base
          if (!halves) return written(text, size, level, 0, mark.pass)
          // Even rows in the inner column, odd in the outer; "1&2" from the inner one's near side.
          const columnExtent = outwardExtent(rowSize)
          const inner = -(columnExtent + halvesGap) / 2
          const out = mark.first !== mark.last ? inner + (outwardExtent(size) - columnExtent) / 2 : mark.last % 2 === 0 ? inner : -inner
          return written(text, size, level, out, mark.pass)
        })
      : written(String(counted), labelBox(String(counted), turned, fontPx), base, 0)
    // Half the columns' own gap, which shrinks with the sheet, so neither column's number takes the other's away.
    if (labels.length) candidates[axis].push({ number, labels, ...(halves ? { gap: Math.min(RULER_NUMBER_GAP_PX, halvesGap / 2) } : {}), ...(woven?.marks.some(({ pass }) => numbering!.forced.has(pass)) ? { forced: true } : {}) })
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
  // A column of numbers stands beside the beads of the column it runs along, shifted with them.
  const rowsAt = (alongColumn: number, gridX: number, normal: [number, number]) => {
    for (let index = 0; index < (own?.numberedRows ?? count.rows); index += 1) {
      const first = start.row + index
      const level = (column: number) => ({ gridY: area.y + description.columnOffset(column, cell.height) + index * rowDown + middle.y, bead: { row: first, column } })
      const marked = { top: first, left: (box.part ?? 0) + start.column, rows: 1, columns: count.columns, layer: box.layer }
      const { gridY, bead } = level(alongColumn)
      along('row', index, gridX, gridY, normal, marked, first, bead, numbering && { marks: numbering.marks(first), level })
    }
  }

  // On the left and the top as seen, whichever way the Canvas or the Frame is turned: the sides whose outward step
  // points more left than up or down, or more up than across.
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
  // The viewport, less what covers its sides and the headers. An unmeasured viewport has no edge.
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
  const uncovered = (all: readonly Numbered[]) => all.map((each) => ({ ...each, labels: each.labels.filter(shown) })).filter((each) => each.labels.length > 0)
  const labels = (['column', 'row'] as const).flatMap((axis) => numbersOf(uncovered(candidates[axis]), stepOf[axis], inView))
  const drawn = new Set(labels.map((label) => `${label.axis}:${label.index}`))
  const marks = beads.filter(shown).map((bead) => ({ ...bead, numbered: drawn.has(`${bead.axis}:${bead.index}`) }))
  return { labels, beads: marks, headers, step: Math.max(columnStep, rowStep) }
}

const clearOf = (a: RulerLabel, b: RulerLabel, gap = RULER_NUMBER_GAP_PX) =>
  Math.abs(a.x - b.x) >= (a.width + b.width) / 2 + gap || Math.abs(a.y - b.y) >= (a.height + b.height) / 2 + gap

/** A number as the Ruler step counts it, with what is written for it: one number, or peyote's two of a line. */
interface Numbered {
  number: number
  labels: RulerLabel[]
  /** The current row's: drawn whatever the Ruler step. */
  forced?: boolean
  /** The least room to another number: peyote's two columns stand closer than two numbers in one. */
  gap?: number
}

/** The current row's whatever the Ruler step, then the last and the first in view (each giving way where it would
 * touch one already there), then each the step reaches that stands clear of those. */
function rulerNumbers(candidates: readonly Numbered[], step: number, inView: (label: RulerLabel) => boolean): RulerLabel[] {
  const clear = (a: Numbered, b: Numbered) => a.labels.every((each) => b.labels.every((other) => clearOf(each, other, b.gap)))
  const viewed = candidates.filter(({ labels }) => labels.every(inView)).sort((a, b) => a.number - b.number)
  const first = viewed[0]
  const last = viewed.at(-1)
  const ends: Numbered[] = []
  for (const each of [...candidates.filter(({ forced }) => forced), last, first]) {
    if (each && !ends.includes(each) && ends.every((end) => clear(each, end))) ends.push(each)
  }
  const fits = (candidate: Numbered) =>
    ends.every((end) => clear(candidate, end)) && !(step > 1 && last && Math.abs(last.number - candidate.number) <= NEAR_LAST_BEADS)
  return candidates.filter((candidate) => ends.includes(candidate) || (candidate.number % step === 0 && fits(candidate))).flatMap(({ labels }) => labels)
}

/** `rulerNumbers`' choice, the same at both ends of a loop, and none whose two ends lie too near to read apart, as
 * the innermost loops' may. */
function loopNumbers(candidates: readonly Numbered[], step: number, inView: (label: RulerLabel) => boolean): RulerLabel[] {
  const all = candidates.flatMap(({ number, labels }) => labels.map((label) => ({ number, label })))
  const apart = all.filter((end) => all.every((other) => other === end || other.number !== end.number || clearOf(other.label, end.label)))
  const seen = [...apart.filter(({ label }) => inView(label)), ...apart.filter(({ label }) => !inView(label))]
  const oneEnd = seen.filter((end, index) => seen.findIndex(({ number }) => number === end.number) === index)
  const numbers = new Set(rulerNumbers(oneEnd.map(({ number, label }) => ({ number, labels: [label] })), step, inView).map(({ text }) => text))
  return apart.map(({ label }) => label).filter(({ text }) => numbers.has(text))
}

// `surface` must be a Canvas view; drawing and picking read this one value. A 0 by 0 viewport has no edge to cut at.
export function rulerLayout(project: RuledProject, surface: SurfaceView, { fontPx, numbers, sheet = 'full', sheetScale, expanded = false, expandedFontPx, pin, pieces: given, needle: needled, needleByBead }: RulerLayoutOptions, ref: FrameRef): RulerLayout {
  const pieces = given ?? ruledPieces(undefined, project, { numbers, stroking: false })
  const measured = surface.viewport.width > 0 && surface.viewport.height > 0
  const viewport = measured ? surface.viewport : { width: Infinity, height: Infinity }
  const scale = rulerScale(surface.zoom, fontPx)
  // The Frame's numbers grow and shrink with its sheet; expanded, the sheet is at 1 and they keep their size, their gap
  // too, whatever the zoom.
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
  // Rows are numbered as their Row order weaves them, and the current one's number is always drawn while its mark is.
  const order = frame && frameRowOrder(project, ref)
  const current = order && rowMarksOn(project, ref) && rowProgressOn(project, ref) ? rowProgressOf(project, ref) : order?.count
  const forced = new Set(order && current! < order.count ? [current!] : [])
  const frameRows = (): RowNumbering => {
    const { twoPasses, columnCycle } = describeWeave(frameWeave(project, ref))
    return { marks: (row) => order!.marksOf({ row, column: 0 }), ...(twoPasses ? { halves: [0, columnCycle / 2] as const } : {}), widest: order!.lastNumber ?? 0, forced }
  }
  /** None for strands, which count their beads, nor for a peyote top, which counts its passes. */
  const partRows = (part: PartGrid): RowNumbering | undefined => {
    const marks = new Map(part.cells.map(({ name, cell }) => [cell.row, order!.marksOf(name)]))
    const widest = Math.max(0, ...[...marks.values()].flat().map(({ last }) => last))
    return widest ? { marks: (row) => marks.get(row) ?? [], widest, forced } : undefined
  }
  // Only the parts that reach the Frame's left and top as seen have numbers held at an expanded room's edge, and no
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
    const rows = partRows(part)
    return { weave: part.weave, own, ...(rows ? { rows } : {}), pin: held }
  }
  // The loops' numbers stand off the Frame's sides, so none is held at an expanded room's edge.
  const loopPlace = (box: RuledBox, { ends, shown }: RuledLoops) => {
    const own: OwnGrid = { row: 0, column: 0, rows: 1, columns: ends.length, turns: frame!.quarterTurns ?? 0, centre: ({ column }) => ends[column]!, shown, loopNumbers: ends.map(({ number }) => number) }
    return { weave: loops.find(({ base }) => base === box.part)!.weave, own, pin: pin && { ...pin, left: -Infinity, top: -Infinity } }
  }
  const passMark = expanded || sheet !== 'bare'
  const marked = needled !== false && passMark && rowMarksOn(project, ref) && rowProgressOn(project, ref)
  // Expanded, the sheet is at 1.
  const needleScale = needleByBead ? needleScaleAt(beadPitchPx(surface, ref)) : expanded ? 1 : (sheetScale ?? 1)
  const raise = frame ? rowEdgePx(frameWeave(project, ref), surface.zoom * frameBeadScale(project, ref)) : 0
  // Held while row marks show, the last row done too, so the numbers never step in as the rows go.
  const room = marked ? needleRoom({ scale: needleScale, raise, outset: frameScale.frameOutset, gap: frameScale.gap }) : 0
  const laid = boxes.map((box) => {
    const held = pin ? { pin } : {}
    if (box.kind === 'piece') return { box, ...layBox(box, canvasWeave(project), { origin: { x: 0, y: 0 }, layer: 'canvas' }, surface, viewport, scale) }
    const frameAt = { origin: { x: 0, y: 0 }, layer: ref, size: frameBeadScale(project, ref), stepped: expanded, room }
    if (box.part !== undefined) {
      const { weave, pin: partPin, ...of } = box.loops ? loopPlace(box, box.loops) : partPlace(box)
      return { box, ...layBox(box, weave, { ...frameAt, ...of, ...(partPin ? { pin: partPin } : {}) }, surface, viewport, frameScale) }
    }
    const own = turnedOwn && { ...turnedOwn, centre: (cell: GridPosition) => surface.beadToPoint(cell, ref), shown: surface.laidBox(box, box.layer) }
    return { box, ...layBox(box, frameWeave(project, ref), { ...frameAt, ...held, ...(own ? { own } : {}), rows: frameRows() }, surface, viewport, frameScale) }
  })
  const headers = laid.flatMap((each) => each.headers ?? [])
  const underHeader = ({ part, x, y }: { part?: number; x: number; y: number }) =>
    part !== undefined && headers.some((header) => (header.width === viewport.width ? y < header.height && !reaches(part, 'y') : x < header.width && !reaches(part, 'x')))
  // A Frame's numbers need the room of its sheet's full form; a Piece's follow the Rulers toggle.
  const numbered = laid.filter(({ box }) => (box.kind === 'frame' ? expanded || sheet === 'full' : numbers))
  const everyLabel = numbered.flatMap((each) => each.labels).filter((label) => !underHeader(label))
  const everyBead = numbered.flatMap((each) => each.beads.map((bead) => ({ ...bead, ...(each.box.part === undefined ? {} : { part: each.box.part }) }))).filter((bead) => !underHeader(bead))

  const passSheetScale = expanded ? (expandedFontPx ?? fontPx) / fontPx : (sheetScale ?? 1)
  const start = marked ? passStartOf(project, ref) : undefined
  const atStart = start && needleLayout(project, surface, ref, start, everyLabel, { scale: needleScale, expanded: !!expanded, raise, pad: MARGIN_PX.pass.pillPad * passSheetScale })

  return {
    scale,
    frameScale,
    numbers,
    boxes,
    step: Math.max(1, ...laid.map((box) => box.step)),
    passMark,
    sheetScale: passSheetScale,
    labels: atStart?.labels ?? everyLabel,
    dots: everyBead.filter((dot) => !dot.numbered && (dot.fifth || dot.pitch >= DOT_EVERY_BEAD_FROM_PX)),
    headers,
    ...(atStart ? { needle: atStart.needle } : {}),
    numberLines: atStart?.numberLines ?? [],
  }
}

const dotProduct = (a: { x: number; y: number }, b: { x: number; y: number }) => a.x * b.x + a.y * b.y

/** The way the current pass goes on screen from its first bead, along one of that bead's own two axes, and the bead's
 * size along each. */
function beadAxes(project: RuledProject, surface: SurfaceView, ref: FrameRef, start: PassStart) {
  const frame = frameById(project, ref)!
  const weave = frameWeave(project, ref)
  const cell = cellSizePx(weave.technique, weave.cell)
  const px = surface.zoom * frameBeadScale(project, ref)
  // A Custom frame's bead lies at its panel's angle, a turned Frame's at the Frame's own quarters.
  const angle = frameShapeOf(frame) ? (frameGeometryOf(project, ref).place(start.position)?.angle ?? 0) : turnedGrid(frame) ? (frame.quarterTurns! * Math.PI) / 2 : 0
  const across = surface.gridDirection(Math.cos(angle), Math.sin(angle), ref)
  const down = surface.gridDirection(-Math.sin(angle), Math.cos(angle), ref)
  // A quarter turn's cosine is not quite 0.
  const settled = (value: number) => Math.round(value * 1e9) / 1e9 || 0
  const scaled = ({ x, y }: { x: number; y: number }, by: number) => ({ x: settled(x * by), y: settled(y * by) })
  const first = surface.beadToPoint(start.position, ref)
  const towards = () => {
    if (start.along) return scaled(across, start.along)
    // Hung from above, its beads read down; a loop goes down its near side first.
    if (start.kind === 'strand' || start.kind === 'loop') return down
    if (!start.next) return across
    const next = surface.beadToPoint(start.next, ref)
    const way = { x: next.x - first.x, y: next.y - first.y }
    const [onAcross, onDown] = [dotProduct(way, across), dotProduct(way, down)]
    return Math.abs(onAcross) >= Math.abs(onDown) ? scaled(across, Math.sign(onAcross)) : scaled(down, Math.sign(onDown))
  }
  /** Half the bead's extent from its middle, that way. */
  const half = (way: { x: number; y: number }) => ((Math.abs(dotProduct(way, across)) * cell.width + Math.abs(dotProduct(way, down)) * cell.height) * px) / 2
  return { along: towards(), half }
}

/** The needle, the current number it would lie over moved past it (a strand's, a loop's, a sideways row's), and the
 * line from each of the row's numbers on the left. */
function needleLayout(project: RuledProject, surface: SurfaceView, ref: FrameRef, start: PassStart, labels: RulerLabel[], { scale, expanded, raise, pad }: { scale: number; expanded: boolean; raise: number; pad: number }): { needle: Needle; labels: RulerLabel[]; numberLines: NumberLine[] } {
  const { along, half } = beadAxes(project, surface, ref, start)
  const first = surface.beadToPoint(start.position, ref)
  const sideways = start.kind === 'row' && Math.abs(along.y) > Math.abs(along.x)
  const size = sideways && !expanded ? scale * SIDEWAYS_NEEDLE_SHARE : scale
  const back = half(along) + raise + NEEDLE_PX.off * size
  const needle: Needle = { tip: { x: first.x - along.x * back, y: first.y - along.y * back }, along, scale: size }
  const end = needleEnd(needle)
  const inPass = (label: RulerLabel) => label.kind === 'frame' && label.pass === start.pass
  const padded = (label: RulerLabel) => ({ ...label, width: label.width + pad * 2, height: label.height + pad * 2 })
  const moved: RulerLabel[] = []
  const placed = labels.map((label) => {
    // A strand's or a loop's is a column's, a row's is the current pass's; the rest stand clear already.
    if (label.kind !== 'frame' || !(label.axis === 'column' || inPass(label)) || !needleCovers(needle, padded(label))) return label
    const clear = pad + (Math.abs(along.x) * label.width + Math.abs(along.y) * label.height) / 2 + NUMBER_CLEAR_PX * size
    const past = { ...label, x: end.x - along.x * clear, y: end.y - along.y * clear }
    moved.push(past)
    return past
  })
  // As everywhere on a ruler, another number gives way to the current one.
  const kept = placed.filter((label) => moved.includes(label) || !moved.some((past) => !clearOf(padded(past), label, 0)))

  const centres = start.beads.map((position) => surface.beadToPoint(position, ref))
  const across = half({ x: 1, y: 0 }) + raise
  const leftmost = Math.min(...centres.map(({ x }) => x)) - across
  const fromLeft = along.x > 0.9
  const numberLines = kept.filter((label) => inPass(label) && label.axis === 'row').flatMap((label) => {
    const numbers = label.x + label.width / 2 + pad + 1
    const to = (fromLeft ? end.x : leftmost) - 1
    // Only from a number on the left: a Frame lying sideways has its numbers above.
    return numbers <= leftmost && to - numbers >= NUMBER_LINE_LEAST_PX ? [{ from: numbers, to, y: label.y }] : []
  })
  return { needle, labels: kept, numberLines }
}

/** At `fontPx`: an expanded Frame's slim sheet is as wide there as its numbers. A Frame seen turned a quarter (not by the
 * Canvas) numbers columns on the left, rows on top. None for a Custom frame but one in parts. `right` or `bottom`: the
 * needle's room past the rows' far end, where a row may start, while row marks show; `needlePitch` is the bead's on screen on a tablet, whose needle follows it. */
export function frameNumberBands(project: RuledProject, fontPx: number, ref: FrameRef, needlePitch?: number): { left: number; top: number; right?: number; bottom?: number } {
  const frame = frameById(project, ref)
  if (!frame) return { left: 0, top: 0 }
  const parts = partsOf(project, ref)?.all ?? []
  if (frameShapeOf(frame) && !parts.length) return { left: 0, top: 0 }
  const two = !frameShapeOf(frame) && describeWeave(frameWeave(project, ref)).twoPasses
  // Peyote numbers two rows a line.
  const rows = parts.length ? Math.max(...parts.map(({ span }) => span.rows)) : frame.rows * (two ? 2 : 1)
  const columns = parts.length ? Math.max(...parts.map(({ span, strands }) => (strands ? span.columns : 0))) : frame.columns
  const across = nearestQuarterTurn(frameAngleOf(project, ref)) % 180 !== 0
  const { band: numbersBand } = rowBand(rows, two, fontPx)
  // As `rulerLayout` stands them off: the expanded sheet at 1, its row's outline as at 100%.
  const atFull = rulerScale(1, fontPx)
  const marked = rowMarksOn(project, ref) && rowProgressOn(project, ref)
  const raise = rowEdgePx(frameWeave(project, ref), 1)
  const needleScale = needlePitch === undefined ? 1 : needleScaleAt(needlePitch)
  const room = marked ? needleRoom({ scale: needleScale, raise, outset: frameOutsetPx(1), gap: atFull.gap }) : 0
  // The sheet's edge lies within the inset: on a tablet, whose wide Frames reach it, it would cut the thread's end off.
  const inset = MARGIN_PX.expanded.inset.full - (needlePitch === undefined ? 0 : MARGIN_PX.expanded.edge)
  const farEnd = Math.max(0, raise + (NEEDLE_PX.off + NEEDLE_PX.reach) * needleScale - frameOutsetPx(1) - inset)
  const columnSizes = [labelBox(String(Math.min(columns, TURNED_FROM - 1)), false, fontPx), ...(columns >= TURNED_FROM ? [labelBox(String(columns), true, fontPx)] : [])]
  const column = { width: Math.max(...columnSizes.map((size) => size.width)), height: Math.max(...columnSizes.map((size) => size.height)) }
  const bands = across ? { left: column.width, top: numbersBand.height + room } : { left: numbersBand.width + room, top: column.height }
  return marked ? { ...bands, [across ? 'bottom' : 'right']: farEnd } : bands
}

/** The Frame's rulers lie on its own surface, the Pieces' on the Canvas's. Only the Frame's mark the current pass. */
export function rulersOf(layout: RulerLayout, kind: RuledBox['kind']): RulerLayout {
  const own = <T extends { kind: RuledBox['kind'] }>(items: readonly T[]): T[] => items.filter((item) => item.kind === kind)
  const { needle, ...rest } = layout
  const mine = kind === 'frame'
  return { ...rest, boxes: own(layout.boxes), labels: own(layout.labels), dots: own(layout.dots), headers: mine ? layout.headers : [], passMark: mine && layout.passMark, numberLines: mine ? layout.numberLines : [], ...(mine && needle ? { needle } : {}) }
}
