import { defineComponent, h, type Component } from 'vue'
import BeadSizes from './BeadSizes.vue'
import BeadsOnGrid from './BeadsOnGrid.vue'
import ZipRing from './ZipRing.vue'
import ThreadLength from './ThreadLength.vue'
import BeadSketch from './BeadSketch.vue'
import { BEAD_SKETCHES, type BeadSketchLayout } from './beadSketch'

const sketch = (layout: BeadSketchLayout): Component => defineComponent(() => () => h(BeadSketch, { sketch: layout }))

// A `::drawing[name]` with no entry here fails articles.test.ts, so a drawing is never shown blank.
export const DRAWINGS: Record<string, Component> = {
  'bead-sizes': BeadSizes,
  'beads-on-grid': BeadsOnGrid,
  'zip-ring': ZipRing,
  'thread-length': ThreadLength,
  ...Object.fromEntries(Object.entries(BEAD_SKETCHES).map(([name, layout]) => [name, sketch(layout)])),
}
