<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from '../../i18n/useI18n'
import AppButton from './AppButton.vue'
import AppCheckbox from './AppCheckbox.vue'
import AppModal from './AppModal.vue'

/** The Info dialog (Modal card, ticket 1388): help too long for a Tooltip, as the panel-wide Modal. An optional demo
 * (the slot), the overview, then one entry per section under its label. Opened by itself it offers `dontShowAgain`, a
 * Checkbox read whichever way it closes (Close, Escape, the scrim); opened from its Info dialog button, Close alone. */
const props = defineProps<{
  title: string
  overview: string
  entries: readonly { label: string; text: string }[]
  /** The Checkbox's words, when the dialog opened by itself. */
  dontShowAgain?: string
}>()
const emit = defineEmits<{ close: [dontShowAgain: boolean] }>()

const { t } = useI18n()
const ticked = ref(false)
const close = () => emit('close', !!props.dontShowAgain && ticked.value)
</script>

<template>
  <AppModal :title="title" size="panel" data-testid="info-dialog" @cancel="close">
    <div class="info-dialog">
      <slot name="demo" />
      <p data-testid="info-dialog-overview">{{ overview }}</p>
      <div v-for="entry in entries" :key="entry.label" class="info-dialog__entry" data-testid="info-dialog-entry">
        <span class="info-dialog__label">{{ entry.label }}</span>
        <p>{{ entry.text }}</p>
      </div>
    </div>
    <template #actions>
      <div class="info-dialog__actions" :class="{ 'info-dialog__actions--alone': !dontShowAgain }">
        <AppCheckbox v-if="dontShowAgain" v-model="ticked" :label="dontShowAgain" data-testid="info-dialog-dont-show" />
        <AppButton data-autofocus data-testid="info-dialog-close" @click="close">{{ t.shell.close }}</AppButton>
      </div>
    </template>
  </AppModal>
</template>

<style scoped>
.info-dialog {
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
}

.info-dialog__entry {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}

.info-dialog__label {
  font: var(--type-label);
  color: var(--muted);
}

/* The Checkbox left and Close right on one row; Close alone at the right. */
.info-dialog__actions {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-8);
}

.info-dialog__actions--alone {
  justify-content: flex-end;
}
</style>
