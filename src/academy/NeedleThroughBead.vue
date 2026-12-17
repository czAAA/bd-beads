<script setup lang="ts">
import { smoothPath, sketchOutline, wobblyLine, FILL_OFFSET, type Point } from './handDrawn'
import HandDrawnDelica from './HandDrawnDelica.vue'

// A needle carrying thread through a Delica (ticket 1396; HandDrawn card): the first drawing an Article names,
// `::drawing[needle-through-bead]`. The thread runs the box's width and passes behind the bead; the needle comes in
// from the left. Decoration only: the words beside it carry the meaning.
const WIDTH = 260
const HEIGHT = 80
/** Where the thread runs. */
const MIDDLE = 40

/** The needle's key points, clockwise from its tip: a long thin body and a rounded eye end. */
const NEEDLE: Point[] = [
  { x: 112, y: MIDDLE },
  { x: 80, y: MIDDLE - 2.4 },
  { x: 44, y: MIDDLE - 3 },
  { x: 24, y: MIDDLE - 3.4 },
  { x: 18, y: MIDDLE },
  { x: 24, y: MIDDLE + 3.4 },
  { x: 44, y: MIDDLE + 3 },
  { x: 80, y: MIDDLE + 2.4 },
]
const EYE: Point[] = [
  { x: 24, y: MIDDLE - 1.2 },
  { x: 28, y: MIDDLE },
  { x: 24, y: MIDDLE + 1.2 },
]

const strokes = {
  thread: wobblyLine([{ x: 0, y: MIDDLE + 6 }, { x: 22, y: MIDDLE }, { x: 70, y: MIDDLE + 1 }, { x: 130, y: MIDDLE }, { x: 190, y: MIDDLE + 1.5 }, { x: WIDTH, y: MIDDLE + 7 }], 11, 1.2),
  needleFill: smoothPath(NEEDLE, true),
  needle: sketchOutline(NEEDLE, 12),
  eye: wobblyLine(EYE, 13, 0.3),
}
</script>

<template>
  <span class="needle-through-bead" :style="{ width: `${WIDTH}px`, height: `${HEIGHT}px` }" aria-hidden="true">
    <svg class="needle-through-bead__strokes" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" focusable="false">
      <path class="needle-through-bead__thread" :d="strokes.thread" />
      <path class="needle-through-bead__fill" :d="strokes.needleFill" :transform="`translate(${FILL_OFFSET.x} ${FILL_OFFSET.y})`" />
      <path class="needle-through-bead__line" :d="strokes.eye" />
    </svg>
    <HandDrawnDelica class="needle-through-bead__bead" color="accent" :seed="3" :tilt="-2" />
    <svg class="needle-through-bead__strokes" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" focusable="false">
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
  left: 108px;
  top: 14px;
}

/* The thread is a connecting line: `ink`, 1.3px whatever the drawing's size (HandDrawn card). */
.needle-through-bead__thread {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-thread);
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
