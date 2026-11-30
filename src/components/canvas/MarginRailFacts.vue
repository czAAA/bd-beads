<script setup lang="ts">
import { computed } from 'vue'
import type { FrameSettings } from '../../domain/frameShape'
import type { FrameEdge } from '../../domain/frame'
import type { FrameId } from '../../domain/grid'
import { beadOfLayer, frameById } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import type { Technique } from '../../domain/weave'
import { useI18n } from '../../i18n/useI18n'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import IconButton from '../ui/IconButton.vue'
import MarginBeadsNeeded from './MarginBeadsNeeded.vue'
import MarginBeadCell from './MarginBeadCell.vue'
import MarginFrameIdentity from './MarginFrameIdentity.vue'
import MarginSizeFact from './MarginSizeFact.vue'

// The expanded sheet's left rail (MarginSheet card, Calmer sheet 3; ticket 1260): Back to the Canvas, who the Frame is,
// its facts as editable chips (the size unfolding its fields in place), Beads needed and Letters. It only asks.
const props = defineProps<{
  project: Project
  frame: FrameId
}>()

const emit = defineEmits<{
  back: []
  rename: [name: string]
  'set-technique': [technique: Technique]
  'set-setting': [id: string, value: number]
  'save-maker-name': [name: string]
  'replace-bead': [beadId: string]
  'set-letters': [on: boolean]
  step: [edge: FrameEdge, step: 1 | -1]
  resize: [columns: number, rows: number]
  'set-settings': [change: FrameSettings]
  'reset-progress': []
  /** The size fields are gone: held steppers settle into their one Undo step (ticket 0640). */
  'settle-settings': []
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
      <IconButton class="margin-rail-facts__back" variant="plain" icon="collapse-frame" :label="t.frame.backToCanvas" tooltip data-testid="margin-expand-frame" @click="emit('back')" />
      <template v-if="named && held">
        <MarginFrameIdentity :project="project" :frame="frame" :forms="['all']" :room="Infinity" :only="['name']" @rename="emit('rename', $event)" />
        <MarginFrameIdentity :project="project" :frame="frame" :forms="['all']" :room="Infinity" :only="['maker']" @save-maker-name="emit('save-maker-name', $event)" />
      </template>
    </div>
    <div v-if="named && held" class="margin-rail-facts__group">
      <div class="margin-rail-facts__fact">
        <span class="margin-rail-facts__label">{{ t.form.techniqueLabel }}</span>
        <MarginFrameIdentity :project="project" :frame="frame" :forms="['all']" :room="Infinity" :only="['technique']" @set-technique="emit('set-technique', $event)" @set-setting="(id, value) => emit('set-setting', id, value)" />
      </div>
      <div class="margin-rail-facts__fact">
        <span class="margin-rail-facts__label">{{ t.frame.sizeHeading }}</span>
        <MarginSizeFact :project="project" :frame="frame" @step="(edge, step) => emit('step', edge, step)" @resize="(columns, rows) => emit('resize', columns, rows)" @set-settings="emit('set-settings', $event)" @reset-progress="emit('reset-progress')" @settle-settings="emit('settle-settings')" />
      </div>
      <div v-if="bead" class="margin-rail-facts__fact">
        <span class="margin-rail-facts__label">{{ t.panels.project.bead }}</span>
        <MarginBeadCell :bead="bead" @pick="emit('replace-bead', $event)" />
      </div>
    </div>
    <MarginBeadsNeeded :project="project" :frame="frame" @set-letters="emit('set-letters', $event)" />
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
