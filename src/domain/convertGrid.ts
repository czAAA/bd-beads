import type { Bead } from './beads'
import { clamp } from './clamp'
import type { ImageSize } from './imageFraming'
import { describeWeave, type Technique, type TechniqueSettings } from './weave'

// The Grid step's grid (ConvertImage card D2, tickets 1351, 1354): one bead's size on the picture sets how many beads
// across and down, and where the one placed lies sets the grid's offset. Worked out in the Frame's own rows and columns,
// which Turn the grid 90° lays a quarter turn on the picture.

/** The most beads a conversion makes: this many on the long side and on the short side, however the picture lies. */
export const MAX_GRID = { long: 1280, short: 720 } as const
/** The fewest beads on the short side. */
export const MIN_GRID_SIDE = 1
/** The fewest beads on the short side a picture opens with (ticket 1364). */
const OPENING_GRID_SIDE = 8
/** Float noise allowed before a bead's centre counts as off the picture. */
const NOISE = 1e-7

interface Point {
  x: number
  y: number
}

interface Rectangle extends Point, ImageSize {}

/** A point of a picture `width` wide, in the picture turned a quarter counterclockwise: the Frame's own way up. */
export const turnedBackPoint = ({ x, y }: Point, width: number): Point => ({ x: y, y: width - x })
/** The way back: a point of the turned picture on the picture `width` wide. */
export const turnedForthPoint = ({ x, y }: Point, width: number): Point => ({ x: width - y, y: x })
/** A rectangle of a picture `width` wide, in the picture turned a quarter counterclockwise. */
export const turnedBackRect = ({ x, y, width: across, height }: Rectangle, width: number): Rectangle => ({ x: y, y: width - x - across, width: height, height: across })
/** The way back: a rectangle of the turned picture on the picture `width` wide. */
const turnedForthRect = ({ x, y, width: across, height }: Rectangle, width: number): Rectangle => ({ x: width - y - height, y: x, width: height, height: across })

/** What the grid is laid from. Sizes and points are picture pixels, as the picture is seen, from the part's top-left. */
export interface GridInput {
  /** The part of the picture to weave. */
  part: ImageSize
  /** Grid width: one bead's width on the picture, as seen. */
  gridWidth: number
  /** Grid height, as seen, where it is free (ticket 1380); none follows the Bead's shape as its Technique lays it. */
  gridHeight?: number
  bead: Pick<Bead, 'widthMm' | 'heightMm' | 'widthCorrectionMm'>
  technique: Technique
  techniqueSettings?: TechniqueSettings
  /** Turn the grid 90°: the beads lie the other way across the picture. */
  turned?: boolean
  /** The centre of the bead the person placed; none keeps the grid on the part's own corner. */
  anchor?: Point
  /** The grid's offset in beads, where it follows the Canvas grid (from a reference image). */
  shift?: Point
}

/** One bead's width and height on the picture as seen, and how many beads are across and down. */
export interface GridLay {
  cell: ImageSize
  columns: number
  rows: number
  /** The bead the one-bead phase shows. */
  oneBead: Rectangle
  /** How far the grid moves before it repeats, as seen. */
  period: ImageSize
  /** The same grid in the Frame's own rows and columns, the picture turned back where the grid is turned. */
  own: { part: ImageSize; cell: ImageSize; offset: Point; columns: number; rows: number }
}

/** A bead's width and height as seen, in mm: as its Technique lays it, swapped where the grid is turned. */
export function seenBeadMm({ bead, technique, techniqueSettings, turned = false }: Pick<GridInput, 'bead' | 'technique' | 'techniqueSettings' | 'turned'>): ImageSize {
  const { widthMm, heightMm } = describeWeave({ technique, techniqueSettings }).beadMm(bead)
  return turned ? { width: heightMm, height: widthMm } : { width: widthMm, height: heightMm }
}

/** The part of a bead a grid's stagger adds across, as seen (ticket 1384): where every other row (or block of rows)
 * sits half a bead along, N beads across take N + ½. Brick stitch at any Drop, and peyote turned 90°; none elsewhere. */
export function staggerAcross({ technique, techniqueSettings, turned = false }: Pick<GridInput, 'technique' | 'techniqueSettings' | 'turned'>): number {
  const weave = describeWeave({ technique, techniqueSettings })
  return weave.shifted && (weave.staggers === 'rows') !== turned ? weave.shift : 0
}

