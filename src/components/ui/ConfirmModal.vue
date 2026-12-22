<script setup lang="ts">
import { useId } from 'vue'
import AppButton from './AppButton.vue'
import AppModal from './AppModal.vue'
import type { Choice } from './choice'
import ChoiceButton from './ChoiceButton.vue'

// Cancel takes focus first.
withDefaults(
  defineProps<{
    title: string
    message: string
    cancelLabel: string
    /** Left out where there are `choices`. */
    confirmLabel?: string
    /** Off for a confirmation that only moves the person along. */
    confirmDanger?: boolean
    /** In place of `confirmLabel`: each says its own danger. */
    choices?: readonly Choice[]
    /** The first one that can be picked otherwise. */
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
