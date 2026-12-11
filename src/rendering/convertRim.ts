import { patchOutline, type PatchBeads } from '../domain/patchOutline'

// Color by color's hover on the beads (ConvertImage card, 3H · Outer rim; ticket 1356): the color's beads filled as no
// color, one line round each patch. Drawn on its own canvas, so a hover never redraws the beads under it.

/** Where the Frame's beads lie, in the canvas's CSS px: its first line's start, and a bead's size. */
interface PatchPlace {
  x: number
  y: number
  cell: { width: number; height: number }
}

export interface PatchLook {
  place: PatchPlace
  pixelRatio: number
  /** The line's width in CSS px and its color. */
  rim: number
  rimColor: string
  /** What the beads inside are filled with, and how far each tile stands in from its cell; none in the draft look, whose
   * beads leave no gap. */
  fill: string
  gap?: number
  /** What shows in the gaps, over the colored beads under them. */
  board: string
}

type Rect = (x: number, y: number, width: number, height: number) => void

/** The marked beads as tiles, each `gap` apart; with no gap, a rect per run along a line. */
function tiles(add: Rect, { marked, columns, rows, down, shifts }: PatchBeads, { place, pixelRatio, gap }: PatchLook): void {
  const [lines, length] = down ? [columns, rows] : [rows, columns]
  const step = down ? place.cell.height : place.cell.width
  const across = down ? place.cell.width : place.cell.height
  const px = (value: number) => Math.round(value * pixelRatio)
  const rect = (line: number, from: number, to: number) => {
    const inset = (gap ?? 0) / 2
    const along = (down ? place.y : place.x) + (from * 2 + shifts[line]!) * (step / 2) + inset
    const alongEnd = (down ? place.y : place.x) + (to * 2 + shifts[line]!) * (step / 2) - inset
    const cross = (down ? place.x : place.y) + line * across + inset
    const crossEnd = cross + across - inset * 2
    if (down) add(px(cross), px(along), px(crossEnd) - px(cross), px(alongEnd) - px(along))
    else add(px(along), px(cross), px(alongEnd) - px(along), px(crossEnd) - px(cross))
  }
  const at = (line: number, index: number) => marked[down ? index * columns + line : line * columns + index] === 1
  for (let line = 0; line < lines; line += 1) {
    for (let index = 0; index < length; index += 1) {
      if (!at(line, index)) continue
      let end = index + 1
      if (gap === undefined) while (end < length && at(line, end)) end += 1
      rect(line, index, end)
      index = end - 1
    }
  }
}

/** The outline's pieces as filled bars `rim` wide, centred on the beads' edges and closing their corners. */
function outline(add: Rect, beads: PatchBeads, { place, pixelRatio, rim }: PatchLook): void {
  const { down } = beads
  const half = (down ? place.cell.height : place.cell.width) / 2
  const across = down ? place.cell.width : place.cell.height
  const width = Math.max(1, Math.round(rim * pixelRatio))
  const lead = Math.floor(width / 2)
  const px = (value: number) => Math.round(value * pixelRatio)
  for (const { cross, at, from, to } of patchOutline(beads)) {
    // Along the lines is x, or y where the lines are columns.
    const along = down ? place.y : place.x
    const over = down ? place.x : place.y
    const start = cross ? px(along + at * half) - lead : px(along + from * half) - lead
    const end = cross ? start + width : px(along + to * half) - lead + width
    const top = cross ? px(over + from * across) - lead : px(over + at * across) - lead
    const bottom = cross ? px(over + to * across) - lead + width : top + width
    if (down) add(top, start, bottom - top, end - start)
    else add(start, top, end - start, bottom - top)
  }
}

/** A rect at a time: one path of a noisy color's rects at 1280 × 720 takes WebKit seconds to fill. */
export function drawPatches(context: CanvasRenderingContext2D, beads: PatchBeads, look: PatchLook): void {
  const add: Rect = (x, y, width, height) => context.fillRect(x, y, width, height)
  context.setTransform(1, 0, 0, 1, 0, 0)
  if (look.gap !== undefined) {
    // The beads under fill their whole cells with their rim: the board goes over them first, so no color shows round a tile.
    context.fillStyle = look.board
    tiles(add, beads, { ...look, gap: undefined })
  }
  context.fillStyle = look.fill
  tiles(add, beads, look)
  context.fillStyle = look.rimColor
  outline(add, beads, look)
}
