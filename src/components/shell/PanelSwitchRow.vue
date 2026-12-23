<script setup lang="ts">
import AppIcon from '../ui/AppIcon.vue'
import AppSwitch from '../ui/AppSwitch.vue'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'
import type { IconName } from '../ui/icons'

defineProps<{
  icon?: IconName
  label: string
  /** A row with none has no Info button. */
  infoLabel?: string
  body?: string
  /** Its Info button's is the same with `-info`. */
  testid: string
  /** Shown but can't be flipped (the count of app opens under Global Privacy Control). */
  disabled?: boolean
}>()
const on = defineModel<boolean>({ required: true })
</script>

<template>
  <div class="panel-switch-row">
    <AppIcon v-if="icon" :name="icon" :size="16" class="panel-switch-row__icon" />
    <span class="panel-switch-row__label">
      {{ label }}
      <InfoTooltipButton v-if="infoLabel && body" :label="infoLabel" :body="body" :data-testid="`${testid}-info`" />
    </span>
    <AppSwitch v-model="on" :label="label" :disabled="disabled" :data-testid="testid" />
  </div>
</template>

<style scoped>
.panel-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-8);
  min-height: var(--panel-item-height);
  padding: 0 var(--space-10);
}

.panel-switch-row__icon {
  flex: none;
}

.panel-switch-row__label {
  display: inline-flex;
  flex: 1 1 auto;
  align-items: center;
  gap: var(--space-4);
  font: var(--type-control);
}
</style>
