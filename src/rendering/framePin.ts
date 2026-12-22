import { nearestQuarterTurn, normalizedOrientation } from '../domain/canvasOrientation'
import { frameCentreOnCanvas } from '../domain/framePlacement'
import type { FrameRef, Rotation } from '../domain/grid'
import { frameById, layerOf, type Layered } from '../domain/layerRecord'
import { placedFrame } from '../domain/layerWeave'
import { frameAngleOf } from '../domain/table'
import { CELL_SIZE_PX } from './cellSize'
import { frameMiddlePx, type Scroll, type SurfaceView } from './surfaceView'

/** Its nearest on the Table, less its own turns. */
export function frameRotation(project: Layered, ref: FrameRef): Rotation {
  const angle = frameAngleOf(project, ref)
  return normalizedOrientation(nearestQuarterTurn(angle) - 90 * (frameById(project, ref)?.quarterTurns ?? 0)) as Rotation
}

export function frameCentreIn(project: Layered, view: SurfaceView, ref: FrameRef): Scroll {
  const centre = frameCentreOnCanvas(project, ref)!
  return view.gridToPoint(centre.x * CELL_SIZE_PX, centre.y * CELL_SIZE_PX)
}

/** Its own drawing holds the Frame from its first position's corner. */
export function frameMiddleIn(project: Layered, view: SurfaceView, ref: FrameRef): Scroll {
  const middle = frameMiddlePx(placedFrame(project, ref)!, layerOf(project, 'canvas').weave.cell)
  return view.gridToPoint(middle.x, middle.y)
}
