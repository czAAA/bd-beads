import { createProject } from '../domain/createProject'
import { withFrameSheet } from '../domain/frameSheet'
import type { FrameId, GridPosition } from '../domain/grid'
import { frameIdOf, framesOf } from '../domain/layerRecord'
import { onCanvas } from './onCanvas'
import type { Project } from '../domain/project'
import { frameIdIn } from './frameId'

export const SECOND = frameIdOf({ id: 'second' })

/** What the app cannot make yet. The first Frame is 6 rows by 4 columns at 0, 0 (its margin rows -4 to 9, columns -4
 * to 7); the second at 20, 20 by default (its margin rows 16 to 29, columns 16 to 27). */
export function twoFrames(at: GridPosition = { row: 20, column: 20 }, second = { rows: 6, columns: 4 }): Project {
  const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 6, unit: 'beads' } })
  const first = withFrameSheet(base, onCanvas(base, { row: 0, column: 0, rows: 6, columns: 4, beads: {}, technique: 'loom' }), { frame: frameIdIn(base) })
  return withFrameSheet(first, onCanvas(first, { ...at, ...second, beads: {}, technique: 'loom' }), { frame: SECOND })
}

export const firstOf = (project: Project): FrameId => frameIdOf(framesOf(project)[0]!)
