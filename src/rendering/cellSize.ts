import { describeWeave, type BeadCell, type Technique } from '../domain/weave'

// Apart from the Surface view so the Custom frame's view can size its beads without importing it back.

export interface Size {
  width: number
  height: number
}

// At zoom 1, the Project renderer's own size, so every layer lines up with what is drawn.
export const CELL_SIZE_PX = 20

/** In grid px: square, except where the Technique draws beads longer than they are wide or a Bead has its own
 * proportions. */
export function cellSizePx(technique: Technique, cell?: BeadCell): Size {
  return { width: CELL_SIZE_PX, height: CELL_SIZE_PX * describeWeave({ technique, cell }).cellAspect }
}
