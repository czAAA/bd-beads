<script setup lang="ts">
import { formFactorName } from '../domain/beads'
import { drawnBead, SHAPES_FIGURE } from './beadForms'
import DrawnBead from './DrawnBead.vue'

// One bead of each shape, at one scale. Decoration only: the words beside it carry the meaning.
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
  return { bead, name: formFactorName(bead.formFactor), x: CENTRES[at]! }
})
</script>

<template>
  <svg class="bead-shapes" :viewBox="`0 ${unnumbered ? UNNAMED_TOP : 0} ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" aria-hidden="true" focusable="false">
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

.bead-shapes__name {
  fill: var(--ink);
  font: var(--type-control);
}
</style>
