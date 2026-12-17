<script setup lang="ts">
import { computed, ref } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { fillBlanks } from '../../domain/fillBlanks'
import { plural } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import ConvertSectionHead from './ConvertSectionHead.vue'
import FoundColorRow from './FoundColorRow.vue'
import FoundColorsHeader from './FoundColorsHeader.vue'

// Step 6's panel (ConvertImage card D1, ticket 1353): a row per bead color the found colors become, one Change open at a
// time. The list ticket 1356 finishes.
const { t, locale } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)

/** The colors the beads use, and how many found colors are empty when any are. */
const summary = computed(() => {
  const empty = wizard.emptyColorCount.value
  return [plural(locale.value, wizard.usedColorCount.value, words.value.colorsCount), ...(empty > 0 ? [fillBlanks(words.value.emptyCount, { n: empty })] : [])].join(' · ')
})

/** The one row whose Remap picker is open, by a found color it joins, so it stays open when a pick joins it to another. */
const remapping = ref<string>()
</script>

<template>
  <section class="convert-step__section convert-found" :aria-label="words.colorByColor" data-testid="convert-color-by-color">
    <ConvertSectionHead section="colorByColor">
      <span class="convert-found__count" role="status" data-testid="convert-found-count">{{ summary }}</span>
    </ConvertSectionHead>
    <div class="convert-found__table">
      <FoundColorsHeader />
      <ul class="convert-found__list" data-testid="convert-found-colors">
        <FoundColorRow
          v-for="row in wizard.rows.value"
          :key="row.pictureHexes[0]"
          :row="row"
          :open="!!remapping && row.pictureHexes.includes(remapping)"
          @toggle-remap="remapping = remapping && row.pictureHexes.includes(remapping) ? undefined : row.pictureHexes[0]"
        />
      </ul>
    </div>
  </section>
</template>

<style scoped>
.convert-found__count {
  font: var(--type-meta);
  color: var(--muted);
}

/* The found-colors table: its heading row and rows take their narrow columns by its width (FoundColorRow card, 0782). */
.convert-found__table {
  container: found-colors / inline-size;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
}

.convert-found__list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
}
</style>
