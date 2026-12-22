import { colorAt } from '../domain/canvas'
import type { GridPosition, FrameRef } from '../domain/grid'
import { gridGeometry, type LayerGeometry } from '../domain/layerGeometry'
import { frameGeometryOf } from '../domain/layers'
import { frameWeave } from '../domain/layerWeave'
import { projectDimensions, projectFrame } from '../domain/projectExtent'
import { type DrawnProject } from './projectRenderer'
import { OPEN_EXTENT, projectExtentPx, type Extent } from './surfaceView'
import { beadsOfLayer, frameById } from '../domain/layerRecord'

// On the Canvas positions count from row 0, column 0; drawn on its own (export, picture, Homepage) the Project is the
// Frame with its first bead at (0, 0). A surface builds it once.
export interface Space {
  open: boolean
  /** The Frame's first row and column in this space's own coordinates, and its size. */
  origin: GridPosition
  columns: number
  rows: number
  hasFrame: boolean
  // Added to a position in this space, gives the bead's address: nothing on the Canvas, the Frame's first on its own.
  toAbsolute: GridPosition
  /** Nothing on the Canvas, the box round the Frame's beads on its own. */
  extent: Extent
}

export function spaceOf(project: DrawnProject, open: boolean, ref: FrameRef): Space {
  const frame = projectFrame(project, ref)
  const { columns, rows } = frame
  return {
    open,
    origin: open ? { row: frame.row, column: frame.column } : { row: 0, column: 0 },
    columns,
    rows,
    hasFrame: !open || frameById(project, ref) !== undefined,
    toAbsolute: open ? { row: 0, column: 0 } : { row: frame.row, column: frame.column },
    extent: open ? OPEN_EXTENT : projectExtentPx(frameWeave(project, ref).technique, columns, rows, frameWeave(project, ref).cell),
  }
}

/** The Frame's, as its Bead draws it, or for a Canvas without one its Weave's over the box round its beads, from the
 * box's first position. */
export function geometryDrawnAlone(project: DrawnProject, ref: FrameRef): LayerGeometry {
  if (frameById(project, ref)) return frameGeometryOf(project, ref)
  const { rows, columns } = projectDimensions(project, ref)
  return gridGeometry(frameWeave(project, ref), { row: 0, column: 0, rows, columns })
}

/** The Frame's own beads count from its first row and column whichever space it is drawn in. A hex, or null where
 * nothing is painted. */
export function beadInSpace(project: DrawnProject, space: Space, row: number, column: number, ref: FrameRef): string | null {
  const frame = frameById(project, ref)
  const inside = !space.open && row >= space.origin.row && row < space.origin.row + space.rows && column >= space.origin.column && column < space.origin.column + space.columns
  return frame && inside
    ? colorAt(beadsOfLayer(project, ref)!, row - space.origin.row, column - space.origin.column)
    : colorAt(beadsOfLayer(project, 'canvas'), space.toAbsolute.row + row, space.toAbsolute.column + column)
}

export function inSpace(space: Space, row: number, column: number): boolean {
  return space.open || (row >= 0 && row < space.rows && column >= 0 && column < space.columns)
}

// For the layers that only need the Canvas's geometry (the rulers): every position real, none yet drawn.
export const OPEN_SPACE: Space = { open: true, origin: { row: 0, column: 0 }, columns: 0, rows: 0, hasFrame: false, toAbsolute: { row: 0, column: 0 }, extent: OPEN_EXTENT }
