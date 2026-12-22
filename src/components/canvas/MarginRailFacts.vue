<script setup lang="ts">
import { computed } from 'vue'
import type { FrameId } from '../../domain/grid'
import { beadOfLayer, frameById } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import IconButton from '../ui/IconButton.vue'
import MarginBeadsNeeded from './MarginBeadsNeeded.vue'
import MarginBeadCell from './MarginBeadCell.vue'
import MarginFrameIdentity from './MarginFrameIdentity.vue'
import MarginSizeFact from './MarginSizeFact.vue'
import type { FrameActions } from './frameActions'

// The expanded sheet's left rail (MarginSheet card, Calmer sheet 3; ticket 1260): Back to the Canvas, who the Frame is,
// its facts as editable chips (the size unfolding its fields in place), Beads needed and Letters. It only asks.
const props = defineProps<{
  project: Project
  frame: FrameId
  actions: Pick<FrameActions, 'toggleExpand' | 'rename' | 'setTechnique' | 'setSetting' | 'saveMakerName' | 'replaceBead' | 'setLetters' | 'step' | 'resize' | 'setSettings' | 'resetProgress' | 'settleSettings'>
}>()

const { t } = useI18n()
const canvas = useCanvasBackground(() => props.project)
/** Name and size on the margin: off, the rail keeps what weaving counts by, Beads needed and Letters. */
const named = computed(() => canvas.margin.titleBlock.value)
const held = computed(() => frameById(props.project, props.frame))
const bead = computed(() => beadOfLayer(props.project, props.frame).bead)
</script>

<template>
  <div class="margin-rail-facts" data-testid="margin-rail-facts">
    <div class="margin-rail-facts__group">
      <IconButton class="margin-rail-facts__back" variant="plain" icon="collapse-frame" :label="t.frame.backToCanvas" tooltip data-testid="margin-expand-frame" @click="actions.toggleExpand()" />
      <template v-if="named && held">
        <MarginFrameIdentity :project="project" :frame="frame" :actions="actions" :forms="['all']" :room="Infinity" :only="['name']" />
        <MarginFrameIdentity :project="project" :frame="frame" :actions="actions" :forms="['all']" :room="Infinity" :only="['maker']" />
      </template>
    </div>
    <div v-if="named && held" class="margin-rail-facts__group">
      <div class="margin-rail-facts__fact">
        <span class="margin-rail-facts__label">{{ t.form.techniqueLabel }}</span>
        <MarginFrameIdentity :project="project" :frame="frame" :actions="actions" :forms="['all']" :room="Infinity" :only="['technique']" />
      </div>
      <div class="margin-rail-facts__fact">
        <span class="margin-rail-facts__label">{{ t.frame.sizeHeading }}</span>
        <MarginSizeFact :project="project" :frame="frame" :actions="actions" />
      </div>
      <div v-if="bead" class="margin-rail-facts__fact">
        <span class="margin-rail-facts__label">{{ t.panels.project.bead }}</span>
        <MarginBeadCell :bead="bead" @pick="actions.replaceBead" />
      </div>
    </div>
    <MarginBeadsNeeded :project="project" :frame="frame" :actions="actions" />
  </div>
</template>

<style scoped>
.margin-rail-facts {
  --panel-item-height: var(--panel-row);
  display: flex;
  flex-direction: column;
  gap: var(--space-16);
  min-width: 0;
}

.margin-rail-facts__group {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
}

.margin-rail-facts__back {
  align-self: flex-start;
}

.margin-rail-facts__fact {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-2);
  min-width: 0;
}

.margin-rail-facts__label {
  font: var(--type-small);
  color: var(--muted);
}

.margin-rail-facts__fact > * {
  max-width: 100%;
}

@media (pointer: coarse) {
  .margin-rail-facts {
    --panel-item-height: var(--touch-target);
  }
}
</style>
