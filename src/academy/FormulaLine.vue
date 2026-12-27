<script setup lang="ts">
import { wobblyLine } from './handDrawn'

// A formula with an example's figure under each letter (HandDrawn card, Thread length). Decoration only: the list under
// it says what each letter is.
const { width, result } = defineProps<{
  width: number
  letters: readonly { x: number; letter: string; figure: string }[]
  signs: readonly { x: number; text: string }[]
  result: { x: number; text: string }
}>()

const HEIGHT = 84
const LETTER_Y = 28
const FIGURE_Y = 66
const under = wobblyLine([{ x: result.x - 38, y: 52 }, { x: result.x, y: 50 }, { x: result.x + 38, y: 52 }], 45, 0.8)
</script>

<template>
  <span class="formula-line" :style="{ width: `${width}px`, height: `${HEIGHT}px` }" aria-hidden="true">
    <svg class="formula-line__formula" :viewBox="`0 0 ${width} ${HEIGHT}`" :width="width" :height="HEIGHT" focusable="false">
      <template v-for="{ x, letter, figure } in letters" :key="letter">
        <text class="formula-line__letter" :x="x" :y="LETTER_Y">{{ letter }}</text>
        <text class="formula-line__figure" :x="x" :y="FIGURE_Y">{{ figure }}</text>
      </template>
      <text v-for="{ x, text } in signs" :key="x" class="formula-line__sign" :x="x" :y="LETTER_Y">{{ text }}</text>
      <text class="formula-line__letter" :x="result.x" :y="LETTER_Y">{{ result.text }}</text>
      <path class="formula-line__under" :d="under" />
    </svg>
  </span>
</template>

<style scoped>
.formula-line {
  display: block;
  flex: none;
}

.formula-line__formula {
  display: block;
  overflow: visible;
  text-anchor: middle;
  dominant-baseline: central;
}

.formula-line__letter {
  fill: var(--ink);
  font: var(--type-serif-heading);
}

.formula-line__sign {
  fill: var(--muted);
  font: var(--type-title);
}

.formula-line__figure {
  fill: var(--muted);
  font: var(--type-control);
}

.formula-line__under {
  fill: none;
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
  stroke-linecap: round;
}
</style>
