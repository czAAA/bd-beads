<script setup lang="ts">
import { computed, ref } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { estimatedGrams, formatGrams } from '../../domain/beadQuantities'
import { fillBlanks } from '../../domain/fillBlanks'
import { plural } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import { weightInfoWords } from '../../i18n/weightWords'
import BeadsTable from '../palette/BeadsTable.vue'
import ConvertSectionHead from './ConvertSectionHead.vue'
import FoundColorRow from './FoundColorRow.vue'

const { t, locale } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)

const summary = computed(() => {
  const empty = wizard.emptyColorCount.value
  return [plural(locale.value, wizard.usedColorCount.value, words.value.colorsCount), ...(empty > 0 ? [fillBlanks(words.value.emptyCount, { n: empty })] : [])].join(' · ')
})

const weightOf = (count: number) => {
  const grams = estimatedGrams(count, wizard.bead.value)
  return grams === undefined ? undefined : formatGrams(grams, t.value.quantities.gramsUnit, locale.value)
}
const total = computed(() => {
  const body = weightInfoWords(t.value, locale.value, wizard.bead.value)
  return {
    colors: wizard.usedColorCount.value,
    beads: wizard.beadCount.value,
    weight: weightOf(wizard.beadCount.value),
    info: body ? { label: t.value.quantities.weightInfoLabel, body } : undefined,
  }
})

/** By a found color it joins, so the picker stays open when a pick joins the row to another. */
const remapping = ref<string>()
</script>

<template>
  <section class="convert-step__section convert-found" :aria-label="words.colorByColor" data-testid="convert-color-by-color">
    <ConvertSectionHead section="colorByColor">
      <span class="convert-found__count" role="status" data-testid="convert-found-count">{{ summary }}</span>
    </ConvertSectionHead>
    <BeadsTable
      class="convert-found__table"
      from-picture
      :rows="wizard.rows.value"
      :row-key="(row) => row.pictureHexes[0]!"
      :codes="wizard.rows.value.some((row) => !!row.result?.code)"
      :grams="!!total.weight"
      :actions="2"
      :total="total"
      data-testid="convert-found-colors"
    >
      <template #row="{ row, form }">
        <FoundColorRow
          :row="row"
          :form="form"
          :grams="row.result && weightOf(row.count)"
          :open="!!remapping && row.pictureHexes.includes(remapping)"
          @toggle-remap="remapping = remapping && row.pictureHexes.includes(remapping) ? undefined : row.pictureHexes[0]"
        />
      </template>
    </BeadsTable>
  </section>
</template>

<style scoped>
.convert-found__count {
  font: var(--type-meta);
  color: var(--muted);
}

.convert-found__table {
  --beads-table-ground: var(--canvas);
}
</style>
