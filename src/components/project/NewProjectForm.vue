<script setup lang="ts">
import { computed, inject, onMounted, ref, watch } from 'vue'
import { findBead } from '../../domain/beads'
import { NEW_PROJECT_DEFAULTS, type CreateProjectInput } from '../../domain/createProject'
import { weaveSettings, type Technique, type TechniqueSettings } from '../../domain/weave'
import { controlAction } from '../../composables/shell/controlRegistry'
import { imageLimitsText } from '../../i18n/imageLimits'
import { useI18n } from '../../i18n/useI18n'
import LayerSettings from './LayerSettings.vue'
import NamesSection from './NamesSection.vue'
import AppButton from '../ui/AppButton.vue'
import { PANEL_CONTEXT } from '../shell/panelContext'
import BetaChip from '../ui/BetaChip.vue'

const { t, locale } = useI18n()

const props = defineProps<{
  defaultMakerName?: string
  /** What the Project is called if Name stays empty: "Project 1", or the next free number. */
  namePlaceholder: string
}>()

const emit = defineEmits<{
  submit: [payload: CreateProjectInput]
  // On any change and once on mount: what a picture dropped on the app later opens Convert image on.
  draft: [payload: CreateProjectInput]
  /** The wizard opens on a copy of the form's values. */
  'convert-image': [payload: CreateProjectInput]
}>()

const name = ref('')
const beadId = ref(NEW_PROJECT_DEFAULTS.beadId)
const technique = ref<Technique>(NEW_PROJECT_DEFAULTS.technique)
/** By id: each kept while another Technique is chosen; one never changed is its default. */
const settings = ref<TechniqueSettings>({})
const techniqueSettings = computed(() => weaveSettings({ technique: technique.value, techniqueSettings: settings.value }))
const makerName = ref(props.defaultMakerName ?? '')

const names = ref<InstanceType<typeof NamesSection>>()

/** On a touch device it waits for a tap, so the keyboard stays down. */
function focusName() {
  names.value?.focusName()
}
defineExpose({ focusName })
onMounted(focusName)

const selectedBead = computed(() => findBead(beadId.value))

const panel = inject(PANEL_CONTEXT, undefined)

function pickStarter() {
  panel?.openSub(t.value.starters.title, { opener: 'pick-starter' })
}

/** Sends no Background: both layers show the device's last pick. */
function currentInput(): CreateProjectInput {
  return {
    name: name.value.trim(),
    technique: technique.value,
    ...(Object.keys(techniqueSettings.value).length > 0 ? { techniqueSettings: techniqueSettings.value } : {}),
    beadId: beadId.value,
    makerName: makerName.value.trim(),
  }
}

watch([name, beadId, technique, settings, makerName], () => emit('draft', currentInput()), { immediate: true })

function onSubmit() {
  emit('submit', currentInput())
}

const convertAction = controlAction('convert-image')

const limitsHint = computed(() => imageLimitsText(locale.value, t.value.convertImage.limitsHint))
</script>

<template>
  <form id="new-project-form" class="new-project-form" novalidate @submit.prevent="onSubmit">
    <NamesSection ref="names" v-model:name="name" v-model:maker-name="makerName" :name-placeholder="namePlaceholder" />

    <LayerSettings
      layer="canvas"
      :technique="technique"
      :technique-settings="settings"
      :bead="selectedBead"
      testid="new-project"
      explained
      @set-technique="technique = $event"
      @set-setting="(id, value) => (settings = { ...settings, [id]: value })"
      @pick-bead="beadId = $event"
    />

    <AppButton class="new-project-form__submit" type="submit" variant="primary" icon="plus" data-testid="create-project">
      {{ t.form.submit }}
    </AppButton>

    <p class="new-project-form__or" aria-hidden="true">{{ t.form.or }}</p>
    <div class="new-project-form__convert" data-testid="convert-image-field">
      <AppButton
        class="new-project-form__convert-button"
        variant="secondary"
        icon="image"
        :action="convertAction"
        data-testid="convert-image"
        @click="emit('convert-image', currentInput())"
      >
        {{ t.convertImage.fileLabel }}<BetaChip feature="convertImage" :name="t.convertImage.fileLabel" />
      </AppButton>
      <p class="new-project-form__hint" data-testid="convert-image-limits">{{ limitsHint }}</p>
    </div>

    <p class="new-project-form__or" aria-hidden="true">{{ t.form.or }}</p>
    <div class="new-project-form__starters">
      <AppButton variant="secondary" icon="frame" data-testid="pick-starter" @click="pickStarter">
        {{ t.form.pickStarter }}
      </AppButton>
    </div>
  </form>
</template>

<style scoped>
/* Its Tooltip wraps it (AppButton), so the class lands inside the wrapper, out of this file's scope. */
.new-project-form__convert :deep(.new-project-form__convert-button) {
  width: 100%;
  height: var(--field-height);
}

.new-project-form__starters {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}

.new-project-form__starters > :first-child {
  width: 100%;
  height: var(--field-height);
}

.new-project-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

.new-project-form__submit {
  width: 100%;
  height: var(--field-height);
}

.new-project-form__or {
  display: flex;
  align-items: center;
  gap: var(--space-10);
  margin: 0;
  font: var(--type-meta-small);
  color: var(--muted);
}

.new-project-form__or::before,
.new-project-form__or::after {
  flex: 1;
  height: 1px;
  content: '';
  background: var(--panel-rule);
}

.new-project-form__convert {
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
}

.new-project-form__hint {
  margin: 0;
  font: var(--type-meta);
  font-family: var(--font-sans);
  color: var(--muted);
}

</style>
