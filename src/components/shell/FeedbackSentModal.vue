<script setup lang="ts">
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import AppModal from '../ui/AppModal.vue'

// The Feedback sheet's answer once a Report went: the sheet closes and this says so, until the person dismisses it.
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
</script>

<template>
  <AppModal :title="t.feedback.sent" role="alertdialog" data-testid="feedback-sent-modal" @cancel="emit('close')">
    <template #actions>
      <AppButton variant="primary" data-testid="feedback-sent-done" data-autofocus @click="emit('close')">
        {{ t.feedback.sentDone }}
      </AppButton>
    </template>
  </AppModal>
</template>
