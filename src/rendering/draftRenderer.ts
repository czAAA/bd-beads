import { describeWeave, draftCost, type Technique, type TechniqueSettings, type Weave } from '../domain/weave'
import type { Rect } from '../domain/canvas'
import type { GridPosition } from '../domain/grid'
import type { PastedCell } from '../domain/selection'
import type { WeaveGeometry } from '../domain/weaveGeometry'
import { parseColor, type DrawingContext, type ProjectTheme } from './beadLook'
import { CELL_SIZE_PX, cellSizePx } from './cellSize'

// One flat pixel per bead stretched in a single blit: a blit per rounded bead kept the Convert image framing drag under
// 30 fps (peyote, 250 x 250).

/** In square beads on every move; a Technique's entry says what its bead costs. */
const DRAWING_BUDGET = 15_000

export function usesDraftLook(technique: Technique, beadCount: number): boolean {
  return beadCount * draftCost(technique) > DRAWING_BUDGET
}

/** In device px a bead: under it the gap and rim are a fraction of a pixel, and a draw a bead cost a stall on a big
 * pattern. */
const DRAFT_BEAD_PX = 5

export function drawsDraft(deviceScale: number): boolean {
  return CELL_SIZE_PX * deviceScale < DRAFT_BEAD_PX
}

/** Makes a bead a pixel short of DRAFT_BEAD_PX, so it falls just into the draft look: the stand-in a pan in the full
 * look shows where it uncovers beads. */
export function draftPixelRatio(zoom: number): number {
  return (DRAFT_BEAD_PX - 1) / (CELL_SIZE_PX * zoom)
}

interface DraftImage {
  width: number
  height: number
  /** RGBA, row by row. */
  data: Uint8ClampedArray<ArrayBuffer>
}

const rgbOf = new Map<string, readonly [number, number, number]>()

/** Remembered: a picture has few colors and a drag asks for every bead's on every move. What parseColor cannot read
 * is black. */
function channels(color: string): readonly [number, number, number] {
  let known = rgbOf.get(color)
  if (!known) {
    const { r, g, b } = parseColor(color) ?? { r: 0, g: 0, b: 0 }
    known = [r, g, b]
    rgbOf.set(color, known)
  }
  return known
}

/** A row shift finer than this many parts of a bead is drawn to the nearest of them. */
const MAX_PIXELS_PER_BEAD = 8

/** A third times three is not exactly 1. */
const WHOLE_PIXEL_TOLERANCE = 1e-9

/** Along the staggered axis, so the stagger is a whole number of pixels: 1 where nothing is staggered, 2 for half a
 * bead, 3 for a third. */
function pixelsPerBead(shift: number): number {
  for (let wide = 1; wide < MAX_PIXELS_PER_BEAD; wide += 1) {
    if (Math.abs(shift * wide - Math.round(shift * wide)) < WHOLE_PIXEL_TOLERANCE) {
      return wide
    }
  }
  return MAX_PIXELS_PER_BEAD
}

type DraftGeometry = Pick<WeaveGeometry, 'shift' | 'staggers' | 'rowOffset' | 'columnOffset'>

/** As many along the staggered axis as put a shifted line a whole number of pixels in (two for peyote's columns,
 * down; two for brick stitch's rows, across), one the other way. */
function pixelsOf(geometry: DraftGeometry): { wide: number; tall: number } {
  const along = pixelsPerBead(geometry.shift)
  return geometry.staggers === 'columns' ? { wide: 1, tall: along } : { wide: along, tall: 1 }
}

function staggerPixels(geometry: DraftGeometry, wide: number, tall: number): { across: number; down: number } {
  return geometry.staggers === 'columns' ? { across: 0, down: Math.round(geometry.shift * tall) } : { across: Math.round(geometry.shift * wide), down: 0 }
}

