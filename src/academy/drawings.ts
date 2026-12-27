import { defineComponent, h, type Component } from 'vue'
import BandLength from './BandLength.vue'
import BeadSizes from './BeadSizes.vue'
import BeadsOnGrid from './BeadsOnGrid.vue'
import ThreadLength from './ThreadLength.vue'
import BeadSketch from './BeadSketch.vue'
import ZipDrawing from './ZipDrawing.vue'
import { BEAD_SKETCHES, type BeadSketchLayout } from './beadSketch'
import { CLASP_FIGURES } from './claspFigures'
import { ZIP_FIGURES, type ZipFigure } from './zipFigures'

const sketch = (layout: BeadSketchLayout): Component => defineComponent(() => () => h(BeadSketch, { sketch: layout }))
const zip = (figure: ZipFigure): Component => defineComponent(() => () => h(ZipDrawing, { figure }))

// A `::drawing[name]` with no entry here fails articles.test.ts, so a drawing is never shown blank.
export const DRAWINGS: Record<string, Component> = {
  'bead-sizes': BeadSizes,
  'beads-on-grid': BeadsOnGrid,
  'thread-length': ThreadLength,
  'band-length': BandLength,
  ...Object.fromEntries(Object.entries(BEAD_SKETCHES).map(([name, layout]) => [name, sketch(layout)])),
  ...Object.fromEntries(Object.entries({ ...ZIP_FIGURES, ...CLASP_FIGURES }).map(([name, figure]) => [name, zip(figure)])),
}
