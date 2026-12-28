<script setup lang="ts">
import { computed } from 'vue'
import type { Bead } from '../domain/beads'
import { endForm, shortThread, sideForm } from './beadForms'
import { FILL_OFFSET } from './handDrawn'

// One bead of any shape inside a Drawing's own SVG, its centre at x, y; from its side with a short thread of its own.
const props = defineProps<{ bead: Bead; view: 'side' | 'end'; color: 'base' | 'this-one'; x: number; y: number; scale: number }>()

const form = computed(() => (props.view === 'end' ? endForm(props.bead, props.scale) : sideForm(props.bead, props.scale)))
const thread = computed(() => (props.view === 'side' ? shortThread(props.bead, props.scale) : []))
</script>

<template>
  <g class="drawn-bead" :class="`drawn-bead--${color}`" :transform="`translate(${x} ${y})`">
    <path class="drawn-bead__fill" :d="form.fill" :transform="`translate(${FILL_OFFSET.x} ${FILL_OFFSET.y})`" />
    <path class="drawn-bead__hatching" :d="form.hatching" />
    <path v-for="(line, at) in form.inner" :key="`inner-${at}`" class="drawn-bead__inner" :d="line" />
    <path class="drawn-bead__gloss" :d="form.gloss" />
    <path v-for="(line, at) in form.outlines" :key="`outline-${at}`" class="drawn-bead__outline" :d="line" />
    <path v-for="(line, at) in thread" :key="`thread-${at}`" class="drawn-bead__thread" :d="line" />
  </g>
</template>

<style scoped>
.drawn-bead {
  --marker: var(--drawing-bead);
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.drawn-bead--this-one {
  --marker: var(--drawing-bead-this);
}

.drawn-bead__fill {
  fill: var(--marker);
  fill-rule: evenodd;
}

.drawn-bead__hatching {
  stroke: color-mix(in srgb, var(--marker) 35%, var(--bead-seam));
  stroke-width: var(--hand-drawn-hatching);
}

.drawn-bead__inner {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-inner);
  opacity: var(--hand-drawn-inner-opacity);
}

.drawn-bead__gloss {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-gloss);
}

.drawn-bead__thread {
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
}

.drawn-bead__outline {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-outline);
}
</style>