/** The Grid width that lays a number of beads across a length: the stagger's half bead included (ticket 1384). */
export const gridWidthFor = (length: number, beads: number, stagger: number) => length / (beads + stagger)

/** How many beads a Grid width lays along a length from its start: those whose centres fall on it, in the shifted
 * lines too where a stagger runs that way (ticket 1384). At least 1. */
export const beadsAlong = (length: number, gridWidth: number, stagger: number) => Math.max(1, Math.ceil(length / gridWidth - 0.5 - stagger - NOISE))

/** The most beads across and down for a part and a bead's shape: the long side 1280, the short one 720. */
function caps(part: ImageSize, aspect: number): { columns: number; rows: number } {
  const wide = part.width >= part.height / aspect
  return { columns: wide ? MAX_GRID.long : MAX_GRID.short, rows: wide ? MAX_GRID.short : MAX_GRID.long }
}

/** The Grid width's ends: the smallest reaches the most beads, a stagger's half bead across included, the largest
 * leaves 1 on the short side. */
export function gridWidthRange(input: Omit<GridInput, 'gridWidth'>): { min: number; max: number } {
  const { part } = input
  const mm = seenBeadMm(input)
  const aspect = mm.height / mm.width
  const most = caps(part, aspect)
  const min = Math.max(gridWidthFor(part.width, most.columns, staggerAcross(input)), part.height / (aspect * most.rows))
  const max = Math.min(part.width / MIN_GRID_SIDE, part.height / (aspect * MIN_GRID_SIDE))
  return { min, max: Math.max(min, max) }
}

/** The Grid width a part opens with: the one wanted, never so big that under 8 beads lie on the short side. */
export function openingGridWidth(wanted: number, { min, max }: { min: number; max: number }): number {
  return clamp(wanted, min, Math.max(min, (max * MIN_GRID_SIDE) / OPENING_GRID_SIDE))
}

/** A distance as the nearest offset under one bead: from half a bead back to half a bead on. */
const underOne = (value: number, bead: number) => value - bead * Math.floor(value / bead + 0.5)

/** The grid a Grid width lays on a part: every bead whose centre falls on it. */
export function layGrid(input: GridInput): GridLay {
  const { part, gridWidth, gridHeight, technique, techniqueSettings, turned = false, anchor, shift } = input
  const mm = seenBeadMm(input)
  const cell = { width: gridWidth, height: gridHeight ?? (gridWidth * mm.height) / mm.width }
  const aspect = cell.height / cell.width
  const weave = describeWeave({ technique, techniqueSettings })
  const swap = (size: ImageSize) => (turned ? { width: size.height, height: size.width } : size)
  const ownPart = swap(part)
  const ownCell = swap(cell)
  const { width: across, height: down } = ownCell
  const inOwn = (point: Point) => (turned ? turnedBackPoint(point, part.width) : point)

  // The offset that puts a bead of the lattice, stagger and all, exactly on the one placed.
  let offset = { x: (shift?.x ?? 0) * across, y: (shift?.y ?? 0) * down }
  if (anchor) {
    const at = inOwn(anchor)
    const corner = { x: at.x - across / 2, y: at.y - down / 2 }
    if (weave.staggers === 'columns') {
      const x = underOne(corner.x, across)
      offset = { x, y: underOne(corner.y - weave.columnOffset(Math.round((corner.x - x) / across), down), down) }
    } else {
      const y = underOne(corner.y, down)
      offset = { x: underOne(corner.x - weave.rowOffset(Math.round((corner.y - y) / down), across), across), y }
    }
  }

  const most = caps(part, aspect)
  const ownMost = turned ? { columns: most.rows, rows: most.columns } : most
  // A line counts where its beads' centres fall on the part. Where the stagger runs across as seen, every row's must:
  // the shifted rows' too, so N beads take N + ½ and Width in beads shows back the N it set (ticket 1384).
  const stagger = staggerAcross(input)
  const count = (length: number, from: number, bead: number, limit: number, half: number) => Math.min(beadsAlong(length - from, bead, half), limit)
  const columns = count(ownPart.width, offset.x, across, ownMost.columns, turned ? 0 : stagger)
  const rows = count(ownPart.height, offset.y, down, ownMost.rows, turned ? stagger : 0)

  // The bead under the one placed, or under the part's middle.
  const middle = inOwn(anchor ?? { x: part.width / 2, y: part.height / 2 })
  let column = Math.floor((middle.x - offset.x) / across)
  let row = Math.floor((middle.y - offset.y) / down)
  if (weave.staggers === 'columns') row = Math.floor((middle.y - offset.y - weave.columnOffset(column, down)) / down)
  else column = Math.floor((middle.x - offset.x - weave.rowOffset(row, across)) / across)
  const found = { x: offset.x + column * across + weave.rowOffset(row, across), y: offset.y + row * down + weave.columnOffset(column, down), ...ownCell }

  return {
    cell,
    columns: turned ? rows : columns,
    rows: turned ? columns : rows,
    oneBead: turned ? turnedForthRect(found, part.width) : found,
    period: swap({ width: across * weave.columnCycle, height: down * weave.rowCycle }),
    own: { part: ownPart, cell: ownCell, offset, columns, rows },
  }
}

