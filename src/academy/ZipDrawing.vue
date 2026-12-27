<script setup lang="ts">
import type { ZipFigure } from './zipFigures'

// Decoration only: the words beside it carry the meaning.
defineProps<{
  figure: ZipFigure
  /** On a card, where its numbers are too small to read. */
  unnumbered?: boolean
}>()
</script>

<template>
  <span class="zip-drawing" aria-hidden="true">
    <svg :viewBox="`0 0 ${figure.width} ${figure.height}`" :width="figure.width" :height="figure.height" focusable="false">
      <path
        v-for="(mark, at) in figure.marks"
        :key="at"
        :class="[`zip-drawing__${mark.kind}`, mark.color && `zip-drawing--${mark.color}`, mark.tone && `zip-drawing--${mark.tone}`]"
        :d="mark.d"
      />
      <template v-if="!unnumbered">
        <text v-for="number in figure.numbers" :key="number.label" class="zip-drawing__number" :x="number.at.x" :y="number.at.y">{{ number.label }}</text>
      </template>
    </svg>
  </span>
</template>

<style scoped>
.zip-drawing {
  display: block;
  flex: none;
}

.zip-drawing svg {
  display: block;
  overflow: visible;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.zip-drawing--base {
  --marker: var(--drawing-bead);
}

.zip-drawing--second {
  --marker: var(--drawing-bead-second);
}

.zip-drawing--this-one {
  --marker: var(--drawing-bead-this);
}

.zip-drawing__body,
.zip-drawing__end {
  fill: var(--marker);
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-outline);
}

.zip-drawing__end,
.zip-drawing__hole {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-inner);
}

.zip-drawing__hole {
  fill: var(--page-ground);
}

/* The ring's far wall, seen from inside, in its own shade. */
.zip-drawing__body.zip-drawing--far {
  fill: color-mix(in srgb, var(--marker) 72%, var(--bead-seam));
}

.zip-drawing--rest {
  opacity: 0.4;
}

.zip-drawing__table {
  stroke: var(--muted);
  stroke-width: var(--hand-drawn-inner);
  opacity: 0.7;
}

.zip-drawing__way {
  stroke: var(--muted);
  stroke-width: var(--hand-drawn-outline);
}

/* The ground's own color, 1.5px either side of the thread. */
.zip-drawing__casing {
  stroke: var(--page-ground);
  stroke-width: calc(var(--drawing-thread-width) + 3px);
}

.zip-drawing__thread,
.zip-drawing__long {
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
}

/* Much longer in the hand than it is drawn. */
.zip-drawing__long {
  stroke-dasharray: 7 6;
}

.zip-drawing__needle {
  fill: var(--muted);
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-outline);
}

.zip-drawing__eye {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-inner);
}

.zip-drawing__head {
  fill: var(--accent);
}

.zip-drawing__knot {
  fill: var(--drawing-thread);
}

/* Opaque, as each bead lies over the next. */
.zip-drawing--pale {
  fill: color-mix(in srgb, var(--marker, var(--page-ground)) 40%, var(--page-ground));
  stroke: color-mix(in srgb, var(--ink) 40%, var(--page-ground));
}

.zip-drawing__hole.zip-drawing--pale {
  fill: var(--page-ground);
}

/* A clasp's own parts. */
.zip-drawing__metal {
  fill: color-mix(in srgb, var(--muted) 38%, var(--page-ground));
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-outline);
}

/* Metal whose outline is drawn on its own, as it goes on past this piece of it. */
.zip-drawing__plate {
  fill: color-mix(in srgb, var(--muted) 38%, var(--page-ground));
}

.zip-drawing__wire {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-outline);
}

/* What isn't there yet. */
.zip-drawing__gap {
  stroke: var(--muted);
  stroke-width: var(--hand-drawn-outline);
  stroke-dasharray: 4 4;
}

.zip-drawing__number {
  fill: var(--bead-seam);
  font: var(--type-control);
  font-weight: 600;
  text-anchor: middle;
  dominant-baseline: central;
}
</style>
