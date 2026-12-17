<script setup lang="ts">
import { computed } from 'vue'
import { DELICA_BOX, FILL_OFFSET, hatching, overshoots, sketchOutline, smoothPath, wobblyLine, type Point } from './handDrawn'

// A Delica 11/0 lying on its side, drawn by hand (ticket 1394; HandDrawn card): a short cylinder a little taller than
// it is long, 38 × 46px in a 44 × 52px box with room for the pen, flat ends and soft corners, its hole running across
// at mid-height. Decoration only: the words beside it carry the meaning.
const props = defineProps<{
  /** The marker's color: a role token. */
  color: 'accent' | 'accent-2' | 'ink' | 'muted'
  /** Its own wobble, fixed so the page draws it the same each time; no two drawings on a page share one. */
  seed: number
  /** Its tilt, from −3° to +3°. */
  tilt: number
}>()

/** The bead's box and where it sits in it. */
const { width: WIDTH, height: HEIGHT, inset: INSET } = DELICA_BOX
const [LEFT, TOP, RIGHT, BOTTOM] = [INSET, INSET, WIDTH - INSET, HEIGHT - INSET]
/** How far in a corner's softening starts. */
const SOFT = 6

/** The outline's key points, clockwise from the top's middle: flat ends, straight sides, soft corners. */
const SHAPE: Point[] = [
  { x: WIDTH / 2, y: TOP },
  { x: RIGHT - SOFT, y: TOP + 0.2 },
  { x: RIGHT - 1.6, y: TOP + 1.6 },
  { x: RIGHT, y: TOP + SOFT },
  { x: RIGHT, y: HEIGHT / 2 },
  { x: RIGHT, y: BOTTOM - SOFT },
  { x: RIGHT - 1.6, y: BOTTOM - 1.6 },
  { x: RIGHT - SOFT, y: BOTTOM - 0.2 },
  { x: WIDTH / 2, y: BOTTOM },
  { x: LEFT + SOFT, y: BOTTOM - 0.2 },
  { x: LEFT + 1.6, y: BOTTOM - 1.6 },
  { x: LEFT, y: BOTTOM - SOFT },
  { x: LEFT, y: HEIGHT / 2 },
  { x: LEFT, y: TOP + SOFT },
  { x: LEFT + 1.6, y: TOP + 1.6 },
  { x: LEFT + SOFT, y: TOP + 0.2 },
]

/** The straight edges into each corner, which an overshoot carries on past it. */
const EDGES: [Point, Point][] = [
  [{ x: WIDTH / 2, y: TOP }, { x: LEFT + SOFT, y: TOP }],
  [{ x: WIDTH / 2, y: TOP }, { x: RIGHT - SOFT, y: TOP }],
  [{ x: RIGHT, y: HEIGHT / 2 }, { x: RIGHT, y: TOP + SOFT }],
  [{ x: RIGHT, y: HEIGHT / 2 }, { x: RIGHT, y: BOTTOM - SOFT }],
  [{ x: WIDTH / 2, y: BOTTOM }, { x: RIGHT - SOFT, y: BOTTOM }],
  [{ x: WIDTH / 2, y: BOTTOM }, { x: LEFT + SOFT, y: BOTTOM }],
  [{ x: LEFT, y: HEIGHT / 2 }, { x: LEFT, y: BOTTOM - SOFT }],
  [{ x: LEFT, y: HEIGHT / 2 }, { x: LEFT, y: TOP + SOFT }],
]

/** One flat end's rim, a little in from the end, slightly curved. */
const rim = (x: number, bow: number): Point[] => [
  { x, y: TOP + 4 },
  { x: x + bow, y: HEIGHT / 2 },
  { x, y: BOTTOM - 4 },
]

const strokes = computed(() => {
  // Each stroke takes its own seed from the drawing's, so they waver apart.
  const seed = props.seed * 7
  return {
    fill: smoothPath(SHAPE, true),
    hatching: hatching(WIDTH / 2, BOTTOM - 10, BOTTOM - 2.5, seed + 1),
    rims: [wobblyLine(rim(LEFT + 6.5, -1.2), seed + 2, 0.4), wobblyLine(rim(RIGHT - 6.5, 1.2), seed + 3, 0.4)],
    gloss: wobblyLine([{ x: LEFT + 11, y: TOP + 6.5 }, { x: LEFT + 15, y: TOP + 5 }, { x: LEFT + 20, y: TOP + 4.8 }], seed + 4, 0.3),
    outline: sketchOutline(SHAPE, seed + 5),
    overshoots: overshoots(EDGES, seed + 6),
  }
})
</script>

<template>
  <svg
    class="hand-drawn-delica"
    :class="`hand-drawn-delica--${color}`"
    :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
    :width="WIDTH"
    :height="HEIGHT"
    aria-hidden="true"
    focusable="false"
    :style="{ transform: `rotate(${tilt}deg)` }"
  >
    <path class="hand-drawn-delica__fill" :d="strokes.fill" :transform="`translate(${FILL_OFFSET.x} ${FILL_OFFSET.y})`" />
    <path class="hand-drawn-delica__hatching" :d="strokes.hatching" />
    <path v-for="(line, index) in strokes.rims" :key="index" class="hand-drawn-delica__rim" :d="line" />
    <path class="hand-drawn-delica__gloss" :d="strokes.gloss" />
    <path class="hand-drawn-delica__outline" :d="strokes.outline" />
    <path v-for="(line, index) in strokes.overshoots" :key="`over-${index}`" class="hand-drawn-delica__outline" :d="line" />
  </svg>
</template>

<style scoped>
/* The recipe's layers, back to front (HandDrawn card): marker fill, hatching, inner lines, gloss, outline. */
.hand-drawn-delica {
  --marker: var(--accent);
  flex: none;
  overflow: visible;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.hand-drawn-delica--accent-2 {
  --marker: var(--accent-2);
}

.hand-drawn-delica--ink {
  --marker: var(--ink);
}

.hand-drawn-delica--muted {
  --marker: var(--muted);
}

.hand-drawn-delica__fill {
  fill: var(--marker);
}

.hand-drawn-delica__hatching {
  stroke: color-mix(in srgb, var(--marker) 35%, var(--bead-seam));
  stroke-width: var(--hand-drawn-hatching);
}

.hand-drawn-delica__rim {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-inner);
  opacity: var(--hand-drawn-inner-opacity);
}

.hand-drawn-delica__gloss {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-gloss);
}

/* A bead in `ink` would hide an `ink` gloss. */
.hand-drawn-delica--ink .hand-drawn-delica__gloss {
  stroke: var(--muted);
}

.hand-drawn-delica__outline {
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-outline);
}
</style>
