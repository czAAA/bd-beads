<script setup lang="ts">
import { computed } from 'vue'
import { findBead } from '../domain/beads'
import { useI18n } from '../i18n/useI18n'
import { wobblyLine, type Point } from './handDrawn'
import NeedleThroughBead from './NeedleThroughBead.vue'

// The Article's bead on the needle, its length and its diameter on it, from the Bead data.
const { t, locale } = useI18n()

const WIDTH = 306
const HEIGHT = 116
/** Where NeedleThroughBead stands, and its bead's edges in it. */
const DRAWING = { x: 74, y: 10 }
const BEAD = { left: DRAWING.x + 21, right: DRAWING.x + 59, top: DRAWING.y + 17, bottom: DRAWING.y + 63 }
const HEAD = 4
/** Clear of the bead's ring; the thread's tail runs between the bead and the upright arrow. */
const UNDER = BEAD.bottom + 13
const BESIDE = DRAWING.x - 10

/** Both ways between two points, a head at each. */
function arrow(from: Point, to: Point, seed: number): string {
  const flat = from.y === to.y
  const head = ({ x, y }: Point, way: number) => (flat ? `M${x + way * HEAD} ${y - HEAD}L${x} ${y}L${x + way * HEAD} ${y + HEAD}` : `M${x - HEAD} ${y + way * HEAD}L${x} ${y}L${x + HEAD} ${y + way * HEAD}`)
  const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
  return wobblyLine([from, middle, to], seed, 0.4) + head(from, 1) + head(to, -1)
}

const arrows = [arrow({ x: BEAD.left, y: UNDER }, { x: BEAD.right, y: UNDER }, 48), arrow({ x: BESIDE, y: BEAD.top }, { x: BESIDE, y: BEAD.bottom }, 49)]
const sizes = computed(() => {
  const bead = findBead('miyuki/delica/11-0')!
  const measure = (mm: number) => `${mm.toLocaleString(locale.value)} ${t.value.form.unitMm}`
  return { length: measure(bead.widthMm), diameter: measure(bead.heightMm) }
})
</script>

<template>
  <span class="bead-sizes" :style="{ width: `${WIDTH}px`, height: `${HEIGHT}px` }" aria-hidden="true">
    <NeedleThroughBead class="bead-sizes__bead" :style="{ left: `${DRAWING.x}px`, top: `${DRAWING.y}px` }" />
    <svg class="bead-sizes__marks" :viewBox="`0 0 ${WIDTH} ${HEIGHT}`" :width="WIDTH" :height="HEIGHT" focusable="false">
      <path v-for="(line, at) in arrows" :key="at" class="bead-sizes__arrow" :d="line" />
      <text class="bead-sizes__size" :x="(BEAD.left + BEAD.right) / 2" :y="UNDER + 18" text-anchor="middle">{{ sizes.length }}</text>
      <text class="bead-sizes__size" :x="BESIDE - 8" :y="(BEAD.top + BEAD.bottom) / 2 + 4" text-anchor="end">{{ sizes.diameter }}</text>
    </svg>
  </span>
</template>

<style scoped>
.bead-sizes {
  position: relative;
  display: block;
  flex: none;
}

.bead-sizes .bead-sizes__bead {
  position: absolute;
  max-width: none;
}

.bead-sizes__marks {
  position: absolute;
  inset: 0;
  overflow: visible;
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.bead-sizes__arrow {
  stroke: var(--muted);
  stroke-width: var(--hand-drawn-inner);
}

.bead-sizes__size {
  fill: var(--ink);
  font: var(--type-meta);
}
</style>
