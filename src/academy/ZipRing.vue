<script setup lang="ts">
import { smoothPath, wobblyLine, type Point } from './handDrawn'

// What zipping does to a piece: the flat strip, then the same strip curled into a ring, its two ends about to meet. The
// end rows are the second color in both, so the eye can follow them round. Decoration only: the words beside it carry
// the meaning.
const WIDTH = 330
const HEIGHT = 190
/** Beads across the piece, so the width of the ring. */
const ACROSS = 4
const MIDDLE = HEIGHT / 2

interface Bead {
  d: string
  end: boolean
}

/** A bead from the side, its corners soft: `top` and `bottom` may be close, as on a ring's turn. */
function bead(left: number, width: number, top: number, bottom: number, seed: number): string {
  const [l, r, t, b] = [left + 1, left + width - 1, top + 1, bottom - 1]
  const soft = Math.min(4, (b - t) / 3)
  const corners: Point[] = [
    { x: l + soft, y: t }, { x: r - soft, y: t }, { x: r, y: t + soft }, { x: r, y: b - soft },
    { x: r - soft, y: b }, { x: l + soft, y: b }, { x: l, y: b - soft }, { x: l, y: t + soft },
  ]
  return `${wobblyLine([...corners, corners[0]!], seed, 0.4)}Z`
}

const columns = Array.from({ length: ACROSS }, (_, column) => column)

// The flat strip: peyote's columns, every other one half a bead down.
const STRIP = { left: 10, top: 10, width: 24, height: 24, rows: 7 }
const strip: Bead[] = columns.flatMap((column) =>
  Array.from({ length: STRIP.rows }, (_, row): Bead => {
    const top = STRIP.top + row * STRIP.height + (column % 2) * (STRIP.height / 2)
    return { d: bead(STRIP.left + column * STRIP.width, STRIP.width, top, top + STRIP.height, 610 + column * 10 + row), end: row === 0 || row === STRIP.rows - 1 }
  }),
)

const arrow = [
  wobblyLine([{ x: 118, y: MIDDLE }, { x: 134, y: MIDDLE - 2 }, { x: 150, y: MIDDLE }], 640, 0.6),
  wobblyLine([{ x: 141, y: MIDDLE - 7 }, { x: 151, y: MIDDLE }, { x: 141, y: MIDDLE + 7 }], 641, 0.4),
]

// The ring, its axis across the page: a bead on its front is as tall as its angle lets it look.
const RING = { left: 190, width: 30, radius: 82, rim: 24 }
/** Radians a bead takes round the ring. */
const TURN = Math.PI / 9
/** Half the opening left at the front, where the ends haven't met yet. */
const OPEN = 0.07
const AROUND = 5

const up = (angle: number) => MIDDLE - RING.radius * Math.sin(Math.min(Math.max(angle, -Math.PI / 2), Math.PI / 2))
const ring: Bead[] = columns.flatMap((column) =>
  [1, -1].flatMap((side) =>
    Array.from({ length: AROUND }, (_, row): Bead | undefined => {
      // Every other column half a bead round, the same way above the opening and below it, so the ends fit.
      const from = OPEN + row * TURN + ((column % 2 === 0) === (side === 1) ? 0 : TURN / 2)
      if (from >= Math.PI / 2 - 0.1) return undefined
      const [a, b] = [up(side * from), up(side * (from + TURN))]
      return { d: bead(RING.left + column * RING.width, RING.width, Math.min(a, b), Math.max(a, b), 660 + column * 20 + row * 2 + side), end: row === 0 }
    }).filter((one) => one !== undefined),
  ),
)

/** The ring's open side, seen a little from the left. */
const hole = (radius: number) =>
  smoothPath(
    Array.from({ length: 12 }, (_, at) => ({ x: RING.left + RING.rim * (radius / RING.radius) * Math.cos((at * Math.PI) / 6), y: MIDDLE + radius * Math.sin((at * Math.PI) / 6) })),
    true,
  )
const rim = { outer: hole(RING.radius), inner: hole(RING.radius - 14) }
</script>

<template>
  <span class="zip-ring" aria-hidden="true">
    <svg :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" focusable="false">
      <path v-for="(one, at) in strip" :key="`strip-${at}`" class="zip-ring__bead" :class="{ 'zip-ring__bead--end': one.end }" :d="one.d" />
      <path v-for="(line, at) in arrow" :key="`arrow-${at}`" class="zip-ring__arrow" :d="line" />
      <path class="zip-ring__rim" :d="rim.outer" />
      <path class="zip-ring__hole" :d="rim.inner" />
      <path v-for="(one, at) in ring" :key="`ring-${at}`" class="zip-ring__bead" :class="{ 'zip-ring__bead--end': one.end }" :d="one.d" />
    </svg>
  </span>
</template>

<style scoped>
.zip-ring {
  display: block;
  flex: none;
}

.zip-ring svg {
  display: block;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.zip-ring__bead,
.zip-ring__rim {
  fill: var(--drawing-bead);
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-outline);
}

.zip-ring__bead--end {
  fill: var(--drawing-bead-second);
}

.zip-ring__hole {
  fill: var(--page-ground);
  stroke: var(--ink);
  stroke-width: var(--hand-drawn-outline);
}

.zip-ring__arrow {
  stroke: var(--muted);
  stroke-width: var(--hand-drawn-outline);
}
</style>
