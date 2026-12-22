<script setup lang="ts">
import { computed } from 'vue'
import type { FrameSheet } from '../../domain/canvas'
import { settingValuesOf } from '../../domain/frameShape'
import { useI18n } from '../../i18n/useI18n'
import MarkedDoneLine from '../project/MarkedDoneLine.vue'
import AppStepper from '../ui/form/AppStepper.vue'
import type { FrameActions } from './frameActions'

// A Custom frame's own settings, in its settings popover where Width and Height would be (tickets 0592, 0593, 0597, 0670,
// 1222; MarginSheet card): a stepper for each size setting (a Fringe earring's style is chosen on the Earrings page, ticket 1336). Growing adds empty rounds,
// rows or beads outside, shrinking folds what it leaves out (ticket 0640). It only asks.
const props = defineProps<{
  frame: Pick<FrameSheet, 'shape' | 'settings'>
  actions: Pick<FrameActions, 'setSettings' | 'resetProgress'>
  /** A Row progress pass is done: they wait. */
  locked?: boolean
}>()

const { t } = useI18n()

/** The settings, each its value, its range now and its words. */
const shapeSettings = computed(() => settingValuesOf(props.frame).map((setting) => ({ ...setting, words: t.value.frame.sizeSettings[setting.name] })))
</script>

<template>
  <div class="frame-shape">
    <div v-for="setting in shapeSettings" :key="setting.name" class="frame-shape__row" :data-testid="`frame-setting-${setting.name}`">
      <span class="frame-shape__label">{{ setting.words.label }}</span>
      <AppStepper
        :model-value="setting.value"
        :min="setting.min"
        :max="setting.max"
        :decrease-label="setting.words.less"
        :increase-label="setting.words.more"
        :value-label="setting.words.label"
        :disabled="locked"
        tooltip
        :disabled-body="t.tooltips.frameSizeLocked"
        :decrease-testid="`frame-setting-${setting.name}-less`"
        :increase-testid="`frame-setting-${setting.name}-more`"
        :value-testid="`frame-setting-${setting.name}-value`"
        @update:model-value="actions.setSettings({ [setting.name]: $event })"
      />
    </div>
    <MarkedDoneLine v-if="locked" testid="frame-size-locked" @reset-progress="actions.resetProgress()" />
  </div>
</template>

<style scoped>
.frame-shape {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
}

.frame-shape__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-8);
  min-height: var(--panel-item-height);
}

.frame-shape__label {
  font: var(--type-control);
  color: var(--ink);
}
</style>