/** `colors` is one entry per bead, row by row; undefined is empty. @internal Its test reads the pixels on their own. */
export function draftImage(geometry: DraftGeometry, columns: number, rows: number, colors: readonly (string | undefined)[], theme: ProjectTheme): DraftImage {
  const { wide, tall } = pixelsOf(geometry)
  const { across: extraAcross, down: extraDown } = staggerPixels(geometry, wide, tall)
  const width = columns * wide + extraAcross
  const height = rows * tall + extraDown
  const data = new Uint8ClampedArray(width * height * 4)
  const [backgroundR, backgroundG, backgroundB] = channels(theme.background)
  for (let at = 0; at < data.length; at += 4) {
    data[at] = backgroundR
    data[at + 1] = backgroundG
    data[at + 2] = backgroundB
    data[at + 3] = 255
  }

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const [r, g, b] = channels(colors[row * columns + column] ?? theme.emptyBead)
      const startX = column * wide + Math.round(geometry.rowOffset(row, wide))
      const startY = row * tall + Math.round(geometry.columnOffset(column, tall))
      for (let down = 0; down < tall; down += 1) {
        for (let across = 0; across < wide; across += 1) {
          const at = ((startY + down) * width + startX + across) * 4
          data[at] = r
          data[at + 1] = g
          data[at + 2] = b
        }
      }
    }
  }
  return { width, height, data }
}

let scratch: HTMLCanvasElement | undefined

/** Over all of `context`'s canvas; `bitmapWidth` and `bitmapHeight` are in device px. */
export function renderDraft(
  context: CanvasRenderingContext2D,
  input: {
    technique: Technique
    techniqueSettings?: TechniqueSettings
    columns: number
    rows: number
    colors: readonly (string | undefined)[]
    theme: ProjectTheme
    bitmapWidth: number
    bitmapHeight: number
  },
): void {
  const { technique, techniqueSettings, columns, rows, colors, theme, bitmapWidth, bitmapHeight } = input
  const image = draftImage(describeWeave({ technique, techniqueSettings }), columns, rows, colors, theme)

  scratch ??= document.createElement('canvas')
  scratch.width = image.width
  scratch.height = image.height
  const scratchContext = scratch.getContext('2d')
  if (!scratchContext) {
    return
  }
  scratchContext.putImageData(new ImageData(image.data, image.width, image.height), 0, 0)

  context.setTransform(1, 0, 0, 1, 0, 0)
  // Smoothing would blur one bead into the next.
  context.imageSmoothingEnabled = false
  context.drawImage(scratch, 0, 0, image.width, image.height, 0, 0, bitmapWidth, bitmapHeight)
}

/** A shifted row's first pixel is at its shift across, a shifted column's down, so the block's first bead of an
 * unshifted line is pixel 0. */
function draftLayout(geometry: DraftGeometry, block: Rect): { wide: number; tall: number; width: number; height: number; pixelOf: (row: number, column: number) => number } {
  const { wide, tall } = pixelsOf(geometry)
  const extra = staggerPixels(geometry, wide, tall)
  const width = block.columns * wide + extra.across
  const height = block.rows * tall + extra.down
  const pixelOf = (row: number, column: number) =>
    ((row - block.row) * tall + Math.round(geometry.columnOffset(column, tall))) * width + Math.round(geometry.rowOffset(row, wide)) + (column - block.column) * wide
  return { wide, tall, width, height, pixelOf }
}

const packed = new Map<string, number>()

/** In the platform's byte order. */
function packedPixel(color: string): number {
  let known = packed.get(color)
  if (known === undefined) {
    const [r, g, b] = channels(color)
    const bytes = new Uint8ClampedArray([r, g, b, 255])
    known = new Uint32Array(bytes.buffer)[0]!
    packed.set(color, known)
  }
  return known
}

/** `wide` by `tall` pixels from pixel `start`, in an image `width` across. */
function putPixels(pixels: Uint32Array, start: number, width: number, wide: number, tall: number, color: string): void {
  const pixel = packedPixel(color)
  for (let down = 0; down < tall; down += 1) {
    const from = start + down * width
    for (let at = from; at < from + wide; at += 1) pixels[at] = pixel
  }
}

/** Clear where there is no bead. The first pixel is at `firstColumn` of `firstRow`, the first any bead reaches.
 * @internal Its test reads the pixels on their own. */
export function draftOfBeads(geometry: DraftGeometry, beads: readonly PastedCell[]): DraftImage & { firstRow: number; firstColumn: number; wide: number; tall: number } {
  const block = blockAround(beads) ?? { row: 0, column: 0, rows: 0, columns: 0 }
  const { wide, tall, width, height, pixelOf } = draftLayout(geometry, block)
  const data = new Uint8ClampedArray(width * height * 4)
  const words = new Uint32Array(data.buffer)
  for (const { row, column, color } of beads) putPixels(words, pixelOf(row, column), width, wide, tall, color)
  return { width, height, data, firstRow: block.row, firstColumn: block.column, wide, tall }
}

