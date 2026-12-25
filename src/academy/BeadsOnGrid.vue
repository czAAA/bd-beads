<script setup lang="ts">
import { DELICA_BOX, wobblyLine, type Point } from './handDrawn'
import HandDrawnDelica from './HandDrawnDelica.vue'

// The Canvas's peyote grid by the same pen: each cell is a bead on its side, its hole running up and down, every other
// line half a cell on. Decoration only: the words beside it carry the meaning.
const COLUMNS = 5
const ROWS = 5
/** A Delica 11/0 on its side in its box. */
const CELL = { width: DELICA_BOX.height, height: DELICA_BOX.width }
/** Above and below, for the thread's ends. */
const TAIL = 24
const EDGE = 4
const WIDTH = (COLUMNS + 0.5) * CELL.width + 2 * EDGE
const HEIGHT = ROWS * CELL.height + 2 * TAIL
/** The first string: rows 1 and 2, down the grid. */
const COLUMN = 2
/** The bead of the drawing above it. */
const THIS_ONE = 2
/** How far the thread shows over a bead, in from each end of its hole. */
const THREAD_IN = 6

const lineLeft = (row: number) => EDGE + (row % 2 === 0 ? CELL.width / 2 : 0)
const lineTop = (row: number) => TAIL + row * CELL.height

/** Points a cell apart, so a long line wavers all along. */
const along = (from: Point, to: Point, parts: number): Point[] =>
  Array.from({ length: parts + 1 }, (_, at) => ({ x: from.x + ((to.x - from.x) * at) / parts, y: from.y + ((to.y - from.y) * at) / parts }))

const rows = Array.from({ length: ROWS }, (_, row) => row)
const grid = [
  // Each line of the wall reaches as far as the cells above and below it.
  ...Array.from({ length: ROWS + 1 }, (_, at) => {
    const beside = [at - 1, at].filter((row) => row >= 0 && row < ROWS).map(lineLeft)
    return wobblyLine(along({ x: Math.min(...beside), y: lineTop(at) }, { x: Math.max(...beside) + COLUMNS * CELL.width, y: lineTop(at) }, COLUMNS), 900 + at, 0.8)
  }),
  ...rows.flatMap((row) =>
    Array.from({ length: COLUMNS + 1 }, (_, at) => {
      const x = lineLeft(row) + at * CELL.width
      return wobblyLine(along({ x, y: lineTop(row) }, { x, y: lineTop(row + 1) }, 2), 920 + row * 10 + at, 0.7)
    }),
  ),
]

const beads = rows.map((row) => ({ x: lineLeft(row) + (COLUMN + 0.5) * CELL.width, y: lineTop(row) + CELL.height / 2, color: row === THIS_ONE ? ('this-one' as const) : ('base' as const) }))
const HALF = CELL.height / 2 - DELICA_BOX.inset
const ends = beads.map(({ x, y }) => [{ x, y: y - HALF }, { x, y: y + HALF }] as const)
const thread = wobblyLine([{ x: beads[0]!.x + 10, y: 0 }, ...ends.flat(), { x: beads.at(-1)!.x - 10, y: HEIGHT }], 951, 1)
const stubs = ends.flatMap(([top, bottom]) => [`M${top.x} ${top.y}v${THREAD_IN}`, `M${bottom.x} ${bottom.y}v${-THREAD_IN}`])
</script>

<template>
  <span class="beads-on-grid" :style="{ width: `${WIDTH}px`, height: `${HEIGHT}px` }" aria-hidden="true">
    <svg class="beads-on-grid__strokes" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" focusable="false">
      <path v-for="(line, at) in grid" :key="at" class="beads-on-grid__line" :d="line" />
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

.beads-on-grid__line {
  stroke: var(--muted);
  stroke-width: var(--hand-drawn-inner);
}

.beads-on-grid__thread {
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
}
</style>
