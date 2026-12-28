<script setup lang="ts">
import { computed } from 'vue'
import { formFactorName, type Bead } from '../domain/beads'
import { useI18n } from '../i18n/useI18n'
import { ESTIMATED_LENGTHS, SHORT_THREAD } from './beadForms'
import DrawnBead from './DrawnBead.vue'
import { sizeArrow } from './handDrawn'

// Every size of one maker's shape at one scale, a row a size: its name, the bead from its side and from its end, with an
// arrow for each measure and its figure from the Bead data. Decoration only: the words beside it carry the meaning.
const props = defineProps<{ beads: Bead[] }>()

const { t, locale } = useI18n()

/** Px to 1 mm. */
const SCALE = 22
const PAD = 7
const NAMES = 62
/** The room a letter of a heading takes. */
const LETTER = 8
const HEADINGS = { y: 12, height: 32 }
/** From the side view's column to the upright arrow, on to its figure, and the figure's own width. */
const BESIDE = { arrow: 6, figure: 8, width: 24 }
const GAP = 16
/** Under a bead: its arrow, then the figure's line. */
const UNDER = { arrow: 11, figure: 29 }
const BETWEEN = 26

const words = computed(() => t.value.academy.beadSizes)

const layout = computed(() => {
  const widthOf = (word: string) => word.length * LETTER
  const longest = Math.max(...props.beads.map((bead) => bead.widthMm)) * SCALE
  const tallest = Math.max(...props.beads.map((bead) => bead.heightMm)) * SCALE
  const side = Math.max(longest + 2 * SHORT_THREAD, widthOf(words.value.length))
  const end = Math.max(tallest, widthOf(words.value.depth))
  const sideX = NAMES + side / 2
  const arrowX = NAMES + side + BESIDE.arrow
  const figureX = arrowX + BESIDE.figure
  const endX = figureX + Math.max(BESIDE.width, widthOf(words.value.height)) + GAP + end / 2
  let top = HEADINGS.height
  const rows = props.beads.map((bead, at) => {
    const [length, height] = [bead.widthMm * SCALE, bead.heightMm * SCALE]
    const foot = top + height
    const row = {
      bead, y: top + height / 2, figureY: foot + UNDER.figure,
      arrows: [
        sizeArrow({ x: arrowX, y: top }, { x: arrowX, y: foot }, 48 + 10 * at),
        sizeArrow({ x: sideX - length / 2, y: foot + UNDER.arrow }, { x: sideX + length / 2, y: foot + UNDER.arrow }, 49 + 10 * at),
        sizeArrow({ x: endX - height / 2, y: foot + UNDER.arrow }, { x: endX + height / 2, y: foot + UNDER.arrow }, 50 + 10 * at),
      ],
    }
    top = foot + UNDER.figure + BETWEEN
    return row
  })
  return { rows, sideX, figureX, endX, width: Math.ceil(endX + end / 2 + PAD), height: Math.ceil(top - BETWEEN + PAD) }
})

const figure = (mm: number) => mm.toLocaleString(locale.value, { minimumFractionDigits: 1 })
</script>

<template>
  <svg class="shape-sizes" :viewBox="`0 0 ${layout.width} ${layout.height}`" :width="layout.width" :height="layout.height" aria-hidden="true" focusable="false">
    <text class="shape-sizes__word" x="0" :y="HEADINGS.y">{{ t.form.unitMm }}</text>
    <text class="shape-sizes__word" :x="layout.sideX" :y="HEADINGS.y" text-anchor="middle">{{ words.length }}</text>
    <text class="shape-sizes__word" :x="layout.figureX" :y="HEADINGS.y">{{ words.height }}</text>
    <text class="shape-sizes__word" :x="layout.endX" :y="HEADINGS.y" text-anchor="middle">{{ words.depth }}</text>
    <g v-for="{ bead, y, figureY, arrows } in layout.rows" :key="bead.id">
      <text class="shape-sizes__word" x="0" :y="y - 5">{{ formFactorName(bead.formFactor) }}</text>
      <text class="shape-sizes__name" x="0" :y="y + 13">{{ bead.size }}</text>
      <DrawnBead :bead="bead" view="side" color="this-one" :x="layout.sideX" :y="y" :scale="SCALE" />
      <DrawnBead :bead="bead" view="end" color="this-one" :x="layout.endX" :y="y" :scale="SCALE" />
      <path v-for="(line, at) in arrows" :key="at" class="shape-sizes__arrow" :d="line" />
      <text class="shape-sizes__figure" :x="layout.sideX" :y="figureY" text-anchor="middle">{{ ESTIMATED_LENGTHS.has(bead.id) ? '~' : '' }}{{ figure(bead.widthMm) }}</text>
      <text class="shape-sizes__figure" :x="layout.figureX" :y="y + 5">{{ figure(bead.heightMm) }}</text>
      <text class="shape-sizes__figure" :x="layout.endX" :y="figureY" text-anchor="middle">{{ figure(bead.heightMm) }}</text>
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
