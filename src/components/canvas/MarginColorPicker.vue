<script setup lang="ts">
import { useMarginSwatches } from '../../composables/canvas/useMarginSwatches'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import BackgroundColorPicker from '../palette/BackgroundColorPicker.vue'

const props = defineProps<{
  /** Auto follows this Project's Canvas's Background. */
  project: Project
}>()
const { t } = useI18n()
const picker = useMarginSwatches(() => props.project)
</script>

<template>
  <BackgroundColorPicker
    v-if="picker.offered.value"
    :swatches="picker.swatches.value"
    :label="t.frame.margin.colorLabel"
    :selected-id="picker.selectedId.value"
    :custom-color="picker.customColor.value"
    data-testid="margin-color-picker"
    @select="picker.choose"
    @select-custom="picker.chooseCustom"
  />
</template>
