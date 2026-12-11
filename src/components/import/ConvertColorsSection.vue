<script setup lang="ts">
import { computed, useId } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import type { ColorSource } from '../../domain/convertColors'
import { fillBlanks } from '../../domain/fillBlanks'
import { groupThousands } from '../../domain/formatNumber'
import { colorCatalogIds } from '../../domain/beads'
import { catalogName } from '../../domain/palette'
import { measuredColorSource } from '../../domain/colorCatalog'
import { beadPaletteNote } from '../../i18n/measuredColorWords'
import { pluralForm } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import BeadSwatchChip from '../palette/BeadSwatchChip.vue'
import AppMenuItem from '../ui/AppMenuItem.vue'
import AppNote from '../ui/AppNote.vue'
import InfoButton from '../ui/InfoButton.vue'
import MenuButton from '../ui/MenuButton.vue'
import ConvertFinishFilter from './ConvertFinishFilter.vue'

// Where the colors come from, on the Colors step (ConvertImage card DS-2; tickets 0747, 0758, 0901, 1353): match to with
// what it does behind an Info button, the Finish filter and how many bead colors that leaves.
const { t, locale } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
const sourceLabelId = useId()
/** Where the chosen catalog's colors were read from (tickets 0886, 1068): the note says so in its own words. */
const measuredFrom = computed(() => measuredColorSource(wizard.beadCatalog.value))
/** colors from's menu (ConvertImage card DS-2, ticket 1339): a Color catalog each, as the Palette names its section, and Exact. */
const sourceOptions = computed<{ value: ColorSource; label: string }[]>(() => [
  ...colorCatalogIds().map((id) => ({ value: id, label: catalogName(id) })),
  { value: 'exact', label: words.value.exact },
])
const sourceLabel = computed(() => sourceOptions.value.find((option) => option.value === wizard.source.value)?.label ?? '')
const count = (n: number) => groupThousands(n, locale.value)
/** Where colors come from: the choice's note led by its name, with the Finish note for a catalog (ticket 0896). */
const sourceNote = computed(() => {
  const source = wizard.source.value
  const label = sourceOptions.value.find((option) => option.value === source)?.label ?? ''
  const note =
    source === 'exact' ? words.value.exactNote : fillBlanks(beadPaletteNote(t.value, measuredFrom.value), { catalog: label, size: wizard.catalogSizeUsed.value })
  return [`${label}: ${note}`, ...(source === 'exact' ? [] : [words.value.finish.note])].join(' ')
})

/** The count line: the source's codes in the Finishes on (ticket 0901), as bead colors ("1 191 bead colors in size 11/0", ticket 0966). */
const codes = computed(() => fillBlanks(pluralForm(locale.value, wizard.codesLeft.value, words.value.codesInSize), { size: wizard.catalogSizeUsed.value, count: count(wizard.codesLeft.value) }))
/** The count line with how many of those codes are measured (ticket 0905), as the legend reads it. */
const codesLine = computed(() => `${codes.value} · ${fillBlanks(words.value.measuredIn, { n: count(wizard.measuredLeft.value) })}`)
/** Fewer codes left in the Finishes on than colors asked: as many colors come out, and the line says so (DS-2). */
const tooFew = computed(() =>
  wizard.finishesShort.value
    ? fillBlanks(pluralForm(locale.value, wizard.codesLeft.value, words.value.finish.tooFew), { asked: count(wizard.maxColors.value) }, { count: count(wizard.codesLeft.value) })
    : undefined,
)

</script>

<template>
  <div class="convert-colors" data-testid="convert-colors">
      <span class="convert-colors__label convert-colors__source-head">
        <span :id="sourceLabelId">{{ words.matchTo }}</span>
        <InfoButton :label="words.whereColorsFrom" :body="sourceNote" data-testid="convert-color-source-info" />
      </span>
      <div class="convert-colors__source">
        <MenuButton :label="sourceLabel" :aria-describedby="sourceLabelId" data-wrap-ok data-testid="convert-color-source">
          <AppMenuItem
            v-for="option in sourceOptions"
            :key="option.value"
            :chosen="option.value === wizard.source.value"
            class="convert-colors__source-item"
            :data-value="option.value"
            data-testid="convert-color-source-option"
            @select="wizard.setSource(option.value)"
          >
            <span>{{ option.label }}</span>
          </AppMenuItem>
        </MenuButton>
        <ConvertFinishFilter :codes="codes" />
      </div>
      <span v-if="wizard.source.value !== 'exact'" class="convert-colors__counts">
        <span class="convert-colors__codes" data-testid="convert-codes">{{ codesLine }}</span>
        <span class="convert-colors__legend" data-testid="convert-legend">
          <BeadSwatchChip :size="12" :approximate="true" :tip="false" />
          {{ t.palette.beadColors.legendApproximate }}
        </span>
      </span>
      <span v-if="tooFew" class="convert-colors__too-few" role="status" data-testid="convert-too-few">{{ tooFew }}</span>
    <AppNote v-if="wizard.source.value !== 'exact' && wizard.catalogState.value === 'failed'" role="alert" data-testid="convert-catalog-failed">
      {{ t.palette.beadColors.failed }}
    </AppNote>
  </div>
</template>

<style scoped>
.convert-colors {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.convert-colors__label {
  font: var(--type-label);
  color: var(--muted);
}

.convert-colors__source-head {
  display: inline-flex;
  align-items: center;
  gap: var(--space-4);
}

/* match to fills the row beside Finish (DS-2); each item's count stands at its right. */
.convert-colors__source {
  display: flex;
  gap: var(--space-8);
  align-items: flex-start;
}

.convert-colors__source > :deep(.menu-button) {
  flex: 1 1 auto;
  min-width: 0;
}

/* A long source wraps to a second line rather than being cut (DS-2). */
.convert-colors__source > :deep(.menu-button) > .app-button {
  width: 100%;
  height: auto;
  min-height: var(--control-height);
  padding: var(--space-6) var(--space-8) var(--space-6) var(--space-10);
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;
}

.convert-colors__source :deep(.app-button) {
  justify-content: space-between;
}

.convert-colors__source-item :deep(.app-menu-item__label) {
  display: flex;
  flex: 1 1 auto;
  gap: var(--space-12);
  align-items: baseline;
  justify-content: space-between;
}

.convert-colors__counts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4) var(--space-12);
  justify-content: space-between;
}

.convert-colors__legend {
  display: inline-flex;
  gap: var(--space-6);
  align-items: center;
  font: var(--type-meta-small);
  color: var(--muted);
}

.convert-colors__codes {
  font: var(--type-meta-small);
  color: var(--muted);
}

.convert-colors__too-few {
  font: var(--type-control);
  font-weight: 500;
  color: var(--ink);
}
</style>
