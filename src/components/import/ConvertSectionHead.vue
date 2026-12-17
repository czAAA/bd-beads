<script setup lang="ts">
import { computed } from 'vue'
import { sectionLabel, sectionText, type StepSection } from '../../composables/import/convertStepInfo'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { useI18n } from '../../i18n/useI18n'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'

// A converter section's label with its Info tooltip button right after it (ConvertImage card, Step info; ticket 1388):
// the Tooltip is the section's Step info entry, one string in both places, at the wide measure. A section with no label
// (Color by color) puts its own line in the slot, and the (i) follows that.
const props = defineProps<{ section: StepSection }>()

const { t } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
const label = computed(() => sectionLabel(words.value, props.section))
const text = computed(() => sectionText(words.value, props.section, wizard.onCanvasGrid.value))
</script>

<template>
  <span class="convert-section-head">
    <slot><span class="convert-step__label">{{ label }}</span></slot>
    <span class="convert-section-head__info"><InfoTooltipButton wide :label="label" :body="text" :data-testid="`convert-section-info-${section}`" /></span>
  </span>
</template>

<style scoped>
.convert-section-head {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

/* The (i) stands centred on the label's line and adds nothing to its height: the section keeps its rhythm. */
.convert-section-head__info {
  display: inline-flex;
  align-items: center;
  height: 0;
}
</style>