/** A placed bead's centre moved: kept on the part. */
export function anchorOnPart(centre: Point, part: ImageSize): Point {
  return { x: clamp(centre.x, 0, part.width), y: clamp(centre.y, 0, part.height) }
}

/** The grid moved as a whole: its placed bead stepped by whole periods back onto the part, which changes nothing. */
export function anchorWrapped(centre: Point, part: ImageSize, period: ImageSize): Point {
  const wrap = (value: number, length: number, step: number) => {
    if (value >= 0 && value <= length) return value
    const wrapped = value - step * Math.floor(value / step)
    return clamp(wrapped, 0, length)
  }
  return { x: wrap(centre.x, part.width, period.width), y: wrap(centre.y, part.height, period.height) }
}

/** With a free Grid height (ticket 1380), each side's ends on its own: the smallest reaches the most beads, a stagger's
 * half bead across included (ticket 1384), the largest leaves 1 bead that way. */
export function freeGridRange(part: ImageSize, cell: ImageSize, stagger: number): { width: Range; height: Range } {
  const most = caps(part, cell.height / cell.width)
  return { width: { min: gridWidthFor(part.width, most.columns, stagger), max: part.width }, height: { min: part.height / most.rows, max: part.height } }
}

interface Range {
  min: number
  max: number
}

/** A Grid width or height as asked: an end exactly, between them in tenths of a picture pixel. */
export function gridLengthAsked(size: number, { min, max }: { min: number; max: number }): number {
  if (size <= min) return min
  if (size >= max) return max
  return clamp(Math.round(size * 10) / 10, min, max)
}

/** A corner of the one bead dragged to a point: the new size and centre. On the picture the opposite corner stays put;
 * in the loupe (`centred`) the centre does, the bead growing both ways (ticket 1380). With a `height` range the height
 * goes to the corner too; without, it keeps the bead's shape. */
export function cornerDragged(
  bead: Rectangle,
  corner: { left: boolean; top: boolean },
  to: Point,
  ranges: { width: Range; height?: Range },
  { centred = false } = {},
): { width: number; height: number; centre: Point } {
  const aspect = bead.height / bead.width
  const sign = { x: corner.left ? -1 : 1, y: corner.top ? -1 : 1 }
  // What stays put: the opposite corner, or the centre; a centred bead grows twice what the corner travels.
  const fixed = centred ? { x: bead.x + bead.width / 2, y: bead.y + bead.height / 2 } : { x: corner.left ? bead.x + bead.width : bead.x, y: corner.top ? bead.y + bead.height : bead.y }
  const times = centred ? 2 : 1
  const out = { x: sign.x * (to.x - fixed.x) * times, y: sign.y * (to.y - fixed.y) * times }
  const width = gridLengthAsked(ranges.height ? out.x : Math.max(out.x, out.y / aspect), ranges.width)
  const height = ranges.height ? gridLengthAsked(out.y, ranges.height) : width * aspect
  const centre = centred ? fixed : { x: fixed.x + (sign.x * width) / 2, y: fixed.y + (sign.y * height) / 2 }
  return { width, height, centre }
}

/** Where a picture from the reference image lies on the Canvas grid, in beads: its left and top edges and its width. */
export interface CanvasLie {
  left: number
  top: number
  across: number
}

/** From a reference image: the first Canvas position whose centre falls on the part, and how far off it the grid
 * starts, `from` being the part's corner in beads from the picture's own. */
export function onCanvas(lie: CanvasLie, from: Point): { corner: { row: number; column: number }; shift: Point } {
  const left = lie.left + from.x
  const top = lie.top + from.y
  const column = Math.ceil(left - 0.5 - NOISE)
  const row = Math.ceil(top - 0.5 - NOISE)
  return { corner: { row, column }, shift: { x: column - left, y: row - top } }
}
