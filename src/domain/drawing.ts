import { withColors, type BeadMap, type FrameSheet } from './canvas'
import type { GridPosition } from './grid'
import { hasProjectBeads } from './layerBeads'
import type { LayerSheet } from './layers'
import { canvasOf, frameById, frameIdOf, framesOf, withLayer } from './layerRecord'
import { withFrameSheet } from './frameSheet'
import { startOrientation } from './weave'
import { touch, type Project } from './project'
import { rowProgressStarted } from './rowProgress'

/** One edit, so a whole stroke is one undo step. A Frame is painted only where its geometry has a position, the open
 * Canvas anywhere. The same beads back if nothing changes; only the touched rows are copied. */
export function paintCells({ beads, geometry, edge }: LayerSheet, positions: GridPosition[], color: string | null): BeadMap {
  const targets = !edge ? positions : positions.filter((position) => geometry.hasPosition(position))
  return withColors(beads, targets.map((position) => ({ ...position, color })))
}

/** Name, size, Technique, Bead and Frames stay, each Frame's centre and turn as they were; the Canvas turns as a new
 * Project starts it. Ignores the Row progress lock. The same instance if already so. */
export function deleteAll(project: Project): Project {
  const frames = framesOf(project).map(frameIdOf)
  const turn = startOrientation(canvasOf(project).technique)
  const settled = frames.every((id) => {
    const frame = frameById(project, id)!
    return !frame.folded && !rowProgressStarted(project, id)
  })
  if (!hasProjectBeads(project) && settled && canvasOf(project).orientation === turn && !canvasOf(project).tableTurn) {
    return project
  }

  const { tableTurn: _turn, ...canvas } = canvasOf(project)
  const turned = { ...project, layers: [{ ...canvas, orientation: turn }, ...project.layers.slice(1)] as Project['layers'] }
  const unfolded = frames.reduce((next, id) => withFrameSheet(next, { ...withoutFolded(frameById(next, id)!), rowProgress: 0, rowStart: undefined }, { frame: id }), turned)
  const emptied = frames.reduce((next, id) => withLayer(next, id, { beads: {} }), withLayer(unfolded, 'canvas', { beads: {} }))
  return touch(emptied, {})
}

function withoutFolded<T extends FrameSheet>({ folded: _folded, ...frame }: T): Omit<T, 'folded'> {
  return frame
}
