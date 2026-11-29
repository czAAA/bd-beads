<script setup lang="ts">
import { useId } from 'vue'
import AppButton from './AppButton.vue'
import AppModal from './AppModal.vue'
import type { Choice } from './choice'
import ChoiceButton from './ChoiceButton.vue'

// A confirmation (ticket 76; ConfirmDialogs card): the Modal asking one question. Cancel is left and takes focus first;
// beside it one confirm (danger-filled if destructive, else primary), or the split button holding several `choices`
// (ticket 1283). The parent owns mounting and what each answer means.
withDefaults(
  defineProps<{
    title: string
    message: string
    cancelLabel: string
    /** The one answer's label; left out where there are `choices`. */
    confirmLabel?: string
    /** Styles the one answer as a destructive action; off for a confirmation that only moves the person along (ticket
     * 154). */
    confirmDanger?: boolean
    /** Two or more answers, in place of `confirmLabel`: each says its own danger. */
    choices?: readonly Choice[]
    /** The answer the split button holds at first; the first one that can be picked otherwise. */
    defaultChoice?: string
  }>(),
  { confirmLabel: undefined, confirmDanger: true, choices: undefined, defaultChoice: undefined },
)

const emit = defineEmits<{
  confirm: []
  cancel: []
  choose: [id: string]
}>()

const messageId = useId()
</script>

<template>
  <AppModal
    :title="title"
    role="alertdialog"
    backdrop="swallow"
    :describedby="messageId"
    data-testid="confirm-modal-dialog"
    @cancel="emit('cancel')"
  >
    <!-- Anything the question needs beyond a message: a form's inputs, an error line under an import's. -->
    <slot />
    <p
      :id="messageId"
      class="confirm-modal__message"
      data-testid="confirm-modal-message"
    >
      {{ message }}
    </p>
    <template #actions>
      <AppButton variant="in-box" data-testid="confirm-modal-cancel" data-autofocus @click="emit('cancel')">
        {{ cancelLabel }}
      </AppButton>
      <ChoiceButton v-if="choices" :choices="choices" :default-choice="defaultChoice" @choose="emit('choose', $event)" />
      <AppButton v-else :variant="confirmDanger ? 'danger' : 'primary'" data-testid="confirm-modal-confirm" @click="emit('confirm')">
        {{ confirmLabel }}
      </AppButton>
    </template>
  </AppModal>
</template>

<style scoped>
.confirm-modal__message {
  font: var(--type-body);
  color: var(--body);
}
</style>
