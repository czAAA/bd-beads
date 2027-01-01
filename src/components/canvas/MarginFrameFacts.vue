<script setup lang="ts">
import { computed, ref } from 'vue'
import { useFittingForm } from '../../composables/canvas/useFittingForm'
import { computeColorQuantities } from '../../domain/beadQuantities'
import type { FrameId } from '../../domain/grid'
import { frameById, lettersOn } from '../../domain/layerRecord'
import { projectPalette } from '../../domain/palette'
import type { Project } from '../../domain/project'
import { listedColorName } from '../../i18n/colorName'
import { useI18n } from '../../i18n/useI18n'
import LetterDisc from '../palette/LetterDisc.vue'
import AppSwitch from '../ui/AppSwitch.vue'
import type { FactsForm } from './marginForms'
import { rowWidth } from './rowFit'
import RowMarksSwitch from './RowMarksSwitch.vue'
import type { FrameActions } from './frameActions'

const props = defineProps<{
  project: Project
  frame: FrameId
  actions: Pick<FrameActions, 'setLetters' | 'setColorCounts' | 'setBeadOrder'>
  /** The forms the foot allows, best first. */
  forms: readonly FactsForm[]
  /** In the sheet's drafting px; Infinity beside Row progress, which was fitted to the facts. */
  room: number
}>()

const { t } = useI18n()
const layer = computed(() => frameById(props.project, props.frame))
const LEGEND_MAX = 8
const legend = computed(() => {
  const palette = projectPalette(props.project)
  const slot = (hex: string) => {
    const index = palette.colors.findIndex((color) => color.hex === hex)
    return index < 0 ? palette.colors.length : index
  }
  const used = computeColorQuantities(props.project, palette, props.frame).sort((a, b) => slot(a.hex) - slot(b.hex))
  return used.map(({ colorId, hex }) => ({
    hex,
    letter: props.project.paletteLetters?.[hex],
    name: listedColorName(t.value, palette.byId(colorId), hex),
  }))
})
const shownLegend = computed(() => legend.value.slice(0, LEGEND_MAX))
const moreColors = computed(() => Math.max(0, legend.value.length - LEGEND_MAX))
const legendLabel = computed(() => legend.value.map((color) => `${color.letter} ${color.name}`.trim()).join(', '))

const rowEl = ref<HTMLElement>()

/** As one key: the foot fits the facts again when it changes. */
const words = computed(() => JSON.stringify([t.value.frame.lettersLabel, t.value.rowProgress.colorCounts, t.value.rowProgress.beadOrder, legend.value.length]))
const form = useFittingForm({
  forms: () => (layer.value ? props.forms : []),
  room: () => props.room,
  measure: () => rowWidth(rowEl.value),
  observed: () => [rowEl.value],
  labels: () => words.value,
})
const shows = computed(() => ({
  letters: form.value !== 'legend',
  counts: form.value === 'all' || form.value === 'noOrder',
  order: form.value === 'all',
}))
defineExpose({ words })
</script>

<template>
  <div v-if="form" ref="rowEl" class="margin-facts" :style="Number.isFinite(room) ? { maxWidth: `${room}px` } : undefined" :data-form="form" data-testid="margin-facts">
    <span v-if="shownLegend.length" class="margin-facts__legend" role="img" :aria-label="legendLabel" data-testid="margin-legend">
      <LetterDisc v-for="color in shownLegend" :key="color.hex" class="margin-facts__disc" :hex="color.hex" :letter="color.letter" aria-hidden="true" />
      <span v-if="moreColors" class="margin-facts__more" aria-hidden="true" data-testid="margin-legend-more">+{{ moreColors }}</span>
    </span>
    <span v-if="shows.letters" class="margin-facts__switch">
      <span aria-hidden="true">{{ t.frame.lettersLabel }}</span>
      <AppSwitch :model-value="lettersOn(project, frame)" :label="t.frame.lettersLabel" data-testid="margin-letters" @update:model-value="actions.setLetters" />
    </span>
    <span v-if="shows.counts" class="margin-facts__switch">
      <span aria-hidden="true">{{ t.rowProgress.colorCounts }}</span>
      <RowMarksSwitch id="color-counts" :project="project" :frame="frame" :actions="actions" />
    </span>
    <span v-if="shows.order" class="margin-facts__switch">
      <span aria-hidden="true">{{ t.rowProgress.beadOrder }}</span>
      <RowMarksSwitch id="bead-order" :project="project" :frame="frame" :actions="actions" />
    </span>
  </div>
</template>

<style scoped>
.margin-facts {
  display: flex;
  align-items: center;
  gap: var(--space-12);
  min-width: 0;
  white-space: nowrap;
}

.margin-facts__legend,
.margin-facts__switch {
  display: inline-flex;
  flex: none;
  align-items: center;
}

.margin-facts__legend {
  gap: var(--space-4);
}

.margin-facts__more {
  font: var(--type-meta-small);
  color: var(--body);
}

.margin-facts__switch {
  gap: var(--space-8);
  font: var(--type-small);
  color: var(--body);
}
</style>
