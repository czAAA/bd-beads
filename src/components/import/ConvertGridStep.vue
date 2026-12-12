<script setup lang="ts">
import { computed, useId } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { offeredBeads } from '../../domain/beads'
import { MAX_GRID, MIN_GRID_SIDE } from '../../domain/convertGrid'
import { fillBlanks } from '../../domain/fillBlanks'
import { formatMm } from '../../domain/projectSize'
import { pluralForm } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import BeadSection from '../project/BeadSection.vue'
import TechniqueSection from '../project/TechniqueSection.vue'
import AppButton from '../ui/AppButton.vue'
import AppStepper from '../ui/form/AppStepper.vue'
import InfoButton from '../ui/InfoButton.vue'

// Step 3's panel (ConvertImage card D2, 3B · bead first; ticket 1354): the Technique, the Bead and Turn the grid 90°,
// then Grid size, Width in beads and Width in cm, linked, the height in both (ticket 1362), and the way from one bead to the whole grid.
const { t, locale } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
const gridWords = computed(() => words.value.grid)
/** From a reference image the Bead, Technique and Turn are the Canvas's. */
const locked = computed(() => (wizard.onCanvasGrid.value ? gridWords.value.locked : undefined))
const lockedId = useId()

const range = computed(() => wizard.gridSizeRange.value)
const size = computed(() => wizard.gridSize.value)
const columns = computed(() => wizard.dimensions.value.columns)
const widths = computed(() => ({ min: Math.round(wizard.part.value.width / range.value.max), max: Math.round(wizard.part.value.width / range.value.min) }))

/** Width in cm's ends: Width in beads' own. */
const widthsCm = computed(() => ({ min: wizard.widthCmOf(widths.value.min), max: wizard.widthCmOf(widths.value.max) }))

const mostBeads = computed(() => fillBlanks(gridWords.value.mostBeads, { long: MAX_GRID.long, short: MAX_GRID.short }))
const leastShort = computed(() => fillBlanks(gridWords.value.leastShort, { n: MIN_GRID_SIDE }))
const sizeReason = computed(() => (size.value <= range.value.min ? mostBeads.value : size.value >= range.value.max ? leastShort.value : undefined))
/** Width's own ends, said as across only where they are the limit's own numbers. */
const widthReason = computed(() => {
  const { min, max } = widths.value
  if (columns.value >= max) return max === MAX_GRID.long ? fillBlanks(gridWords.value.mostAcross, { n: max }) : mostBeads.value
  if (columns.value <= min) return min === MIN_GRID_SIDE ? fillBlanks(gridWords.value.leastAcross, { n: min }) : leastShort.value
  return undefined
})
</script>

