import type { Project } from '../domain/project'
import { orientationOf } from '../domain/layerRecord'
import { turnedOrientation } from '../domain/canvasOrientation'
import { withLayers } from './layerFields'

/** One quarter, the Canvas's orientation. */
export function turnedClockwise(project: Project): Project {
  return withLayers(project, { orientation: turnedOrientation(orientationOf(project), 90) })
}
