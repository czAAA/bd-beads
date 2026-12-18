import { defineComponent, h, type Component } from 'vue'
import NeedleThroughBead from './NeedleThroughBead.vue'
import BeadSketch from './BeadSketch.vue'
import { BEAD_SKETCHES, type BeadSketchLayout } from './beadSketch'

/** A sketch of weaving or finishing as a drawing an Article can name (ticket 1401). */
const sketch = (layout: BeadSketchLayout): Component => defineComponent(() => () => h(BeadSketch, { sketch: layout }))

// The HandDrawn drawings an Article may name with `::drawing[name]` (ticket 1396; HandDrawn card): one entry each. A
// name no entry has fails articles.test.ts, so a drawing is never shown blank.
export const DRAWINGS: Record<string, Component> = {
  'needle-through-bead': NeedleThroughBead,
  'peyote-first-string': sketch(BEAD_SKETCHES['peyote-first-string']),
  'peyote-row-three': sketch(BEAD_SKETCHES['peyote-row-three']),
  'peyote-row-four': sketch(BEAD_SKETCHES['peyote-row-four']),
  'peyote-next-bead': sketch(BEAD_SKETCHES['peyote-next-bead']),
  'peyote-zip': sketch(BEAD_SKETCHES['peyote-zip']),
  'weave-in-tail': sketch(BEAD_SKETCHES['weave-in-tail']),
  'half-hitch': sketch(BEAD_SKETCHES['half-hitch']),
  'slide-clasp': sketch(BEAD_SKETCHES['slide-clasp']),
}
