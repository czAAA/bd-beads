import { isFrameLayer, type Layer } from './grid'
import { frameById, withLayer } from './layerRecord'
import { layerWeave, sameWeave, weaveOf } from './layerWeave'
import { touch, type Project } from './project'
import { mod, staggerOf, staggerStartOf } from './stagger'
import type { Technique, TechniqueSettings, Weave } from './weave'

// Every Technique has a position at each row and column, so a switch keeps every bead where it is (ADR 0038).

/** Another Technique with any settings given for it, or the same with other settings. */
export type WeaveChange = { technique: Technique; techniqueSettings?: TechniqueSettings } | { techniqueSettings: TechniqueSettings }

/** Each setting given replaces the layer's, the rest are held as `heldSettings` says (another Technique's Drop
 * stays, one the Technique describes and the layer lacks is its default). */
export function switchedWeave(current: Weave, technique: Technique, settings: TechniqueSettings = {}): Weave {
  const switched = weaveOf({ technique, techniqueSettings: { ...current.techniqueSettings, ...settings } })
  // The stagger's start stays where lines stagger the same way, on a whole stitch of the new Drop.
  const [was, now] = [staggerOf(current), staggerOf(switched)]
  const start = was && now && was.along === now.along ? staggerStartOf(current) - mod(staggerStartOf(current), now.drop) : 0
  return start ? weaveOf({ ...switched, staggerStart: start }) : switched
}

/** Its beads, and a Frame's Folded ones, keep their row and column. The same Project where the Weave lays positions
 * out as before, or the layer is a Frame the Project lacks. */
export function withWeave(project: Project, layer: Layer, change: WeaveChange): Project {
  const current = layerWeave(project, layer)
  const weave = switchedWeave(current, 'technique' in change ? change.technique : current.technique, change.techniqueSettings)
  if ((isFrameLayer(layer) && !frameById(project, layer)) || sameWeave(current, weave)) {
    return project
  }
  return touch(withLayer(project, layer, { weave }), {})
}
