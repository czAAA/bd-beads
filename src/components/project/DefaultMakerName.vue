<script setup lang="ts">
import { MAX_MAKER_NAME, normalizeMakerName } from '../../domain/makerName'
import { useI18n } from '../../i18n/useI18n'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'
import EditableLine from './EditableLine.vue'

// This device's maker's name (ProjectsLibrary card, ticket 1383): a line in the library page's rail, its read-once note
// behind (i).
defineProps<{ value: string }>()
const emit = defineEmits<{ save: [value: string] }>()
const { t } = useI18n()
</script>

<template>
  <div class="default-maker" data-testid="default-maker">
    <div class="default-maker__head">
      <span class="default-maker__label">{{ t.form.makerNameLabel }}</span>
      <InfoTooltipButton :label="t.form.makerNameLabel" :body="t.projects.makerNameInfo" data-testid="default-maker-info" />
    </div>
    <EditableLine
      unlabelled
      small
      :label="t.form.makerNameLabel"
      :value="value"
      :edit-label="t.projects.makerNameEdit"
      :empty-text="t.saveBox.yourName"
      :placeholder="t.saveBox.yourName"
      :maxlength="MAX_MAKER_NAME"
      :normalize="normalizeMakerName"
      testid="default-maker-name"
      @save="emit('save', $event)"
    />
  </div>
</template>

<style scoped>
.default-maker__head {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.default-maker__label {
  font: var(--type-label);
  color: var(--muted);
}
</style>
