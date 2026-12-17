<script setup lang="ts">
import { computed } from 'vue'
import { techniqueGeometry, type Technique } from '../domain/weave'

// A small piece of beads (ticket 1394; Academy card, Article card): a From pattern to piece Article's picture, three
// rows of Delicas laid as its Technique's geometry staggers them, a plain grid for every Technique. Decoration only.
const props = defineProps<{ technique: Technique | 'all' }>()

/** A bead's box, a Delica seen from above, and the gap of thread between beads. */
const [BEAD_W, BEAD_H, GAP] = [9, 10, 1]
const [COLUMNS, ROWS] = [7, 3]
/** The band's colors, by row and column: a stripe of `accent` through `muted` with an `accent-2` bead at its heart. */
const color = (row: number, column: number) =>
  row === 1 && column === 3 ? 'accent-2' : row === 1 || (row + column) % 4 === 0 ? 'accent' : 'muted'

const beads = computed(() => {
  // Every Technique's piece is a plain grid.
  const geometry = props.technique === 'all' ? undefined : techniqueGeometry(props.technique)
  return Array.from({ length: ROWS * COLUMNS }, (_, at) => {
    const [row, column] = [Math.floor(at / COLUMNS), at % COLUMNS]
    const drop = geometry?.kind === 'columns' && column % 2 ? geometry.shift * (BEAD_H + GAP) : 0
    const shift = geometry?.kind === 'rows' && row % 2 ? geometry.shift * (BEAD_W + GAP) : 0
    return { x: column * (BEAD_W + GAP) + shift, y: row * (BEAD_H + GAP) + drop, color: color(row, column) }
  })
})
const width = COLUMNS * (BEAD_W + GAP) + (BEAD_W + GAP) / 2
const height = ROWS * (BEAD_H + GAP) + (BEAD_H + GAP) / 2
</script>

<template>
  <svg class="bead-piece" :viewBox="`-1 -1 ${width + 2} ${height + 2}`" :width="width + 2" :height="height + 2" aria-hidden="true" focusable="false">
    <rect v-for="(bead, at) in beads" :key="at" :class="`bead-piece__bead--${bead.color}`" :x="bead.x" :y="bead.y" :width="BEAD_W" :height="BEAD_H" rx="2" />
  </svg>
</template>

<style scoped>
.bead-piece rect {
  stroke: var(--bead-seam);
  stroke-width: 1;
}

.bead-piece__bead--accent {
  fill: var(--accent);
}

.bead-piece__bead--accent-2 {
  fill: var(--accent-2);
}

.bead-piece__bead--muted {
  fill: var(--muted);
}
</style>
