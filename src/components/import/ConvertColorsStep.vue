<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { useI18n } from '../../i18n/useI18n'
import BeadsFinishColors from './BeadsFinishColors.vue'
import ConvertSectionHead from './ConvertSectionHead.vue'

// Step 5's panel (ConvertImage card D3, ticket 1356): Beads from, Finish and the number of Colors.
const { t } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
const found = computed(() => (wizard.reducing.value ? undefined : { all: wizard.foundColorCount.value, used: wizard.usedColorCount.value }))
onMounted(() => wizard.readCatalogs())
</script>

<template>
  <section class="convert-step__section" :aria-label="words.beadsAndColors" data-testid="convert-colors">
    <ConvertSectionHead section="beadsAndColors" />
    <BeadsFinishColors
      :source="wizard.source.value"
      :catalogs="wizard.catalogs.value"
      :bead-size="wizard.bead.value.size"
      :finish-options="wizard.finishOptions.value"
      :codes-left="wizard.codesLeft.value"
      :finishes-short="wizard.finishesShort.value"
      :colors="wizard.maxColors.value"
      :colors-max="wizard.colorsMax.value"
      :colors-capped="wizard.colorsCapped.value"
      :found="found"
      :catalog-failed="wizard.catalogState.value === 'failed'"
      @source="wizard.setSource"
      @toggle-finish="wizard.toggleFinish"
      @all-finishes="wizard.clearFinishes()"
      @colors="wizard.setMaxColors"
    />
  </section>
</template>
