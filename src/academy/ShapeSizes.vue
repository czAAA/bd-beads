<script setup lang="ts">
import { computed } from 'vue'
import type { Bead } from '../domain/beads'
import { useI18n } from '../i18n/useI18n'
import { ESTIMATED_LENGTHS, SHORT_THREAD } from './beadForms'
import DrawnBead from './DrawnBead.vue'
import { sizeArrow } from './handDrawn'

// Every size of one maker's shape at one scale, each from its side and under it from its end, with an arrow for each
// measure and its figure from the Bead data. Decoration only: the words beside it carry the meaning.
const props = defineProps<{ beads: Bead[] }>()

const { t, locale } = useI18n()

/** Px to 1 mm. */
const SCALE = 22
const IN_A_ROW = 4
/** The words at the left: the least room, and by the longest word's letters where a language needs more. */
const WORDS = { least: 88, letter: 8, gap: 8 }
/** Half the room a figure under a small bead needs. */
const HALF_FIGURE = 16
/** From the bead's thread to its upright arrow, on to the figure, and the figure's own width. */
const BESIDE = { arrow: 7, figure: 8, width: 24 }
const GAP = 14
const PAD = 7
/** Under a bead: its arrow, then the figure's line. */
const UNDER = { arrow: 11, figure: 29 }
const TO_END = 14
const TO_NAME = 24
const BETWEEN = 34

const words = computed(() => {
  const { height, length, depth } = t.value.academy.beadSizes
  const inMm = (word: string) => `${word}, ${t.value.form.unitMm}`
  return { height: inMm(height), length: inMm(length), depth: inMm(depth) }
})

const layout = computed(() => {
  const longest = Math.max(...Object.values(words.value).map((word) => word.length))
  const wordsRoom = Math.max(WORDS.least, longest * WORDS.letter + WORDS.gap)
  let top = PAD
  let right = 0
  const rows = Array.from({ length: Math.ceil(props.beads.length / IN_A_ROW) }, (_, row) => {
    const beads = props.beads.slice(row * IN_A_ROW, (row + 1) * IN_A_ROW)
    const tallest = Math.max(...beads.map((bead) => bead.heightMm)) * SCALE
    const sideFoot = top + tallest
    const endFoot = sideFoot + UNDER.figure + TO_END + tallest
    let left = wordsRoom
    const columns = beads.map((bead, at) => {
      const [length, height] = [bead.widthMm * SCALE, bead.heightMm * SCALE]
      const x = left + Math.max(height / 2, HALF_FIGURE, length / 2 + SHORT_THREAD)
      const beside = x + length / 2 + SHORT_THREAD + BESIDE.arrow
      left = Math.max(x + height / 2, beside + BESIDE.figure + BESIDE.width) + GAP
      const seed = 48 + 10 * (row * IN_A_ROW + at)
      return {
        bead, x, sideY: sideFoot - height / 2, endY: endFoot - height / 2, figureX: beside + BESIDE.figure,
        arrows: [
          sizeArrow({ x: beside, y: sideFoot - height }, { x: beside, y: sideFoot }, seed),
          sizeArrow({ x: x - length / 2, y: sideFoot + UNDER.arrow }, { x: x + length / 2, y: sideFoot + UNDER.arrow }, seed + 1),
          sizeArrow({ x: x - height / 2, y: endFoot + UNDER.arrow }, { x: x + height / 2, y: endFoot + UNDER.arrow }, seed + 2),
        ],
      }
    })
    right = Math.max(right, left - GAP)
    const nameY = endFoot + UNDER.figure + TO_NAME
    top = nameY + BETWEEN
    return { columns, sideFoot, endFoot, nameY }
  })
  return { rows, width: Math.ceil(right + PAD), height: Math.ceil(top - BETWEEN + PAD) }
})

const brand = props.beads[0]!.brand.name
const figure = (mm: number) => mm.toLocaleString(locale.value, { minimumFractionDigits: 1 })
</script>

<template>
  <svg class="shape-sizes" :viewBox="`0 0 ${layout.width} ${layout.height}`" :width="layout.width" :height="layout.height" aria-hidden="true" focusable="false">
    <g v-for="({ columns, sideFoot, endFoot, nameY }, row) in layout.rows" :key="row">
      <text class="shape-sizes__word" x="0" :y="columns[0]!.sideY + 5">{{ words.height }}</text>
      <text class="shape-sizes__word" x="0" :y="sideFoot + UNDER.figure">{{ words.length }}</text>
      <text class="shape-sizes__word" x="0" :y="endFoot + UNDER.figure">{{ words.depth }}</text>
      <text class="shape-sizes__name" x="0" :y="nameY">{{ brand }}</text>
      <g v-for="{ bead, x, sideY, endY, figureX, arrows } in columns" :key="bead.id" text-anchor="middle">
        <DrawnBead :bead="bead" view="side" color="this-one" :x="x" :y="sideY" :scale="SCALE" />
        <DrawnBead :bead="bead" view="end" color="this-one" :x="x" :y="endY" :scale="SCALE" />
        <path v-for="(line, at) in arrows" :key="at" class="shape-sizes__arrow" :d="line" />
        <text class="shape-sizes__figure" :x="figureX" :y="sideY + 5" text-anchor="start">{{ figure(bead.heightMm) }}</text>
        <text class="shape-sizes__figure" :x="x" :y="sideFoot + UNDER.figure">{{ ESTIMATED_LENGTHS.has(bead.id) ? '~' : '' }}{{ figure(bead.widthMm) }}</text>
        <text class="shape-sizes__figure" :x="x" :y="endFoot + UNDER.figure">{{ figure(bead.heightMm) }}</text>
        <text class="shape-sizes__name" :x="x" :y="nameY">{{ bead.size }}</text>
      </g>
    </g>
  </svg>
</template>

<style scoped>
.shape-sizes {
  display: block;
  flex: none;
  overflow: visible;
}

.shape-sizes__arrow {
  fill: none;
  stroke: var(--muted);
  stroke-width: var(--hand-drawn-inner);
  stroke-linecap: round;
  stroke-linejoin: round;
}

.shape-sizes__name {
  fill: var(--ink);
  font: var(--type-control);
}

.shape-sizes__figure {
  fill: var(--ink);
  font: var(--type-meta);
}

.shape-sizes__word {
  fill: var(--muted);
  font: var(--type-meta-small);
}
</style>
