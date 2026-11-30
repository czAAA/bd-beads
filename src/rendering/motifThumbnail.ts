import { withColors } from '../domain/canvas'
import { createProject } from '../domain/createProject'
import { DEFAULT_BEAD, findBead } from '../domain/beads'
import { firstFrameId, withLayer } from '../domain/layerRecord'
import type { Motif } from '../domain/shelf'
import { thumbnailPixels, type ThumbnailImage } from './projectThumbnail'

/** A Motif's picture (spec 1284): its beads as a new Canvas of its Weave lays them, drawn as a Project's thumbnail. */
export function motifPixels(motif: Motif, size: number): ThumbnailImage {
  const beadId = findBead(motif.beadId) ? motif.beadId : DEFAULT_BEAD.id
  const blank = createProject({ technique: motif.technique, techniqueSettings: motif.gridSettings, beadId })
  const project = withLayer(blank, 'canvas', { beads: withColors({}, motif.cells) })
  return thumbnailPixels(project, size, firstFrameId(project))
}
