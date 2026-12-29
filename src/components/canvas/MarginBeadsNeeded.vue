<script setup lang="ts">
import { computed } from 'vue'
import type { FrameId } from '../../domain/grid'
import { lettersOn, soloFrame } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import BeadQuantities from '../palette/BeadQuantities.vue'
import AppSwitch from '../ui/AppSwitch.vue'
import RowMarksSwitch from './RowMarksSwitch.vue'
import type { FrameActions } from './frameActions'

const props = defineProps<{
  project: Project
  frame: FrameId
  actions: Pick<FrameActions, 'setLetters' | 'setColorCounts' | 'setBeadOrder'>
  foldable?: boolean
}>()

const { t } = useI18n()
const solo = computed(() => soloFrame(props.project, props.frame))
</script>

<template>
  <div class="margin-beads" data-testid="margin-beads">
    <BeadQuantities :project="solo" sheet :foldable="foldable">
      <template #end>
        <span class="margin-beads__switches">
          <span class="margin-beads__switch">
            <span aria-hidden="true">{{ t.frame.lettersLabel }}</span>
            <AppSwitch :model-value="lettersOn(project, frame)" :label="t.frame.lettersLabel" data-testid="margin-letters" @update:model-value="actions.setLetters" />
          </span>
          <span class="margin-beads__switch">
            <span aria-hidden="true">{{ t.rowProgress.colorCounts }}</span>
            <RowMarksSwitch id="color-counts" :project="project" :frame="frame" :actions="actions" />
          </span>
          <span class="margin-beads__switch">
            <span aria-hidden="true">{{ t.rowProgress.beadOrder }}</span>
            <RowMarksSwitch id="bead-order" :project="project" :frame="frame" :actions="actions" />
          </span>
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

.margin-beads__switches {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  column-gap: var(--space-16);
}

.margin-beads__switch {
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
