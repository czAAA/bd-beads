<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { controlAction } from '../../composables/shell/controlRegistry'
import { BACKGROUND_TOLERANCE } from '../../domain/convertBackground'
import { fillBlanks } from '../../domain/fillBlanks'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import IconButton from '../ui/IconButton.vue'
import ValueSlider from '../ui/form/ValueSlider.vue'
import ConvertSectionHead from './ConvertSectionHead.vue'

// Step 4's panel (ConvertImage card, Steps 4 to 6; tickets 0780, 0787, 1355): How much to take, the converter's only
// slider, with the share found under it, then the Background tool's line with Undo, Redo and Start over.
// Two sections, so it takes none of the wizard's listeners (a step with a picture to paste into declares them).
defineOptions({ inheritAttrs: false })
const { t } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
const undo = controlAction('convert-undo')
const redo = controlAction('convert-redo')

/** A hold of the slider, by pointer or by key: until it ends, the beads it adds are tinted. */
const LET_GO = ['pointerup', 'pointercancel', 'keyup', 'blur'] as const
function letGo() {
  for (const type of LET_GO) window.removeEventListener(type, letGo)
  wizard.endToleranceDrag()
}
function takeHold(event: Event) {
  if (!(event.target instanceof HTMLInputElement)) return
  wizard.startToleranceDrag()
  for (const type of LET_GO) window.addEventListener(type, letGo)
}
onBeforeUnmount(letGo)
</script>

<template>
  <section class="convert-step__section" :aria-label="words.background" data-testid="convert-background">
    <ConvertSectionHead section="background" />
    <div @pointerdown.capture="takeHold" @keydown.capture="takeHold">
      <ValueSlider
        :label="words.tolerance"
        :model-value="wizard.tolerance.value"
        :min="BACKGROUND_TOLERANCE.min"
        :max="BACKGROUND_TOLERANCE.max"
        :value="String(wizard.tolerance.value)"
        :valuetext="String(wizard.tolerance.value)"
        :min-label="words.toleranceMin"
        :max-label="words.toleranceMax"
        :info="{ label: words.toleranceInfoLabel, body: words.toleranceInfo }"
        testid="convert-tolerance"
        @update:model-value="wizard.setTolerance"
      />
    </div>
    <p class="convert-background__found" role="status" data-testid="convert-background-found">
      {{ fillBlanks(words.foundLine, { n: wizard.backgroundFound.value?.percent ?? 0 }) }}
    </p>
  </section>

  <section class="convert-step__section" :aria-label="words.backgroundToolSection">
    <ConvertSectionHead section="backgroundTool" />
    <p class="convert-background__tool" data-testid="convert-background-tool-line">{{ words.bandBackground }}</p>
    <div class="convert-background__actions">
      <IconButton variant="plain" :icon-size="16" :action="undo" :disabled="!wizard.canUndo.value" :disabled-body="t.tooltips.nothingToUndo" data-testid="convert-undo" @click="wizard.undo" />
      <IconButton variant="plain" :icon-size="16" :action="redo" :disabled="!wizard.canRedo.value" :disabled-body="t.tooltips.nothingToRedo" data-testid="convert-redo" @click="wizard.redo" />
      <AppButton v-if="wizard.hasMarks.value" variant="text" data-testid="convert-reset-marks" @click="wizard.resetMarks">{{ words.startOver }}</AppButton>
    </div>
  </section>
</template>

<style scoped>
.convert-background__found,
.convert-background__tool {
  margin: 0;
  font: var(--type-meta);
  color: var(--muted);
}

.convert-background__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4);
}
</style>
