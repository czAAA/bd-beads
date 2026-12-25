<script setup lang="ts">
import { CHART_COLUMNS, CHART_ROWS, PROMISE_BEADS, chartBeads } from './coffeeChart'

defineProps<{
  /** The one color whose beads stay while the others dim. */
  pointed?: string
}>()

// The drawing's units are px at the app's 18px root: a cell is 1rem, a ruler's room 28.
const CELL = 18
const ROOM = 28
const RIGHT = ROOM + CHART_COLUMNS * CELL
const BOTTOM = ROOM + CHART_ROWS * CELL
/** Column and row 1 and every fifth. */
const numbers = (count: number) => [1, ...Array.from({ length: Math.floor(count / 5) }, (_, i) => (i + 1) * 5)]
const across = (column: number) => ROOM + column * CELL
const down = (row: number) => ROOM + row * CELL
const colors = Object.values(PROMISE_BEADS).map(({ letter, color }) => ({ letter, color, beads: chartBeads.get(letter) ?? [] }))
</script>

<template>
  <!-- Half a bead's room past the last column, for its number. -->
  <svg class="coffee-chart" :viewBox="`0 0 ${RIGHT + 8} ${BOTTOM}`" aria-hidden="true" data-testid="homepage-coffee-chart">
    <line v-for="column in CHART_COLUMNS + 1" :key="`c${column}`" class="coffee-chart__line" :x1="across(column - 1)" :y1="ROOM" :x2="across(column - 1)" :y2="BOTTOM" />
    <line v-for="row in CHART_ROWS + 1" :key="`r${row}`" class="coffee-chart__line" :x1="ROOM" :y1="down(row - 1)" :x2="RIGHT" :y2="down(row - 1)" />
    <text v-for="column in numbers(CHART_COLUMNS)" :key="`cn${column}`" class="coffee-chart__number" text-anchor="middle" :x="across(column - 0.5)" :y="ROOM - 8">{{ column }}</text>
    <text v-for="row in numbers(CHART_ROWS)" :key="`rn${row}`" class="coffee-chart__number" text-anchor="end" :x="ROOM - 8" :y="down(row - 0.5) + 4">{{ row }}</text>
    <g
      v-for="{ letter, color, beads } in colors"
      :key="letter"
      class="coffee-chart__beads"
      :class="{ 'coffee-chart__beads--dimmed': pointed && pointed !== letter }"
      :style="{ fill: `var(${color})` }"
      :data-bead="letter"
    >
      <!-- A square that leaves 1px to its neighbours, its corners rounded 20%. -->
      <rect v-for="{ column, row } in beads" :key="`${column}.${row}`" :x="across(column) + 0.5" :y="down(row) + 0.5" :width="CELL - 1" :height="CELL - 1" rx="3.5" />
    </g>
  </svg>
</template>

<style scoped>
.coffee-chart {
  display: block;
  width: 34rem;
  height: auto;
  aspect-ratio: 612 / 532;
}

.coffee-chart__line {
  stroke: var(--line);
  stroke-width: 1;
  shape-rendering: crispEdges;
}

.coffee-chart__number {
  font: var(--type-ruler);
  fill: var(--muted);
}

.coffee-chart__beads {
  transition: opacity var(--duration-base) var(--ease-standard);
}

.coffee-chart__beads--dimmed {
  opacity: 0.25;
}

@media (prefers-reduced-motion: reduce) {
  .coffee-chart__beads {
    transition: none;
  }
}
</style>
