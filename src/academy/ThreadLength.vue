<script setup lang="ts">
import { computed } from 'vue'
import { findBead } from '../domain/beads'
import { useI18n } from '../i18n/useI18n'
import { EXAMPLE_BAND } from './articles/start-a-peyote-band/exampleBand'
import { wobblyLine } from './handDrawn'

// How much thread a band takes, as a formula with the example band's figure under each letter. Decoration only: the
// list under it says what each letter is.
const { t, locale } = useI18n()

const WIDTH = 350
const HEIGHT = 84
const LETTER_Y = 28
const FIGURE_Y = 66

/** Each bead of the height is two rows. The first pass strings two, each later one weaves one. */
const PASSES = 2 * EXAMPLE_BAND.high - 1
const ENDS_CM = 35
const beadCm = findBead('miyuki/delica/11-0')!.widthMm / 10

const RESULT_X = 310
const under = wobblyLine([{ x: RESULT_X - 38, y: 52 }, { x: RESULT_X, y: 50 }, { x: RESULT_X + 38, y: 52 }], 45, 0.8)

const signs = [
  { x: 53, text: '×' },
  { x: 117, text: '×' },
  { x: 189, text: '+' },
  { x: 252, text: '≈' },
]

const terms = computed(() => {
  const number = (value: number) => value.toLocaleString(locale.value)
  const cm = (value: number) => `${number(value)} ${t.value.form.unitCm}`
  return {
    letters: [
      { x: 21, letter: 'P', figure: number(PASSES) },
      { x: 85, letter: 'W', figure: number(EXAMPLE_BAND.wide) },
      { x: 153, letter: 'Bw', figure: cm(beadCm) },
      { x: 221, letter: 'T', figure: cm(ENDS_CM) },
    ],
    result: cm(Math.round(PASSES * EXAMPLE_BAND.wide * beadCm + ENDS_CM)),
  }
})
</script>

<template>
  <span class="thread-length" :style="{ width: `${WIDTH}px`, height: `${HEIGHT}px` }" aria-hidden="true">
    <svg class="thread-length__formula" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" focusable="false">
      <template v-for="{ x, letter, figure } in terms.letters" :key="letter">
        <text class="thread-length__letter" :x="x" :y="LETTER_Y">{{ letter }}</text>
        <text class="thread-length__figure" :x="x" :y="FIGURE_Y">{{ figure }}</text>
      </template>
      <text v-for="{ x, text } in signs" :key="x" class="thread-length__sign" :x="x" :y="LETTER_Y">{{ text }}</text>
      <text class="thread-length__letter" :x="RESULT_X" :y="LETTER_Y">{{ terms.result }}</text>
      <path class="thread-length__under" :d="under" />
    </svg>
  </span>
</template>

<style scoped>
.thread-length {
  display: block;
  flex: none;
}

.thread-length__formula {
  display: block;
  overflow: visible;
  text-anchor: middle;
  dominant-baseline: central;
}

.thread-length__letter {
  fill: var(--ink);
  font: var(--type-serif-heading);
}

.thread-length__sign {
  fill: var(--muted);
  font: var(--type-title);
}

.thread-length__figure {
  fill: var(--muted);
  font: var(--type-control);
}

.thread-length__under {
  fill: none;
  stroke: var(--drawing-thread);
  stroke-width: var(--drawing-thread-width);
  stroke-linecap: round;
}
</style>
