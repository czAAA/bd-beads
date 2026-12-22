import type { BeadMap } from '../domain/canvas'
import type { GridPosition } from '../domain/grid'
import { firstFrameId, layerOf, withLayer } from '../domain/layerRecord'
import type { Project } from '../domain/project'
import { frameRowOrder } from '../domain/rowProgress'

/** Every position of its first pass that holds a bead, then its second's, as its Row progress counts them. */
export function fillOrder(project: Project): GridPosition[] {
  const frame = firstFrameId(project)
  const beads = layerOf(project, frame)?.beads ?? {}
  const order = frameRowOrder(project, frame)
  return Array.from({ length: order.count }, (_, pass) => order.positionsOf(pass)).flatMap((positions) => positions.filter(({ row, column }) => beads[row]?.[column] !== undefined))
}

export function filledTo(project: Project, order: readonly GridPosition[], count: number): Project {
  const frame = firstFrameId(project)
  const all = layerOf(project, frame)?.beads ?? {}
  const beads: BeadMap = {}
  for (const { row, column } of order.slice(0, count)) (beads[row] ??= {})[column] = all[row]![column]!
  return withLayer(project, frame, { beads })
}
