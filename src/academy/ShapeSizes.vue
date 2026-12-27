<script setup lang="ts">
import { computed } from 'vue'
import type { Bead } from '../domain/beads'
import { useI18n } from '../i18n/useI18n'
import { ESTIMATED_LENGTHS } from './beadForms'
import DrawnBead from './DrawnBead.vue'

// Every size of one maker's shape at one scale, each from its side and under it from its end, its figures from the Bead
// data. Decoration only: the words beside it carry the meaning.
const props = defineProps<{ beads: Bead[] }>()

const { t, locale } = useI18n()

/** Px to 1 mm: TOHO's eight Rounds fit the Article's column. */
const SCALE = 19
/** The words at the left. */
const WORDS = 92
/** Room for a figure under the smallest bead. */
const NARROWEST = 36
const GAP = 8
const PAD = 6
const BETWEEN = 14
const LINES = { size: 24, height: 44, length: 62 }

// A Drawing's beads never change once it is shown.
const tallest = Math.max(...props.beads.map((bead) => bead.heightMm)) * SCALE
const SIDE_Y = PAD + tallest / 2
const END_Y = SIDE_Y + tallest + BETWEEN
const FOOT = END_Y + tallest / 2
let left = WORDS
const columns = props.beads.map((bead) => {
  const width = Math.max(bead.heightMm * SCALE, NARROWEST)
  const x = left + width / 2
  left += width + GAP
  return { bead, x }
})
const WIDTH = Math.ceil(left - GAP + PAD)
const HEIGHT = Math.ceil(FOOT + LINES.length + PAD)

const brand = props.beads[0]!.brand.name
const words = computed(() => ({ height: `${t.value.academy.beadSizes.height}, ${t.value.form.unitMm}`, length: `${t.value.academy.beadSizes.length}, ${t.value.form.unitMm}` }))
const figure = (mm: number) => mm.toLocaleString(locale.value, { minimumFractionDigits: 1 })
</script>

<template>
  <svg class="shape-sizes" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" aria-hidden="true" focusable="false">
    <text class="shape-sizes__name" x="0" :y="FOOT + LINES.size">{{ brand }}</text>
    <text class="shape-sizes__word" x="0" :y="FOOT + LINES.height">{{ words.height }}</text>
    <text class="shape-sizes__word" x="0" :y="FOOT + LINES.length">{{ words.length }}</text>
    <g v-for="{ bead, x } in columns" :key="bead.id" text-anchor="middle">
      <DrawnBead :bead="bead" view="side" color="this-one" :x="x" :y="SIDE_Y" :scale="SCALE" />
      <DrawnBead :bead="bead" view="end" color="this-one" :x="x" :y="END_Y" :scale="SCALE" />
      <text class="shape-sizes__name" :x="x" :y="FOOT + LINES.size">{{ bead.size }}</text>
      <text class="shape-sizes__figure" :x="x" :y="FOOT + LINES.height">{{ figure(bead.heightMm) }}</text>
      <text class="shape-sizes__figure" :x="x" :y="FOOT + LINES.length">{{ ESTIMATED_LENGTHS.has(bead.id) ? '~' : '' }}{{ figure(bead.widthMm) }}</text>
    </g>
  </svg>
</template>

<style scoped>
.shape-sizes {
  display: block;
  flex: none;
  overflow: visible;
}

.shape-sizes__name {
  fill: var(--ink);
  font: var(--type-control);
}

.shape-sizes__figure {
  fill: var(--ink);
  font: var(--type-meta);
}

.shape-sizes__word {
  fill: var(--muted);
  font: var(--type-meta-small);
}
</style>
