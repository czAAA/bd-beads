<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from '../i18n/useI18n'
import { ESTIMATED_LENGTHS, type SizeRow } from './beadForms'
import DrawnBead from './DrawnBead.vue'
import { THREAD_TAIL, wobblyLine } from './handDrawn'

// Every size of one shape at one scale, a row for each maker, its figures from the Bead data under each bead. Decoration
// only: the words beside it carry the meaning.
const props = defineProps<{ rows: SizeRow[] }>()

const { t, locale } = useI18n()

/** Px to 1 mm: TOHO's eight Rounds fit the Article's column. */
const SCALE = 24
/** The words at the left. */
const WORDS = 84
/** Room for a figure under the smallest bead. */
const NARROWEST = 36
const GAP = 12
const PAD = 6
const LINES = { size: 24, height: 44, length: 62 }
const BETWEEN = 32

// A Drawing's beads never change once it is shown.
let top = PAD
const rows = props.rows.map(({ brand, beads, end }, at) => {
  const tallest = Math.max(...beads.map((bead) => bead.heightMm)) * SCALE
  const middle = top + tallest / 2
  const foot = top + tallest
  let left = WORDS + THREAD_TAIL
  const place = (width: number) => {
    const column = Math.max(width, NARROWEST)
    const x = left + column / 2
    left += column + GAP
    return x
  }
  const strung = beads.map((bead) => ({ bead, x: place(bead.widthMm * SCALE) }))
  const half = (index: number) => (strung.at(index)!.bead.widthMm * SCALE) / 2
  const stops = [strung[0]!.x - half(0) - THREAD_TAIL, ...strung.map(({ x }) => x), strung.at(-1)!.x + half(-1) + THREAD_TAIL]
  const thread = wobblyLine(stops.map((x) => ({ x, y: middle })), 11 + at, 1)
  if (end) left += THREAD_TAIL + GAP
  const seenFromEnd = end && { bead: end, x: place(end.heightMm * SCALE) }
  top = foot + LINES.length + BETWEEN
  return { brand, strung, thread, end: seenFromEnd, middle, foot, right: Math.max(left - GAP, stops.at(-1)!) }
})
const WIDTH = Math.ceil(Math.max(...rows.map(({ right }) => right)) + PAD)
const HEIGHT = Math.ceil(top - BETWEEN + PAD)

const words = computed(() => ({ height: `${t.value.academy.beadSizes.height}, ${t.value.form.unitMm}`, length: `${t.value.academy.beadSizes.length}, ${t.value.form.unitMm}` }))
const figure = (mm: number) => mm.toLocaleString(locale.value, { minimumFractionDigits: 1 })
</script>

<template>
  <svg class="bead-size-rows" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" aria-hidden="true" focusable="false">
    <g v-for="{ brand, strung, thread, end, middle, foot } in rows" :key="brand">
      <path class="bead-size-rows__thread" :d="thread" />
      <text class="bead-size-rows__name" x="0" :y="foot + LINES.size">{{ brand }}</text>
      <text class="bead-size-rows__word" x="0" :y="foot + LINES.height">{{ words.height }}</text>
      <text class="bead-size-rows__word" x="0" :y="foot + LINES.length">{{ words.length }}</text>
      <g v-for="{ bead, x } in strung" :key="bead.id" text-anchor="middle">
        <DrawnBead :bead="bead" view="side" color="this-one" :x="x" :y="middle" :scale="SCALE" />
        <text class="bead-size-rows__name" :x="x" :y="foot + LINES.size">{{ bead.size }}</text>
        <text class="bead-size-rows__figure" :x="x" :y="foot + LINES.height">{{ figure(bead.heightMm) }}</text>
        <text class="bead-size-rows__figure" :x="x" :y="foot + LINES.length">{{ ESTIMATED_LENGTHS.has(bead.id) ? '~' : '' }}{{ figure(bead.widthMm) }}</text>
      </g>
      <g v-if="end" text-anchor="middle">
        <DrawnBead :bead="end.bead" view="end" color="this-one" :x="end.x" :y="middle" :scale="SCALE" />
        <text class="bead-size-rows__name" :x="end.x" :y="foot + LINES.size">{{ end.bead.size }}</text>
        <text class="bead-size-rows__figure" :x="end.x" :y="foot + LINES.height">{{ figure(end.bead.heightMm) }}</text>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.bead-size-rows {
  display: block;
  flex: none;
  overflow: visible;
  fill: none;
  stroke-linecap: round;
}

.bead-size-rows__thread {
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
}

.bead-size-rows__name {
  fill: var(--ink);
  font: var(--type-control);
}

.bead-size-rows__figure {
  fill: var(--ink);
  font: var(--type-meta);
}

.bead-size-rows__word {
  fill: var(--muted);
  font: var(--type-meta-small);
}
</style>
