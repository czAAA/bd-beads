<script setup lang="ts">
import { smoothPath, sketchOutline, wobblyLine, FILL_OFFSET, type Point } from './handDrawn'
import HandDrawnDelica from './HandDrawnDelica.vue'

// A needle carrying thread past a Delica (ticket 1396; HandDrawn card, Drawings): the first drawing an Article names,
// `::drawing[needle-through-bead]`. The thread runs through the bead behind it, and 76px of bare thread on, through the
// needle's eye, which points the way the thread goes. Decoration only: the words beside it carry the meaning.
const WIDTH = 260
const HEIGHT = 80
/** Where the thread runs. */
const MIDDLE = 40
/** The bead's box's left, and where its hole ends; the needle's eye is 76px of bare thread past the last end. */
const BEAD_LEFT = 18
const BEAD_END = BEAD_LEFT + 41
const EYE_AT = BEAD_END + 76
const NEEDLE_LENGTH = 94

/** The needle's key points, clockwise from its tip: a long thin body and a rounded eye end. */
const NEEDLE: Point[] = [
  { x: EYE_AT + NEEDLE_LENGTH, y: MIDDLE },
  { x: EYE_AT + 0.7 * NEEDLE_LENGTH, y: MIDDLE - 2.4 },
  { x: EYE_AT + 0.3 * NEEDLE_LENGTH, y: MIDDLE - 3 },
  { x: EYE_AT + 0.06 * NEEDLE_LENGTH, y: MIDDLE - 3.4 },
  { x: EYE_AT - 0.02 * NEEDLE_LENGTH, y: MIDDLE },
  { x: EYE_AT + 0.06 * NEEDLE_LENGTH, y: MIDDLE + 3.4 },
  { x: EYE_AT + 0.3 * NEEDLE_LENGTH, y: MIDDLE + 3 },
  { x: EYE_AT + 0.7 * NEEDLE_LENGTH, y: MIDDLE + 2.4 },
]
const EYE: Point[] = [
  { x: EYE_AT + 0.05 * NEEDLE_LENGTH, y: MIDDLE - 1.2 },
  { x: EYE_AT + 0.05 * NEEDLE_LENGTH + 4, y: MIDDLE },
  { x: EYE_AT + 0.05 * NEEDLE_LENGTH, y: MIDDLE + 1.2 },
]
/** The thread through the eye, its short tail falling back along the underside of the needle. */
const TAIL: Point[] = [
  { x: EYE_AT + 0.05 * NEEDLE_LENGTH, y: MIDDLE },
  { x: EYE_AT - 0.02 * NEEDLE_LENGTH, y: MIDDLE + 1.5 },
  { x: EYE_AT - 0.12 * NEEDLE_LENGTH, y: MIDDLE + 6 },
  { x: EYE_AT - 0.3 * NEEDLE_LENGTH, y: MIDDLE + 10 },
]

const strokes = {
  thread: wobblyLine([{ x: 0, y: MIDDLE + 6 }, { x: BEAD_LEFT + 4, y: MIDDLE }, { x: BEAD_END, y: MIDDLE + 1 }, { x: (BEAD_END + EYE_AT) / 2, y: MIDDLE }, { x: EYE_AT, y: MIDDLE }], 11, 1.2),
  stubs: [
    wobblyLine([{ x: BEAD_LEFT + 3, y: MIDDLE }, { x: BEAD_LEFT + 9, y: MIDDLE }], 14, 0),
    wobblyLine([{ x: BEAD_END, y: MIDDLE }, { x: BEAD_END - 6, y: MIDDLE }], 15, 0),
  ],
  tail: wobblyLine(TAIL, 16, 0.4),
  needleFill: smoothPath(NEEDLE, true),
  needle: sketchOutline(NEEDLE, 12),
  eye: wobblyLine(EYE, 13, 0.3),
}
</script>

<template>
  <span class="needle-through-bead" :style="{ width: `${WIDTH}px`, height: `${HEIGHT}px` }" aria-hidden="true">
    <svg class="needle-through-bead__strokes" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" focusable="false">
      <path class="needle-through-bead__thread" :d="strokes.thread" />
    </svg>
    <HandDrawnDelica class="needle-through-bead__bead" color="this-one" />
    <svg class="needle-through-bead__strokes" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" focusable="false">
      <path v-for="(stub, index) in strokes.stubs" :key="index" class="needle-through-bead__thread" :d="stub" />
      <path class="needle-through-bead__thread" :d="strokes.tail" />
      <path class="needle-through-bead__fill" :d="strokes.needleFill" :transform="`translate(${FILL_OFFSET.x} ${FILL_OFFSET.y})`" />
      <path class="needle-through-bead__line" :d="strokes.eye" />
      <path class="needle-through-bead__line" :d="strokes.needle" />
    </svg>
  </span>
</template>

<style scoped>
.needle-through-bead {
  position: relative;
  display: block;
  max-width: 100%;
}

.needle-through-bead__strokes {
  position: absolute;
  inset: 0;
  overflow: visible;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.needle-through-bead__bead {
  position: absolute;
  left: 18px;
  top: 14px;
}

/* The thread is lavender, 2.5px whatever the drawing's size: never `ink` (HandDrawn card, Thread). */
.needle-through-bead__thread {
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
  vector-effect: non-scaling-stroke;
}

.needle-through-bead__fill {
  fill: var(--muted);
}

.needle-through-bead__line {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-outline);
}
</style>
