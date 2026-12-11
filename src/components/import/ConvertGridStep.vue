<script setup lang="ts">
import { computed } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { offeredBeads } from '../../domain/beads'
import { LARGE_SCHEMA_BEADS } from '../../domain/convertSize'
import { fillBlanks } from '../../domain/fillBlanks'
import { useI18n } from '../../i18n/useI18n'
import BeadSection from '../project/BeadSection.vue'
import TechniqueSection from '../project/TechniqueSection.vue'
import AppNote from '../ui/AppNote.vue'
import FormField from '../ui/form/FormField.vue'
import ConvertSizeSection from './ConvertSizeSection.vue'
import ConvertWidthSlider from './ConvertWidthSlider.vue'

// Step 3's panel (ticket 1353): the Bead and Technique, then Width and the rest of the size. The settings the Grid step
// of ticket 1354 replaces.
const { t } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
</script>

<template>
  <section class="convert-step__section" :aria-label="words.beadAndTechnique">
    <span class="convert-step__label">{{ words.beadAndTechnique }}</span>
    <FormField :label="t.form.beadLabel">
      <BeadSection :bead="wizard.bead.value" :candidates="offeredBeads()" @pick="wizard.beadId.value = $event" />
    </FormField>
    <TechniqueSection v-model:technique="wizard.technique.value" :settings="wizard.settings.value" testid="convert" @set-setting="wizard.setSetting" />
  </section>
  <section class="convert-step__section" :aria-label="words.sizeTitle">
    <ConvertWidthSlider />
    <AppNote v-if="wizard.largeSchema.value" data-testid="convert-large-schema">{{ fillBlanks(words.largeSchema, { beads: LARGE_SCHEMA_BEADS }) }}</AppNote>
    <ConvertSizeSection />
  </section>
</template>
