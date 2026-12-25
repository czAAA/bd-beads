<script setup lang="ts">
import { computed } from 'vue'
import { FILL_OFFSET, sketchOutline, smoothPath, wobblyLine } from './handDrawn'
import { sequenceOf, type BeadSketchLayout, type SketchStroke } from './beadSketch'
import HandDrawnDelica from './HandDrawnDelica.vue'

// Decoration only: the words beside it carry the meaning.
const props = defineProps<{
  sketch: BeadSketchLayout
  /** On a card, where its numbers and arrows are too small to read. */
  unnumbered?: boolean
}>()

/** Either way, unless the stroke says. */
const THREAD_WOBBLE = 1.2
/** Barely, as an inner line (a needle's eye) is short. */
const INNER_WOBBLE = 0.3

/** Each stroke has its own seed from the sketch's. */
function drawn(strokes: readonly SketchStroke[], from: number) {
  return strokes.map((stroke, at) => {
    const seed = from + at
    if (stroke.kind === 'thread') {
      return { kind: stroke.kind, dashed: stroke.dashed, long: stroke.long, line: wobblyLine(stroke.points, seed, stroke.wobble ?? THREAD_WOBBLE) }
    }
    if (stroke.kind === 'gap' || stroke.kind === 'eye') return { kind: stroke.kind, line: smoothPath(stroke.points, true) }
    if (stroke.kind === 'inner') return { kind: stroke.kind, line: wobblyLine(stroke.points, seed, INNER_WOBBLE) }
    return { kind: stroke.kind, color: stroke.color, fill: stroke.color ? smoothPath(stroke.points, true) : undefined, line: sketchOutline(stroke.points, seed) }
  })
}

const strokes = computed(() => {
  const seed = props.sketch.seed * 10
  return { back: drawn(props.sketch.back, seed + 500), over: drawn(props.sketch.over ?? [], seed + 600), front: drawn(props.sketch.front, seed + 700) }
})

const sequence = computed(() => {
  if (props.unnumbered) return { numbers: [], loops: [], arrows: [] }
  const { numbers, loops } = sequenceOf(props.sketch)
  return props.sketch.over ? { numbers, loops: [], arrows: props.sketch.over.length ? loops.slice(-1) : [] } : { numbers, loops, arrows: loops }
})
const arrowPath = (points: readonly { x: number; y: number }[]) => `M${points.map(({ x, y }) => `${x} ${y}`).join('L')}Z`
</script>

<template>
  <span
    class="bead-sketch"
    :class="{ 'bead-sketch--over': sketch.over }"
    :style="{ width: `${sketch.width}px`, height: `${sketch.height}px` }"
    aria-hidden="true"
  >
    <svg class="bead-sketch__strokes" :viewBox="`0 0 ${sketch.width} ${sketch.height}`" :width="sketch.width" :height="sketch.height" focusable="false">
      <template v-for="(stroke, at) in strokes.back" :key="at">
        <path v-if="stroke.fill" class="bead-sketch__fill" :class="`bead-sketch__fill--${stroke.color}`" :d="stroke.fill" :transform="`translate(${FILL_OFFSET.x} ${FILL_OFFSET.y})`" />
        <path :class="[`bead-sketch__${stroke.kind}`, { 'bead-sketch__thread--long': stroke.long }]" :d="stroke.line" />
      </template>
    </svg>
    <HandDrawnDelica
      v-for="(bead, at) in sketch.beads"
      :key="`bead-${at}`"
      class="bead-sketch__bead"
      :style="{ left: `${bead.at.x}px`, top: `${bead.at.y}px` }"
      :color="bead.color"
      :plain="!!sketch.over"
      :bare="!!sketch.over"
    />
    <svg class="bead-sketch__strokes" :viewBox="`0 0 ${sketch.width} ${sketch.height}`" :width="sketch.width" :height="sketch.height" focusable="false">
      <template v-for="(stroke, at) in strokes.over" :key="`over-${at}`">
        <path class="bead-sketch__casing" :d="stroke.line" />
        <path class="bead-sketch__thread" :class="{ 'bead-sketch__thread--long': stroke.long }" :d="stroke.line" />
      </template>
      <template v-for="(stroke, at) in strokes.front" :key="at">
        <path v-if="stroke.fill" class="bead-sketch__fill" :class="`bead-sketch__fill--${stroke.color}`" :d="stroke.fill" :transform="`translate(${FILL_OFFSET.x} ${FILL_OFFSET.y})`" />
        <path :class="[`bead-sketch__${stroke.kind}`, { 'bead-sketch__thread--dashed': stroke.dashed }]" :d="stroke.line" />
      </template>
      <path v-for="loop in sequence.arrows" :key="`arrow-${loop.label}`" class="bead-sketch__arrow" :d="arrowPath(loop.arrow)" />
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

/* The same width whatever the drawing's size; never `ink`, which would vanish into the outlines. */
.bead-sketch__thread {
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
  vector-effect: non-scaling-stroke;
}

/* What came before the run the Drawing is about. */
.bead-sketch--over .bead-sketch__strokes:first-child {
  opacity: 0.55;
}

/* The Academy page's own color, 1.5px either side of the thread. */
.bead-sketch__casing {
  stroke: var(--page-ground);
  stroke-width: calc(var(--drawing-thread-width) + 3px);
}

/* Two threads through one bead: dashed between its solid ends. */
.bead-sketch__thread--dashed {
  stroke-dasharray: 3 3;
  stroke-linecap: butt;
}

/* Much longer in the hand than it is drawn. */
.bead-sketch__thread--long {
  stroke-dasharray: 7 6;
}

.bead-sketch__gap {
  stroke: var(--muted);
  stroke-width: var(--hand-drawn-outline);
  stroke-dasharray: 4 4;
}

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

.bead-sketch__eye {
  fill: var(--page-ground);
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-inner);
}

.bead-sketch__inner {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-inner);
  opacity: var(--hand-drawn-inner-opacity);
}
</style>
