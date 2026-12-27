<script setup lang="ts">
import { computed } from 'vue'
import { formFactorName } from '../domain/beads'
import { useI18n } from '../i18n/useI18n'
import { drawnBead, drawnSize } from './beadForms'
import DrawnBead from './DrawnBead.vue'
import { wobblyLine, type Point } from './handDrawn'

// One bead from its side, its thread through it, and from its end, looking into the hole; its sizes from the Bead data.
// Decoration only: the words beside it carry the meaning.
const props = defineProps<{
  /** Its id in the Bead data. */
  bead: string
}>()

const { t, locale } = useI18n()

const HEAD = 4
/** How far the thread shows over the bead, in from each end of its hole. */
const THREAD_IN = 6
const SIDE_LEFT = 19
const TOP = 7

// A Drawing's bead never changes once it is shown.
const bead = drawnBead(props.bead)
const { length, height } = drawnSize(bead)
const RADIUS = height / 2
const MIDDLE = TOP + RADIUS
const SIDE = { left: SIDE_LEFT, right: SIDE_LEFT + length }
const SIDE_MIDDLE = (SIDE.left + SIDE.right) / 2
/** The upright arrow, clear of the thread's tail. */
const BESIDE = SIDE.right + 24
const END_X = BESIDE + 96 + RADIUS
const UNDER = MIDDLE + RADIUS + 13
const WIDTH = END_X + RADIUS + 9
const HEIGHT = UNDER + 90

function arrow(from: Point, to: Point, seed: number): string {
  const flat = from.y === to.y
  const head = ({ x, y }: Point, way: number) => (flat ? `M${x + way * HEAD} ${y - HEAD}L${x} ${y}L${x + way * HEAD} ${y + HEAD}` : `M${x - HEAD} ${y + way * HEAD}L${x} ${y}L${x + HEAD} ${y + way * HEAD}`)
  const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
  return wobblyLine([from, middle, to], seed, 0.4) + head(from, 1) + head(to, -1)
}

const thread = [
  wobblyLine([{ x: 0, y: MIDDLE + 2 }, { x: SIDE.left, y: MIDDLE }, { x: SIDE.left + THREAD_IN, y: MIDDLE }], 11, 0.4),
  wobblyLine([{ x: SIDE.right - THREAD_IN, y: MIDDLE }, { x: SIDE.right, y: MIDDLE }, { x: SIDE.right + 16, y: MIDDLE + 1 }], 12, 0.4),
]
const arrows = [
  arrow({ x: BESIDE, y: MIDDLE - RADIUS }, { x: BESIDE, y: MIDDLE + RADIUS }, 49),
  arrow({ x: SIDE.left, y: UNDER }, { x: SIDE.right, y: UNDER }, 48),
  arrow({ x: END_X - RADIUS, y: UNDER }, { x: END_X + RADIUS, y: UNDER }, 50),
]

const name = { shape: formFactorName(bead.formFactor), size: `${bead.brand.name} ${bead.size}` }
const sizes = computed(() => {
  const measure = (mm: number) => `${mm.toLocaleString(locale.value)} ${t.value.form.unitMm}`
  const words = t.value.academy.beadSizes
  return [
    { x: BESIDE + 9, y: MIDDLE - 2, anchor: 'start' as const, size: measure(bead.heightMm), word: words.height },
    { x: SIDE_MIDDLE, y: UNDER + 18, anchor: 'middle' as const, size: measure(bead.widthMm), word: words.length },
    { x: END_X, y: UNDER + 18, anchor: 'middle' as const, size: measure(bead.heightMm), word: words.depth },
  ]
})
</script>

<template>
  <svg class="bead-sizes" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" aria-hidden="true" focusable="false">
    <DrawnBead :bead="bead" view="side" color="this-one" :x="SIDE_MIDDLE" :y="MIDDLE" />
    <path v-for="(line, at) in thread" :key="`thread-${at}`" class="bead-sizes__thread" :d="line" />
    <DrawnBead :bead="bead" view="end" color="this-one" :x="END_X" :y="MIDDLE" />
    <path v-for="(line, at) in arrows" :key="`arrow-${at}`" class="bead-sizes__arrow" :d="line" />
    <template v-for="({ x, y, anchor, size, word }, at) in sizes" :key="`size-${at}`">
      <text class="bead-sizes__size" :x="x" :y="y" :text-anchor="anchor">{{ size }}</text>
      <text class="bead-sizes__word" :x="x" :y="y + 16" :text-anchor="anchor">{{ word }}</text>
    </template>
    <text class="bead-sizes__name" :x="WIDTH / 2" :y="HEIGHT - 20" text-anchor="middle">{{ name.shape }}</text>
    <text class="bead-sizes__word" :x="WIDTH / 2" :y="HEIGHT - 3" text-anchor="middle">{{ name.size }}</text>
  </svg>
</template>

<style scoped>
.bead-sizes {
  display: block;
  flex: none;
  overflow: visible;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.bead-sizes__thread {
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
}

.bead-sizes__arrow {
  stroke: var(--muted);
  stroke-width: var(--hand-drawn-inner);
}

.bead-sizes__size {
  fill: var(--ink);
  font: var(--type-meta);
}

.bead-sizes__word {
  fill: var(--muted);
  font: var(--type-meta-small);
}

.bead-sizes__name {
  fill: var(--ink);
  font: var(--type-control);
}
</style>
