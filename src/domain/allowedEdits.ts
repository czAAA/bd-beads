import type { FrameRef } from './grid'
import { forEachChangedPosition, withColors, type BeadChange } from './canvas'
import { keepFinishedRows } from './rowProgress'
import type { Project } from './project'
import { frameGeometryOf } from './layers'
import { keepMarginClear } from './margin'
import { beadsOfLayer, withLayer, frameById, frameIdOf, framesOf } from './layerRecord'

/** Takes back finished rows, margin paint and beads outside a Custom frame's layout; `before` itself when nothing is
 * left. */
export function keepAllowedEdits(before: Project, after: Project): Project {
  const shaped = framesOf(after).reduce((kept, frame) => keepWhereBeadsAre(before, kept, frameIdOf(frame)), after)
  return keepMarginClear(before, keepFinishedRows(before, shaped))
}

/** Looks only at the positions the edit changed, and at none on a Frame without a shape: its geometry is its whole
 * rectangle, which every drawing command keeps to. */
function keepWhereBeadsAre(before: Project, after: Project, ref: FrameRef): Project {
  const beads = beadsOfLayer(after, ref)
  if (!beads || !frameById(after, ref)?.shape) {
    return after
  }
  const held = beadsOfLayer(before, ref) ?? {}
  // The Frame's own beads count from its top left; a Custom frame's from its layout's.
  const own = frameGeometryOf(after, ref)
  const framed: BeadChange[] = []
  forEachChangedPosition(held, beads, (row, column) => {
    if (beads[row]?.[column] !== undefined && !own.hasPosition({ row, column })) framed.push({ row, column, color: held[row]?.[column] ?? null })
  })
  return framed.length === 0 ? after : withLayer(after, ref, { beads: withColors(beads, framed) })
}
