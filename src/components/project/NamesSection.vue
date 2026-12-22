<script setup lang="ts">
import { computed, ref } from 'vue'
import { controlAction } from '../../composables/shell/controlRegistry'
import { MAX_MAKER_NAME } from '../../domain/makerName'
import { MAX_PROJECT_NAME, normalizeProjectName } from '../../domain/projectName'
import { useI18n } from '../../i18n/useI18n'
import FieldCounter from '../ui/form/FieldCounter.vue'
import FormField from '../ui/form/FormField.vue'
import TextField from '../ui/form/TextField.vue'
import EditableLine from './EditableLine.vue'
import { fillBlanks } from '../../domain/fillBlanks'

// `inline` is the Name alone as a pencil line saved at once.
const props = defineProps<{
  namePlaceholder?: string
  inline?: boolean
}>()
const name = defineModel<string>('name', { required: true })
const makerName = defineModel<string>('makerName', { default: '' })

const { t } = useI18n()
const rename = controlAction('rename-project')
const renameLabel = computed(() => fillBlanks(t.value.panels.project.rename, { name: name.value }))

const nameField = ref<InstanceType<typeof TextField>>()

/** On a touch device it waits for a tap, so the keyboard stays down. */
function focusName() {
  if (!props.inline) nameField.value?.focus({ select: true })
}
defineExpose({ focusName })
</script>

<template>
  <div v-if="inline" class="names-section names-section--inline" data-testid="names-section">
    <EditableLine
      :label="t.panels.project.nameLabel"
      :value="name"
      :edit-label="renameLabel"
      :edit-tooltip="rename.body?.(t)"
      :placeholder="t.fields.projectName"
      :maxlength="MAX_PROJECT_NAME"
      :required-message="t.panels.project.nameRequired"
      :normalize="normalizeProjectName"
      testid="project-name"
      @save="name = $event"
    />
  </div>
  <div v-else class="names-section" data-testid="names-section">
    <FormField :label="t.form.nameLabel" label-for="name-input" :aside="t.form.optional">
      <TextField id="name-input" ref="nameField" v-model="name" data-testid="name-input" type="text" :maxlength="MAX_PROJECT_NAME" :placeholder="namePlaceholder" />
      <template #after><FieldCounter :length="name.length" :max="MAX_PROJECT_NAME" /></template>
    </FormField>

    <FormField :label="t.form.makerNameLabel" label-for="maker-name-input" :aside="t.form.optional">
      <TextField
        id="maker-name-input"
        v-model="makerName"
        data-testid="maker-name-input"
        type="text"
        autocomplete="name"
        :maxlength="MAX_MAKER_NAME"
        :placeholder="t.saveBox.yourName"
      />
      <template #after><FieldCounter :length="makerName.length" :max="MAX_MAKER_NAME" /></template>
    </FormField>
  </div>
</template>

<style scoped>
.names-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

.names-section--inline {
  gap: 0;
}
</style>
