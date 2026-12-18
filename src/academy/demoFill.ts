import type { BeadMap } from '../domain/canvas'
import type { GridPosition } from '../domain/grid'
import { firstFrameId, layerOf, withLayer } from '../domain/layerRecord'
import type { Project } from '../domain/project'
import { frameRowOrder } from '../domain/rowProgress'

// An Academy live demo fills its Frame one bead at a time (ticket 1397; Academy card, Live demo): in the order the
// Frame is woven, pass by pass and along each pass, as its Row progress counts them.

/** The Frame's beads in the order they are woven: every position of its first pass that holds a bead, then its second's. */
export function fillOrder(project: Project): GridPosition[] {
  const frame = firstFrameId(project)
  const beads = layerOf(project, frame)?.beads ?? {}
  const order = frameRowOrder(project, frame)
  return Array.from({ length: order.count }, (_, pass) => order.positionsOf(pass)).flatMap((positions) => positions.filter(({ row, column }) => beads[row]?.[column] !== undefined))
}

/** The Project with only the first `count` beads of `order` in its Frame, the rest of the Frame empty. */
export function filledTo(project: Project, order: readonly GridPosition[], count: number): Project {
  const frame = firstFrameId(project)
  const all = layerOf(project, frame)?.beads ?? {}
  const beads: BeadMap = {}
  for (const { row, column } of order.slice(0, count)) (beads[row] ??= {})[column] = all[row]![column]!
  return withLayer(project, frame, { beads })
}
