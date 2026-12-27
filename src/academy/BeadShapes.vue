<script setup lang="ts">
import { formFactorName } from '../domain/beads'
import { drawnBead, SHAPES_FIGURE } from './beadForms'
import DrawnBead from './DrawnBead.vue'
import { THREAD_TAIL, wobblyLine } from './handDrawn'

// One bead of each shape on one thread, at one scale. Decoration only: the words beside it carry the meaning.
defineProps<{
  /** On a card: without the names. */
  unnumbered?: boolean
}>()

const { width: WIDTH, height: HEIGHT } = SHAPES_FIGURE
const SCALE = 29
const MIDDLE = 38
const NAME_Y = 92
/** Without the names the beads stand in the middle of the height. */
const UNNAMED_TOP = MIDDLE - HEIGHT / 2
const CENTRES = [40, 105, 170]

const beads = ['toho/cube/1.5mm', 'toho/round/11-0', 'miyuki/delica/11-0'].map((id, at) => {
  const bead = drawnBead(id)
  const half = (bead.widthMm * SCALE) / 2
  return { bead, name: formFactorName(bead.formFactor), x: CENTRES[at]!, left: CENTRES[at]! - half, right: CENTRES[at]! + half }
})
const [first, last] = [beads[0]!, beads.at(-1)!]
const stops = [first.left - THREAD_TAIL, first.left, first.right, beads[1]!.left, beads[1]!.right, last.left, last.right, last.right + THREAD_TAIL]
const thread = wobblyLine(stops.map((x) => ({ x, y: MIDDLE })), 11, 1)
</script>

<template>
  <svg class="bead-shapes" :viewBox="`0 ${unnumbered ? UNNAMED_TOP : 0} ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" aria-hidden="true" focusable="false">
    <path class="bead-shapes__thread" :d="thread" />
    <template v-for="{ bead, name, x } in beads" :key="bead.id">
      <DrawnBead :bead="bead" view="side" color="base" :x="x" :y="MIDDLE" :scale="SCALE" />
      <text v-if="!unnumbered" class="bead-shapes__name" :x="x" :y="NAME_Y" text-anchor="middle">{{ name }}</text>
    </template>
  </svg>
</template>

<style scoped>
.bead-shapes {
  display: block;
  flex: none;
  overflow: visible;
  fill: none;
  stroke-linecap: round;
}

.bead-shapes__thread {
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
}

.bead-shapes__name {
  fill: var(--ink);
  font: var(--type-control);
}
</style>
