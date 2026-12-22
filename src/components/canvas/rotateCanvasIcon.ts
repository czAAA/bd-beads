import { findBead } from '../../domain/beads'
import { beadIdOfLayer, beadOfLayer, wovenLayerOf, type Layered } from '../../domain/layerRecord'
import { rotateBeadIcon, type IconName } from '../ui/icons'

/** The Form factor of the Frame's Bead when there is a Frame, else the Canvas's, read from the Project's own copy,
 * else the catalog's; one with no drawing keeps the plain `rotate-canvas`. */
export function rotateCanvasIcon(project: Layered): IconName {
  const formFactor = (beadOfLayer(project, wovenLayerOf(project)).bead ?? findBead(beadIdOfLayer(project, wovenLayerOf(project))))?.formFactor
  return rotateBeadIcon(formFactor?.id)
}
