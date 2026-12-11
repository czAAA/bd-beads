<script setup lang="ts">
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { useConvertSizeReadings } from '../../composables/import/useConvertSizeReadings'
import { useI18n } from '../../i18n/useI18n'
import ValueSlider from '../ui/form/ValueSlider.vue'

// The Width slider of the Grid step (ConvertImage card DS-1; tickets 0896, 1353): the doubling scale, its value in both
// units.
const { t } = useI18n()
const wizard = useConvertImageWizardState()
const readings = useConvertSizeReadings(wizard)
</script>

<template>
  <ValueSlider
    :label="t.form.widthLabel"
    :model-value="wizard.sizing.value.width"
    :min="wizard.sizing.value.range.min"
    :max="wizard.sizing.value.range.max"
    :value="readings.width.value.value"
    :secondary="readings.width.value.secondary"
    :valuetext="readings.width.value.valuetext"
    :min-label="readings.width.value.minLabel"
    :max-label="readings.width.value.maxLabel"
    :marks="readings.widthMarks.value"
    doubling
    testid="convert-width"
    @update:model-value="wizard.setWidth"
  />
</template>
