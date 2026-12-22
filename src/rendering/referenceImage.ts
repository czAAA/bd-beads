import { ARROW_STEPS } from '../domain/arrowSteps'
import type { FrameRef } from '../domain/grid'
import { beadBounds, type Rect } from '../domain/canvas'
import { coversOf } from '../domain/sheets'
import { beadsOfLayer, type Layered } from '../domain/layerRecord'
import { canvasWeave } from '../domain/layerWeave'
import { radians, visibleOf, type OpacityStep, type ReferenceBox, type ReferenceCrop, type ReferencePlace, type WidthLimits } from '../domain/referenceImage'
import type { DrawingContext } from './beadLook'
import { cellSizePx } from './cellSize'
import { gridBox } from './surfaceView'

// Only the editor's surface hands one in; an export, a thumbnail or a Homepage example never does, so none prints.

export interface DrawnReference {
  image: CanvasImageSource
  place: ReferencePlace
  /** In grid px. */
  height: number
  /** The part of it that shows; the whole picture where none. */
  crop?: ReferenceCrop
  opacity: OpacityStep
  /** Over every bead and the Frame, to compare them against it, not under them. */
  over?: boolean
}

/** Less as the picture shows more, the rim always kept. */
export const EMPTY_BEAD_OPACITY: Readonly<Record<OpacityStep, number>> = { 25: 0.5, 50: 0.37, 75: 0.25, 100: 0.12 }

function sizeOf(image: CanvasImageSource): { width: number; height: number } {
  const element = image as { naturalWidth?: number; naturalHeight?: number; width: number; height: number }
  return { width: element.naturalWidth ?? element.width, height: element.naturalHeight ?? element.height }
}

/** Through the context's grid transform: its kept part at its centre, turned by the picture's own angle. */
export function drawReference(context: DrawingContext, { image, place, height, crop, opacity }: DrawnReference): void {
  const kept = visibleOf(place, height, crop)
  context.save()
  context.translate(kept.place.x, kept.place.y)
  context.rotate(radians(place.angle))
  context.globalAlpha = opacity / 100
  // A picture is resampled as it is laid down, unlike the bead bitmaps.
  context.imageSmoothingEnabled = true
  const [x, y, width, tall] = [-kept.place.width / 2, -kept.height / 2, kept.place.width, kept.height]
  if (crop) {
    const source = sizeOf(image)
    context.drawImage(image, crop.left * source.width, crop.top * source.height, crop.width * source.width, crop.height * source.height, x, y, width, tall)
  } else {
    context.drawImage(image, x, y, width, tall)
  }
  context.restore()
}

/** With no beads, no Frame and no view to go by. */
const EMPTY_BOX_POSITIONS = 30

/** In grid px: round its beads and its Frame's; for an empty Canvas without a Frame, the positions `inView`, or a
 * 30-bead square at its first. */
export function referenceBoxPx(project: Layered, inView: Rect | undefined, ref: FrameRef): ReferenceBox {
  const weave = canvasWeave(project)
  const boxes = [beadBounds(beadsOfLayer(project, 'canvas')), coversOf(project).find((cover) => cover.ref === ref)?.frame].flatMap((rect) => (rect ? [gridBox(weave, rect)] : []))
  if (boxes.length === 0) return gridBox(weave, inView ?? { row: 0, column: 0, rows: EMPTY_BOX_POSITIONS, columns: EMPTY_BOX_POSITIONS })
  const left = Math.min(...boxes.map((box) => box.x))
  const top = Math.min(...boxes.map((box) => box.y))
  const right = Math.max(...boxes.map((box) => box.x + box.width))
  const bottom = Math.max(...boxes.map((box) => box.y + box.height))
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/** No narrower than 4 beads, no wider than ten times the Canvas's box. */
export function referenceWidthLimits(project: Layered, box: ReferenceBox): WidthLimits {
  const weave = canvasWeave(project)
  const min = 4 * cellSizePx(weave.technique, weave.cell).width
  return { min, max: Math.max(min, 10 * Math.max(box.width, box.height)) }
}

/** `--frame-control-offset`: off the picture's edge in Adjust, in screen px. */
export const REFERENCE_TURN_OFFSET_PX = 48
/** From the Turn handle's centre to the picture bar, in screen px: half its 28px circle (`--reference-turn`) and 8px
 * of air. */
export const REFERENCE_TURN_CLEAR_PX = 22

/** In the drawing area's px. */
interface ScreenPoint {
  x: number
  y: number
}

export interface ReferenceView {
  gridToPoint(x: number, y: number): ScreenPoint
}

/** The inverse of the view's `gridToPoint`, which turns and zooms. */
export function screenToGrid(view: ReferenceView, point: ScreenPoint): ScreenPoint {
  const origin = view.gridToPoint(0, 0)
  const along = view.gridToPoint(1, 0)
  const down = view.gridToPoint(0, 1)
  const [ax, ay, dx, dy] = [along.x - origin.x, along.y - origin.y, down.x - origin.x, down.y - origin.y]
  const det = ax * dy - ay * dx
  const [px, py] = [point.x - origin.x, point.y - origin.y]
  return { x: (px * dy - py * dx) / det, y: (ax * py - ay * px) / det }
}

/** `angle` is in degrees: the picture's own turn and the Canvas's. */
export function placeOnScreen(view: ReferenceView, place: ReferencePlace, height: number): { centre: ScreenPoint; width: number; height: number; angle: number } {
  const centre = view.gridToPoint(place.x, place.y)
  const turn = radians(place.angle)
  const across = view.gridToPoint(place.x + Math.cos(turn) * place.width, place.y + Math.sin(turn) * place.width)
  const width = Math.hypot(across.x - centre.x, across.y - centre.y)
  return { centre, width, height: (width * height) / place.width, angle: (Math.atan2(across.y - centre.y, across.x - centre.x) * 180) / Math.PI }
}

/** In grid px: one bead the way the arrow points on screen, ten with Shift; none for another key. */
export function arrowMove(view: ReferenceView, bead: number, event: Pick<KeyboardEvent, 'key' | 'shiftKey'>): ScreenPoint | undefined {
  const step = ARROW_STEPS[event.key]
  if (!step) return undefined
  const origin = view.gridToPoint(0, 0)
  const along = view.gridToPoint(1, 0)
  const reach = bead * (event.shiftKey ? 10 : 1) * Math.hypot(along.x - origin.x, along.y - origin.y)
  return screenToGrid(view, { x: origin.x + step[0] * reach, y: origin.y + step[1] * reach })
}
