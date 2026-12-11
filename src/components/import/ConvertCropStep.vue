<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import ConvertPictureSection from './ConvertPictureSection.vue'

// Step 2's panel (ConvertImage card D1, ticket 1353): Turn 90° and Flip left to right, then the picture with Replace.
// The crop itself is the handles on the picture.
const emit = defineEmits<{ paste: [] }>()
const { t } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)

/** The drop zone's button that had focus is gone once the picture lands: focus goes to the panel's first control
 * (ticket 0939), unless it is already somewhere else. */
const turnEl = ref<HTMLElement>()
onMounted(() => {
  if (document.activeElement === null || document.activeElement === document.body) turnEl.value?.querySelector('button')?.focus({ preventScroll: true })
})
</script>

<template>
  <section class="convert-step__section" :aria-label="words.steps.turnAndFlip">
    <span class="convert-step__label">{{ words.steps.turnAndFlip }}</span>
    <div ref="turnEl" class="convert-crop-step__turn">
      <AppButton icon="rotate" class="convert-crop-step__button" data-testid="convert-turn" @click="wizard.turn">{{ words.turn }}</AppButton>
      <AppButton icon="flip" class="convert-crop-step__button" data-testid="convert-flip" @click="wizard.flip">{{ words.flipLeftRight }}</AppButton>
    </div>
  </section>
  <section class="convert-step__section" :aria-label="words.pictureLabel">
    <ConvertPictureSection @paste="emit('paste')" />
  </section>
</template>

<style scoped>
.convert-crop-step__turn {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-8);
}

.convert-crop-step__turn :deep(.app-button) {
  min-height: var(--field-height);
}
</style>
