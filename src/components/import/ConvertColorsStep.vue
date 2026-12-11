<script setup lang="ts">
import { computed, ref } from 'vue'
import { useConvertColorsReadings } from '../../composables/import/useConvertColorsReadings'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { useConvertNeighbours } from '../../composables/import/useConvertNeighbours'
import { useI18n } from '../../i18n/useI18n'
import ConvertCleanUpButton from './ConvertCleanUpButton.vue'
import ConvertCleanUpSection from './ConvertCleanUpSection.vue'
import ConvertColorsNeighbours from './ConvertColorsNeighbours.vue'
import ConvertColorsSection from './ConvertColorsSection.vue'
import ConvertColorsSlider from './ConvertColorsSlider.vue'
import ConvertLightingRow from './ConvertLightingRow.vue'
import ConvertLightingSection from './ConvertLightingSection.vue'

// Step 5's panel (ticket 1353): Colors with one fewer and one more, where the colors come from, Clean up and Lighting,
// each opening in place. The settings the Colors step of ticket 1355 replaces.
const { t } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
const { matchedLine, fewerLine } = useConvertColorsReadings()
const neighbours = useConvertNeighbours({
  count: wizard.maxColors,
  most: wizard.colorsMax,
  shown: computed(() => true),
  found: wizard.foundColorCount,
  beadsAt: wizard.beadsAtColors,
  beadsShown: wizard.beadsShown,
})
const lightingOpen = ref(false)
</script>

<template>
  <section class="convert-step__section" :aria-label="words.colorsLabel">
    <ConvertColorsSlider />
    <ConvertColorsNeighbours :fewer="neighbours.fewer.value" :more="neighbours.more.value" :previews="neighbours.previews.value" />
    <p class="convert-colors-step__line" data-testid="convert-matched">{{ matchedLine }}</p>
    <p v-if="fewerLine" class="convert-colors-step__line" data-testid="convert-result-colors">{{ fewerLine }}</p>
  </section>
  <section class="convert-step__section" :aria-label="words.matchTo">
    <ConvertColorsSection />
  </section>
  <section class="convert-step__section" :aria-label="words.cleanUp.title">
    <ConvertCleanUpButton @toggle="wizard.cleanUpOpen.value = !wizard.cleanUpOpen.value" />
    <ConvertCleanUpSection v-if="wizard.cleanUpOpen.value" />
  </section>
  <section class="convert-step__section" :aria-label="words.lighting.title">
    <ConvertLightingRow v-model:open="lightingOpen" />
    <ConvertLightingSection v-if="lightingOpen" />
  </section>
</template>

<style scoped>
.convert-colors-step__line {
  margin: 0;
  font: var(--type-meta-small);
  color: var(--muted);
}
</style>
