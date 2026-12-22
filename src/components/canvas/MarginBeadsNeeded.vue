<script setup lang="ts">
import { computed } from 'vue'
import type { FrameId } from '../../domain/grid'
import { lettersOn, soloFrame } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import BeadQuantities from '../palette/BeadQuantities.vue'
import AppSwitch from '../ui/AppSwitch.vue'
import type { FrameActions } from './frameActions'

const props = defineProps<{
  project: Project
  frame: FrameId
  actions: Pick<FrameActions, 'setLetters'>
  /** A tablet's bottom band under a wide Frame has four colors a row, a phone's Frame tools sheet two; else a rail's
   * one column. */
  place?: 'rail' | 'band' | 'phone'
}>()

const { t } = useI18n()
const solo = computed(() => soloFrame(props.project, props.frame))
</script>

<template>
  <div class="margin-beads" data-testid="margin-beads">
    <BeadQuantities :project="solo" :place="place ?? 'rail'">
      <template #end>
        <span class="margin-beads__letters">
          <span aria-hidden="true">{{ t.frame.lettersLabel }}</span>
          <AppSwitch :model-value="lettersOn(project, frame)" :label="t.frame.lettersLabel" data-testid="margin-letters" @update:model-value="actions.setLetters" />
        </span>
      </template>
    </BeadQuantities>
  </div>
</template>

<style scoped>
.margin-beads {
  --panel-item-height: var(--panel-row);
  min-width: 0;
}

.margin-beads__letters {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  min-height: var(--panel-item-height);
  font: var(--type-control);
  color: var(--ink);
}

@media (pointer: coarse) {
  .margin-beads {
    --panel-item-height: var(--touch-target);
  }
}
</style>
