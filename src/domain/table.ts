import { nearestQuarterTurn, normalizedOrientation } from './canvasOrientation'
import type { FrameRef, Rotation } from './grid'
import { canvasOf, frameById, type Layered } from './layerRecord'

// In mm. The Canvas lies by its origin and orientation, a Frame by its centre and angle. The Table turn shows every
// layer turned together on screen; it is a view.

/** In mm along the Table's own axes, before the Table turn; the view's own points are in the Canvas's bead widths,
 * as laid on screen. */
export interface TablePoint {
  x: number
  y: number
}

/** Clockwise about the origin, with y running down, exact at a quarter turn. */
export function turnedPoint({ x, y }: TablePoint, degrees: number): TablePoint {
  const radians = (degrees * Math.PI) / 180
  const quarter = degrees % 90 === 0
  const cos = quarter ? Math.round(Math.cos(radians)) : Math.cos(radians)
  const sin = quarter ? Math.round(Math.sin(radians)) : Math.sin(radians)
  return { x: x * cos - y * sin || 0, y: x * sin + y * cos || 0 }
}

/** To a millionth of a mm, as a file stores a centre, so the Project reads back the same as it is written. */
export function roundedMm(value: number): number {
  return Math.round(value * 1e6) / 1e6 || 0
}

/** In degrees clockwise, 0 when upright. */
export function tableTurnOf(project: Layered): number {
  return canvasOf(project).tableTurn ?? 0
}

/** Its own quarter turn on the Table and the Table turn. @internal Tests ask the Canvas angle on screen directly. */
export function canvasAngleOf(project: Layered): number {
  return normalizedOrientation(canvasOf(project).orientation + tableTurnOf(project))
}

/** 0 for a Frame the Project lacks. The way its rows run as seen, its rulers, its sizes as seen and its exports go
 * by it; the Table turn changes none of them. */
export function frameQuarterTurnOf(project: Layered, frame: FrameRef): Rotation {
  return nearestQuarterTurn(frameById(project, frame)?.angle ?? 0)
}

/** On screen: its own quarter turn and the Table turn; with no Frame, the Canvas's, as a new Frame would lie. */
export function frameAngleOf(project: Layered, frame: FrameRef): number {
  const held = frameById(project, frame)
  return held ? normalizedOrientation(held.angle + tableTurnOf(project)) : canvasAngleOf(project)
}