<template>
  <section class="convert-step__section" :aria-label="words.beadAndTechnique">
    <span class="convert-step__label">{{ words.beadAndTechnique }}</span>
    <!-- The pickers' panel-row side padding is taken off: the section already has its own. -->
    <div class="convert-grid-step__pickers">
      <TechniqueSection v-model:technique="wizard.technique.value" :settings="wizard.settings.value" testid="convert" :locked-body="locked" @set-setting="wizard.setSetting" />
      <BeadSection :bead="wizard.bead.value" :candidates="offeredBeads()" :locked-body="locked" @pick="wizard.beadId.value = $event" />
    </div>
    <AppButton
      icon="rotate"
      class="convert-grid-step__button"
      :label="gridWords.turn"
      :disabled="!!locked"
      :disabled-body="locked"
      :aria-describedby="locked ? lockedId : undefined"
      data-testid="convert-turn-grid"
      @click="wizard.turnGrid"
    >{{ gridWords.turn }}</AppButton>
    <p v-if="locked" :id="lockedId" class="convert-grid-step__reason" data-testid="convert-grid-locked">{{ locked }}</p>
  </section>

  <section class="convert-step__section" :aria-label="gridWords.size">
    <span class="convert-grid-step__head">
      <span class="convert-step__label">{{ gridWords.size }}</span>
      <InfoButton v-if="!wizard.onCanvasGrid.value" :label="gridWords.howToLabel" :body="gridWords.howTo" data-testid="convert-grid-howto" />
    </span>

    <div class="convert-grid-step__field">
      <span class="convert-grid-step__head">
        <span>{{ gridWords.gridSize }}</span>
        <InfoButton :label="gridWords.gridSizeInfoLabel" :body="gridWords.gridSizeInfo" data-testid="convert-grid-size-info" />
      </span>
      <span class="convert-grid-step__value">
        <AppStepper
          :model-value="size"
          :min="range.min"
          :max="range.max"
          :step-by="0.1"
          :shift-step-by="1"
          :decimals="1"
          :display="formatMm(size, locale)"
          :value-label="gridWords.gridSizeValue"
          :decrease-label="gridWords.smaller"
          :increase-label="gridWords.bigger"
          decrease-testid="convert-grid-size-less"
          increase-testid="convert-grid-size-more"
          value-testid="convert-grid-size-value"
          @update:model-value="wizard.setGridSize"
        />
        <span class="convert-grid-step__unit">px</span>
      </span>
      <p v-if="sizeReason" class="convert-grid-step__reason" data-testid="convert-grid-size-reason">{{ sizeReason }}</p>
    </div>

    <div class="convert-grid-step__field">
      <span>{{ gridWords.widthBeads }}</span>
      <span class="convert-grid-step__value">
        <AppStepper
          :model-value="columns"
          :min="widths.min"
          :max="widths.max"
          :value-label="gridWords.widthBeads"
          :decrease-label="gridWords.fewerAcross"
          :increase-label="gridWords.moreAcross"
          decrease-testid="convert-width-less"
          increase-testid="convert-width-more"
          value-testid="convert-width-value"
          @update:model-value="wizard.setWidth"
        />
        <span class="convert-grid-step__unit">{{ pluralForm(locale, columns, gridWords.beadUnit) }}</span>
      </span>
      <p v-if="widthReason" class="convert-grid-step__reason" data-testid="convert-width-reason">{{ widthReason }}</p>
    </div>

    <div class="convert-grid-step__field">
      <span class="convert-grid-step__head">
        <span>{{ gridWords.widthCm }}</span>
        <InfoButton :label="gridWords.widthCmInfoLabel" :body="gridWords.widthCmInfo" data-testid="convert-width-cm-info" />
      </span>
      <span class="convert-grid-step__value">
        <AppStepper
          :model-value="wizard.sizeCm.value.width"
          :min="widthsCm.min"
          :max="widthsCm.max"
          :decimals="1"
          :display="formatMm(wizard.sizeCm.value.width, locale)"
          :value-label="gridWords.widthCm"
          :decrease-label="gridWords.narrower"
          :increase-label="gridWords.wider"
          decrease-testid="convert-width-cm-less"
          increase-testid="convert-width-cm-more"
          value-testid="convert-width-cm-value"
          @update:model-value="wizard.setWidthCm"
        />
        <span class="convert-grid-step__unit">{{ t.form.unitCm }}</span>
      </span>
      <p v-if="widthReason" class="convert-grid-step__reason" data-testid="convert-width-cm-reason">{{ widthReason }}</p>
    </div>

    <div>
      <div class="convert-grid-step__row">
        <span class="convert-grid-step__head">
          <span>{{ gridWords.heightBeads }}</span>
          <InfoButton :label="gridWords.heightInfoLabel" :body="gridWords.heightInfo" data-testid="convert-height-info" />
        </span>
        <span class="convert-grid-step__read" data-testid="convert-height-beads">{{ wizard.dimensions.value.rows }}</span>
      </div>
      <div class="convert-grid-step__row">
        <span>{{ gridWords.heightCm }}</span>
        <span class="convert-grid-step__read" data-testid="convert-height-cm">{{ formatMm(wizard.sizeCm.value.height, locale) }}</span>
      </div>
    </div>

    <AppButton v-if="!wizard.onCanvasGrid.value" icon="grid" class="convert-grid-step__button" data-testid="convert-whole-grid" @click="wizard.wholeGrid.value = !wizard.wholeGrid.value">
      {{ wizard.wholeGrid.value ? gridWords.backToOne : gridWords.showWhole }}
    </AppButton>
  </section>
</template>

<style scoped>
.convert-grid-step__pickers {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}

.convert-grid-step__pickers :deep(.panel-picker:not(.panel-picker--bare)),
.convert-grid-step__pickers :deep(.bead-section) {
  padding-inline: 0;
}

.convert-grid-step__button {
  align-self: flex-start;
  min-height: var(--field-height);
}

.convert-grid-step__head {
  display: inline-flex;
  align-items: center;
  gap: var(--space-4);
}

.convert-grid-step__field {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  align-items: flex-start;
  font: var(--type-control);
  color: var(--ink);
}

.convert-grid-step__value {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-8);
}

.convert-grid-step__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-8);
  min-height: var(--control-height-plain);
  font: var(--type-control);
  color: var(--ink);
}

.convert-grid-step__read {
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.convert-grid-step__unit,
.convert-grid-step__reason {
  font: var(--type-meta);
  color: var(--muted);
}

.convert-grid-step__reason {
  margin: 0;
}
</style>
