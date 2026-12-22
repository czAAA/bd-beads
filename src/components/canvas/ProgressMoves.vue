<script setup lang="ts">
import AppButton from '../ui/AppButton.vue'
import type { ControlActionLike } from '../ui/controlAction'
import type { IconName } from '../ui/icons'

// One component, so the back and forward pair is the same size on every page.
type Move = {
  label: string
  icon?: IconName
  /** None where the button ends the page in an act (Create Project). */
  trailingIcon?: IconName
  /** Primary unless the page's one primary button is another (the Homepage). */
  variant?: 'primary' | 'secondary'
  disabled?: boolean
  /** An `action` gives its own. */
  disabledBody?: string
  action?: ControlActionLike
  testid: string
}

defineProps<{ back: Move; forward: Move }>()
const emit = defineEmits<{ back: []; forward: [] }>()
</script>

<template>
  <span class="progress-moves">
    <AppButton
      variant="text"
      size="sm"
      :action="back.action"
      :icon="back.icon"
      :label="back.label"
      :disabled="back.disabled"
      :disabled-body="back.disabledBody"
      :data-testid="back.testid"
      @click="emit('back')"
    >
      {{ back.label }}
    </AppButton>
    <AppButton
      class="progress-moves__forward"
      :variant="forward.variant ?? 'primary'"
      size="sm"
      :action="forward.action"
      :trailing-icon="forward.trailingIcon"
      :label="forward.label"
      :disabled="forward.disabled"
      :disabled-body="forward.disabledBody"
      :data-testid="forward.testid"
      @click="emit('forward')"
    >
      {{ forward.label }}
    </AppButton>
  </span>
</template>

<style scoped>
.progress-moves {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-8);
}

/* The pair can't share a row with the rest in every language at 360px, so it takes a second row, half the bar each;
   a label too long for half takes a row of its own. A button is wrapped (for its Tooltip) only while it has one, so
   a lone button is a flex item too. */
@media (max-width: 30rem) {
  .progress-moves {
    flex: 1 1 100%;
    flex-wrap: wrap;
    min-width: 0;
    gap: var(--space-4);
  }

  .progress-moves > .app-button,
  .progress-moves :deep(.app-button-wrap) {
    flex: 1 1 0;
    min-width: max-content;
  }

  .progress-moves :deep(.app-button) {
    width: 100%;
    padding-inline: var(--space-6);
    gap: var(--space-2);
    justify-content: center;
    font: var(--type-small);
  }
}
</style>
