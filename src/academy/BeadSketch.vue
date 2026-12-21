<script setup lang="ts">
import { computed } from 'vue'
import { FILL_OFFSET, sketchOutline, smoothPath, wobblyLine } from './handDrawn'
import type { BeadSketchLayout, SketchStroke } from './beadSketch'
import HandDrawnDelica from './HandDrawnDelica.vue'

// A step of weaving or finishing, drawn by hand (ticket 1401; HandDrawn card, Drawings): a sketch's Delicas laid where it
// says, its thread behind them and its needle or wrapped thread in front. Decoration only: the words beside it carry the
// meaning.
const props = defineProps<{ sketch: BeadSketchLayout }>()

/** How far a thread wavers either way, unless the stroke says (HandDrawn card, Thread). */
const THREAD_WOBBLE = 1.2
/** How far an inner line (a needle's eye) wavers: barely, as it is short. */
const INNER_WOBBLE = 0.3

/** Each stroke's path data, with its own seed from the sketch's: a shape's fill and its outline, a line alone. */
function drawn(strokes: readonly SketchStroke[], from: number) {
  return strokes.map((stroke, at) => {
    const seed = from + at
    if (stroke.kind === 'thread') {
      return { kind: stroke.kind, line: wobblyLine(stroke.points, seed, stroke.wobble ?? THREAD_WOBBLE) }
    }
    if (stroke.kind === 'inner') return { kind: stroke.kind, line: wobblyLine(stroke.points, seed, INNER_WOBBLE) }
    return { kind: stroke.kind, color: stroke.color, fill: stroke.color ? smoothPath(stroke.points, true) : undefined, line: sketchOutline(stroke.points, seed) }
  })
}

const strokes = computed(() => {
  const seed = props.sketch.seed * 10
  return { back: drawn(props.sketch.back, seed + 500), front: drawn(props.sketch.front, seed + 700) }
})
</script>

<template>
  <span
    class="bead-sketch"
    :style="{ width: `${sketch.width}px`, height: `${sketch.height}px` }"
    aria-hidden="true"
  >
    <svg class="bead-sketch__strokes" :viewBox="`0 0 ${sketch.width} ${sketch.height}`" :width="sketch.width" :height="sketch.height" focusable="false">
      <template v-for="(stroke, at) in strokes.back" :key="at">
        <path v-if="stroke.fill" class="bead-sketch__fill" :class="`bead-sketch__fill--${stroke.color}`" :d="stroke.fill" :transform="`translate(${FILL_OFFSET.x} ${FILL_OFFSET.y})`" />
        <path :class="`bead-sketch__${stroke.kind}`" :d="stroke.line" />
      </template>
    </svg>
    <HandDrawnDelica
      v-for="(bead, at) in sketch.beads"
      :key="`bead-${at}`"
      class="bead-sketch__bead"
      :style="{ left: `${bead.at.x}px`, top: `${bead.at.y}px` }"
      :color="bead.color"
    />
    <svg class="bead-sketch__strokes" :viewBox="`0 0 ${sketch.width} ${sketch.height}`" :width="sketch.width" :height="sketch.height" focusable="false">
      <template v-for="(stroke, at) in strokes.front" :key="at">
        <path v-if="stroke.fill" class="bead-sketch__fill" :class="`bead-sketch__fill--${stroke.color}`" :d="stroke.fill" :transform="`translate(${FILL_OFFSET.x} ${FILL_OFFSET.y})`" />
        <path :class="`bead-sketch__${stroke.kind}`" :d="stroke.line" />
      </template>
    </svg>
  </span>
</template>

<style scoped>
.bead-sketch {
  position: relative;
  display: block;
  flex: none;
}

.bead-sketch__strokes {
  position: absolute;
  inset: 0;
  overflow: visible;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.bead-sketch__bead {
  position: absolute;
}

/* The thread is lavender, 2.5px whatever the drawing's size: never `ink`, which would vanish into the outlines (HandDrawn
   card, Thread). */
.bead-sketch__thread {
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
  vector-effect: non-scaling-stroke;
}

.bead-sketch__fill--muted {
  fill: var(--muted);
}

.bead-sketch__shape {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-outline);
}

.bead-sketch__inner {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-inner);
  opacity: var(--hand-drawn-inner-opacity);
}
</style>
