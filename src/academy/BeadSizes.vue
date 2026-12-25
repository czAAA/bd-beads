<script setup lang="ts">
import { computed } from 'vue'
import { findBead, formFactorName } from '../domain/beads'
import { useI18n } from '../i18n/useI18n'
import { DELICA_BOX, FILL_OFFSET, hatching, sketchOutline, smoothPath, wobblyLine, type Point } from './handDrawn'
import HandDrawnDelica from './HandDrawnDelica.vue'

// The Article's bead from its side, its thread through it, and from its end, looking into the hole; its sizes from the
// Bead data. Decoration only: the words beside it carry the meaning.
const { t, locale } = useI18n()

const WIDTH = 232
const HEIGHT = 156
/** Where the side view's box stands. */
const BOX = { x: 16, y: 4 }
const MIDDLE = BOX.y + DELICA_BOX.height / 2
const RADIUS = DELICA_BOX.height / 2 - DELICA_BOX.inset
const SIDE = { left: BOX.x + DELICA_BOX.inset, right: BOX.x + DELICA_BOX.width - DELICA_BOX.inset }
const SIDE_MIDDLE = (SIDE.left + SIDE.right) / 2
const END_X = 200
/** The upright arrow, clear of the thread's tail. */
const BESIDE = SIDE.right + 24
const UNDER = MIDDLE + RADIUS + 13
const HEAD = 4
/** How far the thread shows over the bead, in from each end of its hole. */
const THREAD_IN = 6
const HOLE = 0.44 * RADIUS

/** Clockwise from the top. */
const circle = (radius: number, points: number): Point[] =>
  Array.from({ length: points }, (_, index) => {
    const angle = (index / points) * 2 * Math.PI
    return { x: END_X + radius * Math.sin(angle), y: MIDDLE - radius * Math.cos(angle) }
  })

/** Both ways between two points, a head at each. */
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
const end = {
  // Even-odd, so the page shows through the hole.
  fill: smoothPath(circle(RADIUS, 16), true) + smoothPath(circle(HOLE, 10), true),
  hatching: hatching(END_X, MIDDLE + RADIUS - 10, MIDDLE + RADIUS - 3, 78),
  gloss: wobblyLine([-0.95, -0.7, -0.45].map((angle) => ({ x: END_X + (RADIUS - 5) * Math.sin(angle), y: MIDDLE - (RADIUS - 5) * Math.cos(angle) })), 81, 0.3),
  outline: sketchOutline(circle(RADIUS, 16), 82),
  hole: sketchOutline(circle(HOLE, 10), 84),
}
const arrows = [
  arrow({ x: BESIDE, y: MIDDLE - RADIUS }, { x: BESIDE, y: MIDDLE + RADIUS }, 49),
  arrow({ x: SIDE.left, y: UNDER }, { x: SIDE.right, y: UNDER }, 48),
  arrow({ x: END_X - RADIUS, y: UNDER }, { x: END_X + RADIUS, y: UNDER }, 50),
]

const bead = findBead('miyuki/delica/11-0')!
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
  <span class="bead-sizes" :style="{ width: `${WIDTH}px`, height: `${HEIGHT}px` }" aria-hidden="true">
    <HandDrawnDelica class="bead-sizes__bead" :style="{ left: `${BOX.x}px`, top: `${BOX.y}px` }" color="this-one" plain />
    <svg class="bead-sizes__strokes" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" focusable="false">
      <path v-for="(line, at) in thread" :key="`thread-${at}`" class="bead-sizes__thread" :d="line" />
      <path class="bead-sizes__fill" :d="end.fill" :transform="`translate(${FILL_OFFSET.x} ${FILL_OFFSET.y})`" />
      <path class="bead-sizes__hatching" :d="end.hatching" />
      <path class="bead-sizes__gloss" :d="end.gloss" />
      <path class="bead-sizes__outline" :d="end.hole" />
      <path class="bead-sizes__outline" :d="end.outline" />
      <path v-for="(line, at) in arrows" :key="`arrow-${at}`" class="bead-sizes__arrow" :d="line" />
      <template v-for="({ x, y, anchor, size, word }, at) in sizes" :key="`size-${at}`">
        <text class="bead-sizes__size" :x="x" :y="y" :text-anchor="anchor">{{ size }}</text>
        <text class="bead-sizes__word" :x="x" :y="y + 16" :text-anchor="anchor">{{ word }}</text>
      </template>
      <text class="bead-sizes__name" :x="WIDTH / 2" :y="HEIGHT - 20" text-anchor="middle">{{ name.shape }}</text>
      <text class="bead-sizes__word" :x="WIDTH / 2" :y="HEIGHT - 3" text-anchor="middle">{{ name.size }}</text>
    </svg>
  </span>
</template>

<style scoped>
.bead-sizes {
  position: relative;
  display: block;
  flex: none;
}

.bead-sizes__bead {
  position: absolute;
}

.bead-sizes__strokes {
  position: absolute;
  inset: 0;
  overflow: visible;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.bead-sizes__thread {
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
}

.bead-sizes__fill {
  fill: var(--drawing-bead-this);
  fill-rule: evenodd;
}

.bead-sizes__hatching {
  stroke: color-mix(in srgb, var(--drawing-bead-this) 35%, var(--bead-seam));
  stroke-width: var(--hand-drawn-hatching);
}

.bead-sizes__gloss {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-gloss);
}

.bead-sizes__outline {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-outline);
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
