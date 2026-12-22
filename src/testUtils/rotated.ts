import type { Project } from '../domain/project'
import { orientationOf } from '../domain/layerRecord'
import { turnedOrientation } from '../domain/canvasOrientation'
import { withLayers } from './layerFields'

export function turnedClockwise(project: Project): Project {
  return withLayers(project, { orientation: turnedOrientation(orientationOf(project), 90) })
}
