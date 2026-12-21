<script setup lang="ts">
import { computed } from 'vue'
import { FILL_OFFSET, sketchOutline, smoothPath, wobblyLine } from './handDrawn'
import { sequenceOf, type BeadSketchLayout, type SketchStroke } from './beadSketch'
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
      return { kind: stroke.kind, dashed: stroke.dashed, line: wobblyLine(stroke.points, seed, stroke.wobble ?? THREAD_WOBBLE) }
    }
    if (stroke.kind === 'inner') return { kind: stroke.kind, line: wobblyLine(stroke.points, seed, INNER_WOBBLE) }
    return { kind: stroke.kind, color: stroke.color, fill: stroke.color ? smoothPath(stroke.points, true) : undefined, line: sketchOutline(stroke.points, seed) }
  })
}

const strokes = computed(() => {
  const seed = props.sketch.seed * 10
  return { back: drawn(props.sketch.back, seed + 500), front: drawn(props.sketch.front, seed + 700) }
})

/** The numbers on the beads, the loops' numbers and arrowheads, worked out from the sketch's loops (HandDrawn card,
 * Sequence numbers). */
const sequence = computed(() => sequenceOf(props.sketch))
/** An arrowhead's path: its three points, filled. */
const arrowPath = (points: readonly { x: number; y: number }[]) => `M${points.map(({ x, y }) => `${x} ${y}`).join('L')}Z`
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
        <path :class="[`bead-sketch__${stroke.kind}`, { 'bead-sketch__thread--dashed': stroke.dashed }]" :d="stroke.line" />
      </template>
      <path v-for="loop in sequence.loops" :key="`arrow-${loop.label}`" class="bead-sketch__arrow" :d="arrowPath(loop.arrow)" />
      <text v-for="bead in sequence.numbers" :key="`number-${bead.label}`" class="bead-sketch__number" :x="bead.at.x" :y="bead.at.y">{{ bead.label }}</text>
      <text v-for="loop in sequence.loops" :key="`loop-${loop.label}`" class="bead-sketch__loop" :x="loop.at.x" :y="loop.at.y">{{ loop.label }}</text>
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

/* Two threads through one bead: dashed between its solid ends, 3px on and 3px off. */
.bead-sketch__thread--dashed {
  stroke-dasharray: 3 3;
  stroke-linecap: butt;
}

/* The sequence (HandDrawn card, Sequence numbers): a bead's number on its fill in the bead's seam color, a loop's number
   in the thread's color beside where it starts, its arrowhead filled in the accent. */
.bead-sketch__number,
.bead-sketch__loop {
  font: var(--type-control);
  font-weight: 600;
  text-anchor: middle;
  dominant-baseline: central;
  stroke: none;
}

.bead-sketch__number {
  fill: var(--bead-seam);
}

.bead-sketch__loop {
  fill: var(--drawing-thread);
}

.bead-sketch__arrow {
  fill: var(--accent);
  stroke: none;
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
