<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { FrameEdge } from '../../domain/frame'
import type { FrameSettings } from '../../domain/frameShape'
import type { FrameId } from '../../domain/grid'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import AppIcon from '../ui/AppIcon.vue'
import FrameSizeSection from './FrameSizeSection.vue'
import { frameEstimate, frameSizeWords } from './frameEstimate'

// The expanded sheet's size chip (MarginSheet card; tickets 1260, 1290): the size and its estimate, the chip unfolding
// the size's fields in place, in the left rail and in a phone's Frame tools sheet. It only asks.
const props = defineProps<{
  project: Project
  frame: FrameId
}>()

const emit = defineEmits<{
  step: [edge: FrameEdge, step: 1 | -1]
  resize: [columns: number, rows: number]
  'set-settings': [change: FrameSettings]
  'reset-progress': []
  /** The size fields are gone: held steppers settle into their one Undo step (ticket 0640). */
  'settle-settings': []
}>()

const { t, locale } = useI18n()
const size = computed(() => frameSizeWords(t.value, locale.value, props.project, props.frame))
const estimate = computed(() => frameEstimate(t.value, locale.value, props.project, props.frame))

const sizing = ref(false)
watch(sizing, (open) => open || emit('settle-settings'))
onBeforeUnmount(() => sizing.value && emit('settle-settings'))
</script>

<template>
  <div class="margin-size-fact">
    <div class="margin-size-fact__line">
      <AppButton variant="text" class="margin-chip" :aria-expanded="sizing" :aria-label="`${t.frame.sizeHeading}: ${size}`" data-testid="margin-rail-size" @click="sizing = !sizing">
        <span class="margin-chip__text">{{ size }}</span>
        <AppIcon name="pencil" :size="12" />
      </AppButton>
      <span v-if="estimate" class="margin-size-fact__estimate" data-testid="margin-estimate">{{ estimate }}</span>
    </div>
    <FrameSizeSection v-if="sizing" class="margin-size-fact__sizing" :project="project" :frame="frame" @step="(edge, step) => emit('step', edge, step)" @resize="(columns, rows) => emit('resize', columns, rows)" @set-settings="emit('set-settings', $event)" @reset-progress="emit('reset-progress')" />
  </div>
</template>

<style scoped>
.margin-size-fact {
  display: flex;
  flex-direction: column;
  align-self: stretch;
  gap: var(--space-2);
  min-width: 0;
}

.margin-size-fact__line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4) var(--space-8);
}

.margin-size-fact__estimate {
  font: var(--type-small);
  color: var(--muted);
}

.margin-size-fact__sizing {
  align-self: stretch;
  padding-block: var(--space-8);
}

/* The sheet is narrow: the size's fields wrap and its edge steppers stand one under another. */
.margin-size-fact__sizing :deep(.frame-size__size) {
  flex-wrap: wrap;
}

.margin-size-fact__sizing :deep(.frame-size__edges) {
  grid-template-columns: minmax(0, 1fr);
}
</style>
