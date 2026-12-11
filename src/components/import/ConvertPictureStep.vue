<script setup lang="ts">
import { computed } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { useI18n } from '../../i18n/useI18n'
import ConvertPictureSection from './ConvertPictureSection.vue'

// Step 1's panel (ticket 1353): nothing to set until a picture is in, which the preview's drop zone takes; with one, its
// name and Replace.
const emit = defineEmits<{ paste: [] }>()
const { t } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
</script>

<template>
  <section class="convert-step__section" :aria-label="words.pictureLabel">
    <ConvertPictureSection v-if="wizard.hasPicture.value" @paste="emit('paste')" />
    <p v-else class="convert-picture-step__none" data-testid="convert-no-picture">{{ words.steps.nothingToSet }}</p>
  </section>
</template>

<style scoped>
.convert-picture-step__none {
  margin: 0;
  font: var(--type-meta);
  color: var(--muted);
}
</style>
