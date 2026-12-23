<script setup lang="ts">
import { computed } from 'vue'
import AppButton from '../ui/AppButton.vue'
import { controlAction } from '../../composables/shell/controlRegistry'
import { DEFAULT_BEAD } from '../../domain/beads'
import { fillBlanks } from '../../domain/fillBlanks'
import { beadCell, DEFAULT_TECHNIQUE } from '../../domain/weave'
import { useI18n } from '../../i18n/useI18n'
import { useHelpDevice } from '../../composables/ui/useKeyHints'
import { positionMarkBackground } from '../../rendering/positionMarks'
import { markLookOf } from '../../rendering/tonalTiles'
import { useCanvasBackground } from '../../theme/useCanvasBackground'

const props = defineProps<{
  /** The name of the Project whose delete left no Project open, if one did. */
  deleted?: string
  /** A panel is over the Canvas: the panel is the message, so none shows cut behind it. */
  quiet?: boolean
}>()
const emit = defineEmits<{
  library: []
}>()
const { t } = useI18n()
const savedProjects = controlAction('saved-projects')
const title = computed(() => (props.deleted === undefined ? t.value.shell.canvasPlaceholder : fillBlanks(t.value.shell.canvasDeleted, { name: props.deleted })))
const { device } = useHelpDevice()
/** In finger words on touch. */
const hint = computed(() => {
  if (props.deleted !== undefined) return t.value.shell.canvasDeletedHint
  const pan = device.value === 'touch' ? t.value.shell.canvasPlaceholderPanTouch : t.value.shell.canvasPlaceholderPan
  return `${t.value.shell.canvasPlaceholderHint} ${pan}`
})
const canvasBackground = useCanvasBackground()
const DEFAULT_CELL = beadCell(DEFAULT_BEAD, DEFAULT_TECHNIQUE)
const boardStyle = computed(() => {
  const pixelRatio = window.devicePixelRatio || 1
  const marks = positionMarkBackground({
    technique: DEFAULT_TECHNIQUE,
    cell: DEFAULT_CELL,
    deviceScale: pixelRatio,
    pixelRatio,
    ...markLookOf(canvasBackground.projectTheme.value),
  })
  return marks ? { '--empty-marks': `url(${marks.url})`, '--empty-marks-size': `${marks.width}px ${marks.height}px` } : undefined
})
</script>

<template>
  <div class="empty-canvas" data-testid="app-canvas-placeholder">
    <span class="empty-canvas__board" :style="boardStyle" aria-hidden="true" />
    <div v-if="!quiet" class="empty-canvas__message" data-testid="empty-canvas-message">
      <p class="empty-canvas__title">{{ title }}</p>
      <p class="empty-canvas__hint">{{ hint }}</p>
      <AppButton v-if="deleted !== undefined" variant="link" :action="savedProjects" data-testid="empty-canvas-library" @click="emit('library')" />
      <slot />
    </div>
  </div>
</template>

<style scoped>
.empty-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 160px;
}

.empty-canvas__board {
  position: absolute;
  inset: 0;
  background: var(--empty-marks, none) 0 0 / var(--empty-marks-size, auto) repeat;
}

.empty-canvas__message {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-10);
  padding: var(--space-24) var(--space-16);
  text-align: center;
}

.empty-canvas__title {
  margin: 0;
  font: var(--type-control);
  color: var(--ink);
}

.empty-canvas__hint {
  max-width: calc(var(--tooltip-wide) + var(--space-32) * 2);
  margin: 0;
  font: var(--type-meta);
  font-family: var(--font-sans);
  color: var(--muted);
  text-wrap: balance;
}
</style>
