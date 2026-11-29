<script setup lang="ts">
import { computed } from 'vue'
import { fillBlanks } from '../../domain/fillBlanks'
import { useI18n } from '../../i18n/useI18n'
import type { Choice } from '../ui/choice'
import ConfirmModal from '../ui/ConfirmModal.vue'

// Delete “{name}”? (ConfirmDialogs and ProjectPanel cards, ticket 0842): the one question every delete of a Project
// asks, wherever it starts. Its other answer saves the Project file first, then deletes (ticket 1283).
defineProps<{ name: string }>()
const emit = defineEmits<{ confirm: []; cancel: []; saveAndDelete: [] }>()
const { t } = useI18n()

const choices = computed<Choice[]>(() => [
  { id: 'delete', label: t.value.panels.project.deleteConfirm, danger: true },
  { id: 'save-and-delete', label: t.value.panels.project.deleteAndSave, danger: true },
])
</script>

<template>
  <ConfirmModal
    data-testid="delete-project-modal"
    :title="fillBlanks(t.panels.project.deleteTitle, { name })"
    :message="fillBlanks(t.panels.project.deleteMessage, { name })"
    :cancel-label="t.panels.project.cancel"
    :choices="choices"
    @choose="$event === 'save-and-delete' ? emit('saveAndDelete') : emit('confirm')"
    @cancel="emit('cancel')"
  />
</template>
