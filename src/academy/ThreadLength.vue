<script setup lang="ts">
import { computed } from 'vue'
import { findBead } from '../domain/beads'
import { useI18n } from '../i18n/useI18n'
import { DELICA_BOX, FILL_OFFSET, sketchOutline, smoothPath, wobblyLine, type Point } from './handDrawn'
import HandDrawnDelica from './HandDrawnDelica.vue'

// How much thread a band takes, as a sum with a picture over each figure: passes, beads across, a bead's length, then
// the two ends. Decoration only: the words beside it carry the meaning.
const { t, locale } = useI18n()

const WIDTH = 330
const HEIGHT = 158
const FIGURE_Y = 88
const TOTAL_Y = 138

/** The band the Article marks row by row: 6 beads across, 12 lines, woven in 23 passes. */
const BAND = { across: 6, passes: 23 }
const ENDS_CM = 35
const bead = findBead('miyuki/delica/11-0')!

/** Back and forth, as the needle goes. */
const PASS = { left: 14, right: 72, top: 14, gap: 14 }
const passes = wobblyLine(
  [0, 1, 2, 3].flatMap((pass) => {
    const y = PASS.top + (3 - pass) * PASS.gap
    const run = [{ x: PASS.left, y }, { x: (PASS.left + PASS.right) / 2, y }, { x: PASS.right, y }]
    return pass % 2 ? run.reverse() : run
  }),
  21,
  0.6,
)

const SMALL = { width: 15, height: 18, left: 116, top: 20 }
const row = Array.from({ length: BAND.across }, (_, at) => {
  const [l, y] = [SMALL.left + at * SMALL.width, SMALL.top + (at % 2 ? SMALL.height / 2 : 0)]
  const [r, b] = [l + SMALL.width - 1, y + SMALL.height]
  const shape: Point[] = [
    { x: l + 3, y }, { x: r - 3, y }, { x: r, y: y + 3 }, { x: r, y: b - 3 },
    { x: r - 3, y: b }, { x: l + 3, y: b }, { x: l, y: b - 3 }, { x: l, y: y + 3 },
  ]
  return { fill: smoothPath(shape, true), outline: sketchOutline(shape, 31 + at) }
})

const ONE = { x: 252, y: 4 }
const [oneLeft, oneRight, arrowY] = [ONE.x + DELICA_BOX.inset, ONE.x + DELICA_BOX.width - DELICA_BOX.inset, ONE.y + DELICA_BOX.height + 8]
const arrow = `${wobblyLine([{ x: oneLeft, y: arrowY }, { x: ONE.x + DELICA_BOX.width / 2, y: arrowY }, { x: oneRight, y: arrowY }], 48, 0.4)}M${oneLeft + 4} ${arrowY - 4}L${oneLeft} ${arrowY}L${oneLeft + 4} ${arrowY + 4}M${oneRight - 4} ${arrowY - 4}L${oneRight} ${arrowY}L${oneRight - 4} ${arrowY + 4}`

const ends = [-6, 6].map((y, at) => wobblyLine([{ x: 44, y: TOTAL_Y + y }, { x: 62, y: TOTAL_Y + y - 3 }, { x: 82, y: TOTAL_Y + y }], 41 + at, 0.6))
const under = wobblyLine([{ x: 212, y: TOTAL_Y + 13 }, { x: 244, y: TOTAL_Y + 12 }, { x: 278, y: TOTAL_Y + 13 }], 45, 0.8)

const figures = computed(() => {
  const number = (value: number) => value.toLocaleString(locale.value)
  const { unitMm, unitCm } = t.value.form
  const total = Math.round((BAND.passes * BAND.across * bead.widthMm) / 10 + ENDS_CM)
  return [
    { x: (PASS.left + PASS.right) / 2, y: FIGURE_Y, text: number(BAND.passes) },
    { x: 94, y: FIGURE_Y, text: '×' },
    { x: SMALL.left + (BAND.across * SMALL.width) / 2, y: FIGURE_Y, text: number(BAND.across) },
    { x: 229, y: FIGURE_Y, text: '×' },
    { x: ONE.x + DELICA_BOX.width / 2, y: FIGURE_Y, text: `${number(bead.widthMm)} ${unitMm}` },
    { x: 24, y: TOTAL_Y, text: '+' },
    { x: 118, y: TOTAL_Y, text: `${number(ENDS_CM)} ${unitCm}` },
    { x: 178, y: TOTAL_Y, text: '≈' },
    { x: 245, y: TOTAL_Y, text: `${number(total)} ${unitCm}` },
  ]
})
</script>

<template>
  <span class="thread-length" :style="{ width: `${WIDTH}px`, height: `${HEIGHT}px` }" aria-hidden="true">
    <HandDrawnDelica class="thread-length__bead" :style="{ left: `${ONE.x}px`, top: `${ONE.y}px` }" color="this-one" plain />
    <svg class="thread-length__strokes" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" focusable="false">
      <path class="thread-length__thread" :d="passes" />
      <template v-for="(small, at) in row" :key="`small-${at}`">
        <path class="thread-length__fill" :d="small.fill" :transform="`translate(${FILL_OFFSET.x / 2} ${FILL_OFFSET.y / 2})`" />
        <path class="thread-length__outline" :d="small.outline" />
      </template>
      <path class="thread-length__arrow" :d="arrow" />
      <path v-for="(line, at) in ends" :key="`end-${at}`" class="thread-length__thread thread-length__thread--long" :d="line" />
      <path class="thread-length__thread" :d="under" />
      <text v-for="({ x, y, text }, at) in figures" :key="`figure-${at}`" class="thread-length__figure" :x="x" :y="y">{{ text }}</text>
    </svg>
  </span>
</template>

<style scoped>
.thread-length {
  position: relative;
  display: block;
  flex: none;
}

.thread-length__bead {
  position: absolute;
}

.thread-length__strokes {
  position: absolute;
  inset: 0;
  overflow: visible;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.thread-length__thread {
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
}

/* Much longer in the hand than it is drawn. */
.thread-length__thread--long {
  stroke-dasharray: 7 6;
}

.thread-length__fill {
  fill: var(--drawing-bead);
}

.thread-length__outline {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-inner);
}

.thread-length__arrow {
  stroke: var(--muted);
  stroke-width: var(--hand-drawn-inner);
}

.thread-length__figure {
  fill: var(--ink);
  font: var(--type-control);
  text-anchor: middle;
  dominant-baseline: central;
}
</style>
