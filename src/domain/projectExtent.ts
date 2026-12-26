import { beadBounds, frameDimensions, type Rect } from './canvas'
import { laidRect, seenSize } from './frameOrientation'
import { frameShapeOf } from './frameShape'
import type { GridDimensions, GridPosition, FrameRef } from './grid'
import { beadsOfLayer, type Layered, frameById } from './layerRecord'
import { projectCell } from './projectBead'

/** As it lies on the Canvas (turned); without a Frame, the smallest box round the beads (nothing for an empty
 * Canvas). */
export function projectFrame(project: Layered, ref: FrameRef): Rect {
  const frame = frameById(project, ref)
  if (frame) return laidRect({ ...frame, ...(frame.quarterTurns ? { cell: projectCell(project) } : {}) })
  return beadBounds(beadsOfLayer(project, 'canvas')) ?? { row: 0, column: 0, columns: 0, rows: 0 }
}

/** As the Frame lies: what the rulers and the printed pages number. */
export function projectDimensions(project: Layered, ref: FrameRef): GridDimensions {
  return frameDimensions(projectFrame(project, ref))
}

/** The Frame's Width and Height as seen (a turned plain Frame's own swapped), or the box round the beads. */
export function shownDimensions(project: Layered, ref: FrameRef): GridDimensions {
  const frame = frameById(project, ref)
  return frame ? seenSize(frame) : projectDimensions(project, ref)
}

/** In the Frame's own rows and columns: what the printed chart, the Word chart and the tech line are trimmed to. None
 * for a Frame with no beads, or with a Frame shape, whose beads keep no rows and columns. */
export function paintedFrameBox(project: Layered, ref: FrameRef): Rect | undefined {
  const frame = frameById(project, ref)
  if (!frame || frameShapeOf(frame)) return undefined
  return beadBounds(beadsOfLayer(project, ref)!)
}

/** Anywhere when there is no box (a Frame `paintedFrameBox` does not trim). */
export function inBox(box: Rect | undefined, { row, column }: GridPosition): boolean {
  return !box || (row >= box.row && row < box.row + box.rows && column >= box.column && column < box.column + box.columns)
}
