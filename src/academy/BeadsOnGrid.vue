<script setup lang="ts">
import { DELICA_BOX, sketchOutline, wobblyLine, type Point } from './handDrawn'
import HandDrawnDelica from './HandDrawnDelica.vue'

// The Canvas's peyote grid by the same pen: each cell is a bead on its side, its hole running up and down, every other
// line half a cell on. The lines stand apart, which the Canvas's don't, so the thread shows between the beads.
// Decoration only: the words beside it carry the meaning.
const COLUMNS = 5
const ROWS = 5
/** A Delica 11/0 on its side in its box. */
const CELL = { width: DELICA_BOX.height, height: DELICA_BOX.width }
/** Between two lines of the grid. */
const LINE_GAP = 18
const LINE_PITCH = CELL.height + LINE_GAP
/** Above and below, for the thread's ends. */
const TAIL = 24
const EDGE = 4
const WIDTH = (COLUMNS + 0.5) * CELL.width + 2 * EDGE
const HEIGHT = ROWS * LINE_PITCH - LINE_GAP + 2 * TAIL
/** The first string: rows 1 and 2, down the grid. */
const COLUMN = 2
/** The bead of the drawing above it. */
const THIS_ONE = 2
/** How far the thread shows over a bead, in from each end of its hole. */
const THREAD_IN = 6

const lineLeft = (row: number) => EDGE + (row % 2 === 0 ? CELL.width / 2 : 0)
const lineTop = (row: number) => TAIL + row * LINE_PITCH

/** An empty cell, clear of its neighbours by the bead's own inset; clockwise from the top's middle. */
const SOFT = 5
const brick = (left: number, top: number): Point[] => {
  const [right, bottom] = [left + CELL.width - DELICA_BOX.inset, top + CELL.height - DELICA_BOX.inset]
  const [x, y] = [left + DELICA_BOX.inset, top + DELICA_BOX.inset]
  const [midX, midY] = [(x + right) / 2, (y + bottom) / 2]
  return [
    { x: midX, y },
    { x: right - SOFT, y },
    { x: right, y: y + SOFT },
    { x: right, y: midY },
    { x: right, y: bottom - SOFT },
    { x: right - SOFT, y: bottom },
    { x: midX, y: bottom },
    { x: x + SOFT, y: bottom },
    { x, y: bottom - SOFT },
    { x, y: midY },
    { x, y: y + SOFT },
    { x: x + SOFT, y },
  ]
}

const rows = Array.from({ length: ROWS }, (_, row) => row)
const bricks = rows.flatMap((row) =>
  Array.from({ length: COLUMNS }, (_, column) => column)
    .filter((column) => column !== COLUMN)
    .map((column) => `${sketchOutline(brick(lineLeft(row) + column * CELL.width, lineTop(row)), 700 + row * 10 + column)}Z`),
)

const beads = rows.map((row) => ({ x: lineLeft(row) + (COLUMN + 0.5) * CELL.width, y: lineTop(row) + CELL.height / 2, color: row === THIS_ONE ? ('this-one' as const) : ('base' as const) }))
const HALF = CELL.height / 2 - DELICA_BOX.inset
const ends = beads.map(({ x, y }) => [{ x, y: y - HALF }, { x, y: y + HALF }] as const)
const thread = wobblyLine([{ x: beads[0]!.x + 10, y: 0 }, ...ends.flat(), { x: beads.at(-1)!.x - 10, y: HEIGHT }], 951, 0.6)
const stubs = ends.flatMap(([top, bottom]) => [`M${top.x} ${top.y}v${THREAD_IN}`, `M${bottom.x} ${bottom.y}v${-THREAD_IN}`])
</script>

<template>
  <span class="beads-on-grid" :style="{ width: `${WIDTH}px`, height: `${HEIGHT}px` }" aria-hidden="true">
    <svg class="beads-on-grid__strokes" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" focusable="false">
      <path v-for="(cell, at) in bricks" :key="at" class="beads-on-grid__cell" :d="cell" />
      <path class="beads-on-grid__thread" :d="thread" />
    </svg>
    <HandDrawnDelica
      v-for="(bead, at) in beads"
      :key="at"
      class="beads-on-grid__bead"
      :style="{ left: `${bead.x - DELICA_BOX.width / 2}px`, top: `${bead.y - DELICA_BOX.height / 2}px` }"
      :color="bead.color"
      plain
    />
    <svg class="beads-on-grid__strokes" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" focusable="false">
      <path v-for="(stub, at) in stubs" :key="at" class="beads-on-grid__thread" :d="stub" />
    </svg>
  </span>
</template>

<style scoped>
.beads-on-grid {
  position: relative;
  display: block;
  flex: none;
}

.beads-on-grid__strokes {
  position: absolute;
  inset: 0;
  overflow: visible;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.beads-on-grid__bead {
  position: absolute;
  rotate: -90deg;
}

.beads-on-grid__cell {
  fill: var(--line);
}

.beads-on-grid__thread {
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
}
</style>