export function blockAround(beads: readonly GridPosition[]): Rect | undefined {
  if (beads.length === 0) return undefined
  // Loops, not Math.min(...): a block zoomed out can hold more beads than a call takes arguments.
  let [firstRow, lastRow, firstColumn, lastColumn] = [Infinity, -Infinity, Infinity, -Infinity]
  for (const { row, column } of beads) {
    firstRow = Math.min(firstRow, row)
    lastRow = Math.max(lastRow, row)
    firstColumn = Math.min(firstColumn, column)
    lastColumn = Math.max(lastColumn, column)
  }
  return { row: firstRow, column: firstColumn, rows: lastRow - firstRow + 1, columns: lastColumn - firstColumn + 1 }
}

/** `color` is a hex. */
export type DraftPainter = (put: (row: number, column: number, color: string) => void) => void

export interface DraftImageOf {
  image: HTMLCanvasElement
  block: Rect
  weave: Weave
}

/** Clear where `paint` puts no bead. Undefined where the canvas has no 2D context. */
function paintDraft(canvas: HTMLCanvasElement, weave: Weave, block: Rect, paint: DraftPainter): DraftImageOf | undefined {
  const { wide, tall, width, height, pixelOf } = draftLayout(describeWeave(weave), block)
  // Resizing a canvas reallocates it: a pan at one zoom keeps the size.
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  const own = canvas.getContext('2d')
  if (!own) return undefined
  const pixels = own.createImageData(width, height)
  const words = new Uint32Array(pixels.data.buffer)
  paint((row, column, color) => putPixels(words, pixelOf(row, column), width, wide, tall, color))
  own.putImageData(pixels, 0, 0)
  return { image: canvas, block, weave }
}

/** 16 MB: past it, a layer whose beads lie far apart is drawn from the part in view each time. */
const MOST_KEPT_PIXELS = 4_000_000

/** On a canvas of its own, to lay down again while only the view moves. Undefined past MOST_KEPT_PIXELS or with no
 * canvas. */
export function keptDraft(weave: Weave, block: Rect, paint: DraftPainter): DraftImageOf | undefined {
  const { width, height } = draftLayout(describeWeave(weave), block)
  if (block.rows <= 0 || block.columns <= 0 || width * height > MOST_KEPT_PIXELS) return undefined
  return paintDraft(document.createElement('canvas'), weave, block, paint)
}

/** `origin` is where the layer's row 0, column 0 lies in grid px. */
export function layDraft(context: DrawingContext, { image, block, weave }: DraftImageOf, origin: { x: number; y: number } = { x: 0, y: 0 }): void {
  const description = describeWeave(weave)
  const { wide, tall, width, height } = draftLayout(description, block)
  const cell = cellSizePx(weave.technique, weave.cell)
  const corner = description.box({ row: block.row, column: block.column }, cell.width, cell.height)
  const x = origin.x + corner.x - description.rowOffset(block.row, cell.width)
  const y = origin.y + corner.y - description.columnOffset(block.column, cell.height)
  context.drawImage(image, 0, 0, width, height, x, y, (width * cell.width) / wide, (height * cell.height) / tall)
}

let beadsScratch: HTMLCanvasElement | undefined

/** On a scratch canvas drawn again each time. */
export function drawDraftBlock(context: DrawingContext, weave: Weave, block: Rect, paint: DraftPainter, origin: { x: number; y: number } = { x: 0, y: 0 }): void {
  if (block.rows <= 0 || block.columns <= 0) return
  beadsScratch ??= document.createElement('canvas')
  const painted = paintDraft(beadsScratch, weave, block, paint)
  if (painted) layDraft(context, painted, origin)
}

/** One image for a big paste preview zoomed out, where a fill a bead would cost more than the screen shows. */
export function drawDraftBeads(context: DrawingContext, weave: Weave, beads: readonly PastedCell[]): void {
  const block = blockAround(beads)
  if (!block) return
  drawDraftBlock(context, weave, block, (put) => {
    for (const { row, column, color } of beads) put(row, column, color)
  })
}
