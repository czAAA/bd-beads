import type { FrameSheet, Rect } from '../domain/canvas'
import type { FrameEdge } from '../domain/frame'
import type { CropHandle } from '../domain/convertSize'
import type { Rotation } from '../domain/grid'
import { HANDLE_PX, reachLimit } from './handleSizes'
import type { SurfaceView } from './surfaceView'

// Named by where they stand on screen; what one drags is the Frame's own edge, which a turned view carries to another
// side.
export type HandleId = 'top-left' | 'top' | 'top-right' | 'right' | 'bottom-right' | 'bottom' | 'bottom-left' | 'left'

export const CROP_HANDLE_PLACES: Record<CropHandle, HandleId> = {
  topLeft: 'top-left',
  top: 'top',
  topRight: 'top-right',
  right: 'right',
  bottomRight: 'bottom-right',
  bottom: 'bottom',
  bottomLeft: 'bottom-left',
  left: 'left',
}

export interface Handle {
  id: HandleId
  /** Its hit point, and the corner or edge middle its hot corner is drawn round. */
  x: number
  y: number
}

const ALL: readonly HandleId[] = ['top-left', 'top', 'top-right', 'right', 'bottom-right', 'bottom', 'bottom-left', 'left']
const CORNERS: readonly HandleId[] = ['top-left', 'top-right', 'bottom-right', 'bottom-left']

/** Round the Frame's line, not its beads: eight, or the four corners for touch. */
export function frameHandles(box: { x: number; y: number; width: number; height: number }, touch: boolean): Handle[] {
  const left = box.x
  const centreX = box.x + box.width / 2
  const right = box.x + box.width
  const top = box.y
  const centreY = box.y + box.height / 2
  const bottom = box.y + box.height
  const places: Record<HandleId, [number, number]> = {
    'top-left': [left, top],
    top: [centreX, top],
    'top-right': [right, top],
    right: [right, centreY],
    'bottom-right': [right, bottom],
    bottom: [centreX, bottom],
    'bottom-left': [left, bottom],
    left: [left, centreY],
  }
  return (touch ? CORNERS : ALL).map((id) => ({ id, x: places[id][0], y: places[id][1] }))
}

/** In screen px on each side. */
export interface Outset {
  top: number
  right: number
  bottom: number
  left: number
}

/** `--area-band`. The area's bar sits above the band, never on it, so the band shows only what is selected. */
const AREA_BAND_PX = 10
export const AREA_SHEET_OUTSET: Readonly<Outset> = { top: AREA_BAND_PX, right: AREA_BAND_PX, bottom: AREA_BAND_PX, left: AREA_BAND_PX }

export function outsetBox(box: { x: number; y: number; width: number; height: number }, outset: Outset): { x: number; y: number; width: number; height: number } {
  return { x: box.x - outset.left, y: box.y - outset.top, width: box.width + outset.left + outset.right, height: box.height + outset.top + outset.bottom }
}

/** On the Area sheet's outer edge, where they are drawn and grabbed alike. */
export function areaHandles(box: { x: number; y: number; width: number; height: number }, touch: boolean, outset: Outset): Handle[] {
  return frameHandles(outsetBox(box, outset), touch)
}

/** From a handle's centre: the drawn handle stays small, the target does not. */
const HIT_RADIUS_PX = HANDLE_PX.reach.fine
const TOUCH_HIT_RADIUS_PX = HANDLE_PX.reach.touch

/** `--area-bar-gap`: a mouse or pen's reach of the handles there, so they are drawn whole beside the bar and grabbed
 * where drawn, its touch targets too. */
export const AREA_BAR_GAP_PX = HIT_RADIUS_PX

/** Never more than a third of the shorter side, so a small rectangle keeps an inside to move. @internal Tests check
 * a handle's reach on its own. */
export function hitRadius(box: { width: number; height: number }, touch: boolean): number {
  return Math.min(touch ? TOUCH_HIT_RADIUS_PX : HIT_RADIUS_PX, reachLimit(box))
}

/** The nearest within `radius`, except that a corner in reach beats a nearer edge handle. @internal Tests check
 * which handle a press grabs on its own. */
