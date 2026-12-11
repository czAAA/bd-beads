<script setup lang="ts">
import { computed } from 'vue'
import { useConvertColorsReadings } from '../../composables/import/useConvertColorsReadings'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { MIN_IMAGE_COLORS } from '../../domain/imageConversion'
import { useI18n } from '../../i18n/useI18n'
import ValueSlider from '../ui/form/ValueSlider.vue'

// The Colors slider of the Colors step (ConvertImage card DS-1, DS-2; tickets 0904, 0928, 1353): 1 to "40+", the reach
// of what changes the beads.
const { t } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
const { colorsInfo, colorsEnd, colorsMarks, colorsValue, colorsValueText, colorsReach, colorsMaxLabel } = useConvertColorsReadings()
</script>

<template>
  <ValueSlider
    :label="words.colorsLabel"
    :model-value="wizard.maxColors.value"
    :min="MIN_IMAGE_COLORS"
    :max="colorsEnd"
    :value="colorsValue"
    :valuetext="colorsValueText"
    :min-label="String(MIN_IMAGE_COLORS)"
    :max-label="colorsMaxLabel"
    :marks="colorsMarks"
    :reach="colorsReach"
    :info="colorsInfo"
    doubling
    :page-step="5"
    testid="convert-colors-slider"
    @update:model-value="wizard.setMaxColors"
  />
</template>
