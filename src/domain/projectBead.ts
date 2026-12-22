import { beadsDiffer, type Bead } from './beads'
import type { Layer } from './grid'
import { beadOfLayer, frameById, type Layered, weaveOfLayer, withLayer, wovenLayerOf } from './layerRecord'
import { touch, type Project } from './project'
import { beadCell, type BeadCell } from './weave'

/** From the woven layer's own copy; none for a Bead nobody knows. */
export function projectCell(project: Layered): BeadCell | undefined {
  return beadCell(beadOfLayer(project, wovenLayerOf(project)).bead, (weaveOfLayer(project, wovenLayerOf(project)) ?? weaveOfLayer(project, 'canvas')).technique)
}

/** The woven layer's own copy (ADR 0079), so a catalog change or a retired Bead leaves it alone. Undefined for an id
 * nobody knows; callers show a placeholder, not a raw id. */
export function resolveProjectBead(project: Layered): Bead | undefined {
  return beadOfLayer(project, wovenLayerOf(project)).bead
}

/** Without a Frame, always the Canvas's. Painted cells keep their hex and position, and no color comes or goes (ADR
 * 0103). The same Project for the Bead that layer already has. */
export function replaceBead(project: Project, bead: Bead, layer?: Layer): Project {
  const target = layer === 'canvas' ? 'canvas' : layer && frameById(project, layer) ? layer : wovenLayerOf(project)
  const own = beadOfLayer(project, target).bead
  if (own?.id === bead.id && !beadsDiffer(own, bead)) {
    return project
  }
  return touch(withLayer(project, target, { bead }), {})
}
