<script setup lang="ts">
import { formFactorName, type Bead } from '../domain/beads'
import DrawnBead from './DrawnBead.vue'

// One maker's shapes side by side, at one scale. Decoration only: the words beside it carry the meaning.
const props = defineProps<{
  beads: Bead[]
  width: number
  height: number
  /** On a card: without the names. */
  unnumbered?: boolean
}>()

const SCALE = 29
const MIDDLE = 38
const NAME_Y = 92
/** Centre to centre: each bead's short thread stays clear of the next one's. */
const APART = 78

const first = (props.width - APART * (props.beads.length - 1)) / 2
const placed = props.beads.map((bead, at) => ({ bead, name: formFactorName(bead.formFactor), x: first + at * APART }))
/** Without the names the beads stand in the middle of the height. */
const unnamedTop = MIDDLE - props.height / 2
</script>

<template>
  <svg class="bead-shapes" :viewBox="`0 ${unnumbered ? unnamedTop : 0} ${width} ${height}`" :width="width" :height="height" aria-hidden="true" focusable="false">
    <template v-for="{ bead, name, x } in placed" :key="bead.id">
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
