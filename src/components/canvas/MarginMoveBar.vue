<script setup lang="ts">
import { controlAction } from '../../composables/shell/controlRegistry'
import IconButton from '../ui/IconButton.vue'

/** Its press goes on to the canvas to drag; arrows move the Frame, Shift+arrows resize. */
defineProps<{
  /** Until the canvas press ends. */
  dragging: boolean
}>()

const emit = defineEmits<{
  press: [event: PointerEvent]
  key: [event: KeyboardEvent]
}>()

const move = controlAction('move-frame')
</script>

<template>
  <IconButton
    variant="plain"
    :action="move"
    class="margin-move"
    :class="{ 'margin-move--dragging': dragging }"
    data-testid="frame-move-handle"
    @pointerdown="emit('press', $event)"
    @keydown="emit('key', $event)"
  >
    <span class="margin-move__line" aria-hidden="true" />
  </IconButton>
</template>

<style scoped>
:deep(.margin-move) {
  width: var(--frame-handle-hit-width);
  height: var(--margin-move-height);
  background: none;
  border: 0;
  cursor: grab;
  touch-action: none;
}

:deep(.margin-move--dragging) {
  cursor: grabbing;
}

.margin-move__line {
  width: var(--frame-handle-length);
  height: var(--frame-handle-thickness);
  background: var(--ink);
  border-radius: var(--radius-full);
}

.margin-move--dragging .margin-move__line {
  background: var(--accent);
}
</style>
