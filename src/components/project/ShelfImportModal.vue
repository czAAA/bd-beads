<script setup lang="ts">
import { useId } from 'vue'
import { fillBlanks } from '../../domain/fillBlanks'
import type { ShelfImport } from '../../domain/shelf'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import AppModal from '../ui/AppModal.vue'

// "This file has a Shelf too" (spec 1284; ConfirmDialogs and Shelf cards): asked when an opened file brings a Shelf and
// this one holds Motifs. Keep mine takes focus first and is what Escape answers.
defineProps<{
  /** How many Motifs the file's Shelf has, and this one. */
  file: number
  mine: number
}>()
const emit = defineEmits<{ answer: [mode: ShelfImport] }>()

const { t } = useI18n()
const messageId = useId()
</script>

<template>
  <AppModal :title="t.projects.shelfImportTitle" role="alertdialog" backdrop="swallow" :describedby="messageId" data-testid="shelf-import-modal" @cancel="emit('answer', 'mine')">
    <p :id="messageId" class="shelf-import__message">{{ fillBlanks(t.projects.shelfImportMessage, { file, mine }) }}</p>
    <template #actions>
      <AppButton variant="in-box" data-testid="shelf-import-mine" data-autofocus @click="emit('answer', 'mine')">{{ t.projects.shelfKeepMine }}</AppButton>
      <AppButton variant="in-box" data-testid="shelf-import-imported" @click="emit('answer', 'imported')">{{ t.projects.shelfTakeImported }}</AppButton>
      <AppButton variant="primary" data-testid="shelf-import-merge" @click="emit('answer', 'merge')">{{ t.projects.shelfMerge }}</AppButton>
    </template>
  </AppModal>
</template>

<style scoped>
.shelf-import__message {
  font: var(--type-body);
  color: var(--body);
}
</style>
