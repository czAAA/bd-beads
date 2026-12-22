<script setup lang="ts">
import { computed, useId } from 'vue'
import { beadChoices, type Bead } from '../../domain/beads'
import type { Layer } from '../../domain/grid'
import type { Background } from '../../domain/project'
import type { Technique, TechniqueSettings } from '../../domain/weave'
import { useI18n } from '../../i18n/useI18n'
import BackgroundSection from './BackgroundSection.vue'
import BeadSection from './BeadSection.vue'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'
import TechniqueSection from './TechniqueSection.vue'

const props = defineProps<{
  layer: Layer
  technique: Technique
  /** By id; a setting with none shows its default. */
  techniqueSettings: TechniqueSettings
  /** A Custom frame's shape's; every one when none are given. */
  techniques?: readonly Technique[]
  /** For a Starter's shape that no Drop changes. */
  withoutTechniqueSettings?: boolean
  /** Nothing for one that is no longer offered. */
  bead: Bead | undefined
  /** The layer's own, or the device's last pick where it has none. None for the New Project form: a Project starts
   * on the device's last pick. */
  background?: Background
  /** A Row progress pass is done: what moves positions (its Technique's settings) waits. */
  locked?: boolean
  /** Technique and Bead each with an Info button: New Project's, for a stranger who has not met the words. */
  explained?: boolean
  testid: string
}>()
const emit = defineEmits<{
  'set-technique': [technique: Technique]
  'set-setting': [id: string, value: number]
  'pick-bead': [beadId: string]
  'set-background': [background: Background]
}>()

const { t } = useI18n()
const beadLabelId = useId()
const backgroundLabelId = useId()

const choices = computed(() => beadChoices(props.bead))
</script>

<template>
  <div class="layer-settings" :data-testid="`${testid}-layer-settings`">
    <TechniqueSection
      :technique="technique"
      :settings="techniqueSettings"
      :techniques="techniques"
      :without-settings="withoutTechniqueSettings"
      :explained="explained"
      :disabled="locked"
      :testid="testid"
      @update:technique="emit('set-technique', $event)"
      @set-setting="(id, value) => emit('set-setting', id, value)"
    />

    <div class="layer-settings__group" role="group" :aria-labelledby="beadLabelId">
      <span class="layer-settings__label layer-settings__heading">
        <span :id="beadLabelId">{{ t.panels.project.bead }}</span>
        <InfoTooltipButton v-if="explained" :label="t.form.beadInfoLabel" :body="t.form.beadPicker.hint" :data-testid="`${testid}-bead-info`" />
      </span>
      <BeadSection :bead="bead" :candidates="choices.candidates" :outdated="choices.outdated" @pick="emit('pick-bead', $event)" />
    </div>

    <div v-if="background !== undefined" class="layer-settings__group" role="group" :aria-labelledby="backgroundLabelId">
      <span :id="backgroundLabelId" class="layer-settings__label layer-settings__heading">{{ t.layerSettings.background }}</span>
      <BackgroundSection :background="background" :layer="layer" @pick="emit('set-background', $event)" />
    </div>
  </div>
</template>

<style scoped>
.layer-settings {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}

.layer-settings :deep(.setting-stepper) {
  padding: 0 var(--space-10);
}

.layer-settings__label {
  font: var(--type-control);
  color: var(--ink);
}

/* As Technique's and Drop's names, so it never reads as the section header. */
.layer-settings__heading {
  display: inline-flex;
  align-items: center;
  gap: var(--space-4);
  padding: 0 var(--space-10);
}

.layer-settings__group {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
</style>