export function handleAt(handles: readonly Handle[], point: { x: number; y: number }, radius: number): Handle | undefined {
  const reached = handles
    .map((handle) => ({ handle, distance: Math.hypot(point.x - handle.x, point.y - handle.y) }))
    .filter(({ distance }) => distance <= radius)
    .sort((a, b) => a.distance - b.distance)
  return (reached.find(({ handle }) => CORNERS.includes(handle.id)) ?? reached[0])?.handle
}

/** From the side as displayed to the side of the Frame it drags. */
const GRID_SIDE: Record<Rotation, Record<'top' | 'bottom' | 'left' | 'right', FrameEdge>> = {
  0: { top: 'top', bottom: 'bottom', left: 'left', right: 'right' },
  90: { top: 'left', right: 'top', bottom: 'right', left: 'bottom' },
  180: { top: 'bottom', bottom: 'top', left: 'right', right: 'left' },
  270: { top: 'right', right: 'bottom', bottom: 'left', left: 'top' },
}

/** In grid space. @internal Tests check which edges a handle moves, in every rotation. */
export function handleEdges(rotation: Rotation, id: HandleId): FrameEdge[] {
  const sides = id.split('-') as ('top' | 'bottom' | 'left' | 'right')[]
  return sides.map((side) => GRID_SIDE[rotation][side])
}

export type FramePress = { kind: 'handle'; edges: FrameEdge[] } | { kind: 'move' } | { kind: 'inside' } | { kind: 'outside' }

/** @internal Tests check a press on a bare rectangle on its own. */
export function boxPressAt(box: { x: number; y: number; width: number; height: number }, rotation: Rotation, point: { x: number; y: number }, touch: boolean): FramePress {
  const handle = handleAt(frameHandles(box, touch), point, hitRadius(box, touch))
  if (handle) {
    return { kind: 'handle', edges: handleEdges(rotation, handle.id) }
  }
  return { kind: pointInBox(box, point) ? 'inside' : 'outside' }
}

export function pointInBox(box: { x: number; y: number; width: number; height: number }, point: { x: number; y: number }): boolean {
  return point.x >= box.x && point.x <= box.x + box.width && point.y >= box.y && point.y <= box.y + box.height
}

export function frameHandleIdAt(frame: Rect | FrameSheet | undefined, surface: Pick<SurfaceView, 'frameBox'>, point: { x: number; y: number }, touch: boolean): HandleId | undefined {
  if (!frame) return undefined
  const box = surface.frameBox(frame)
  return handleAt(frameHandles(box, touch), point, hitRadius(box, touch))?.id
}

/** Reached for on the sheet, whose inside the band keeps clear. */
export function handleIdAt(box: { x: number; y: number; width: number; height: number }, point: { x: number; y: number }, touch: boolean, outset: Outset): HandleId | undefined {
  const sheet = outsetBox(box, outset)
  return handleAt(frameHandles(sheet, touch), point, hitRadius(sheet, touch))?.id
}

/** The band itself is the canvas's, as nothing but the bar is on it. */
export function areaPressAt(box: { x: number; y: number; width: number; height: number }, rotation: Rotation, point: { x: number; y: number }, touch: boolean, outset: Outset): FramePress {
  const id = handleIdAt(box, point, touch, outset)
  if (id) return { kind: 'handle', edges: handleEdges(rotation, id) }
  return { kind: pointInBox(box, point) ? 'inside' : 'outside' }
}

export const HANDLE_CURSORS: Record<HandleId, string> = {
  'top-left': 'nwse-resize',
  'bottom-right': 'nwse-resize',
  'top-right': 'nesw-resize',
  'bottom-left': 'nesw-resize',
  top: 'ns-resize',
  bottom: 'ns-resize',
  left: 'ew-resize',
  right: 'ew-resize',
}

/** A handle on the Frame's line wins over whatever lies under it. */
export function framePressAt(frame: Rect | FrameSheet | undefined, surface: Pick<SurfaceView, 'frameBox'>, rotation: Rotation, point: { x: number; y: number }, touch: boolean): FramePress {
  if (!frame) return { kind: 'outside' }
  return boxPressAt(surface.frameBox(frame), rotation, point, touch)
}
