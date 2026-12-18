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
  // Each step of weaving and finishing under its own name (ticket 1401).
  ...Object.fromEntries(Object.entries(BEAD_SKETCHES).map(([name, layout]) => [name, sketch(layout)])),
}
