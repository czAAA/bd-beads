<script setup lang="ts">
import { ref } from 'vue'
import type { controlDeps } from '../../composables/shell/controlRegistry'
import { useRovingFocus } from '../../composables/ui/useRovingFocus'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import type { FrameToolItem } from './framePopoverTools'

// A Frame's tools as tiles, three by two (MarginSheet card, Calmer sheet 2; tickets 1257, 1290): in the ··· popover and
// in a phone's Frame tools sheet. Each is a second trigger of its action, with its name, check and reason for being off.
defineProps<{
  items: readonly FrameToolItem[]
  deps: ReturnType<typeof controlDeps>
}>()
const emit = defineEmits<{ tool: [item: FrameToolItem] }>()

const { t } = useI18n()
const toolsEl = ref<HTMLElement>()
const roving = useRovingFocus(toolsEl, { selector: '.frame-popover__tile', managesTabIndex: true })
</script>

<template>
  <div ref="toolsEl" class="frame-popover__tools" role="group" :aria-label="t.frame.margin.frameTools" @keydown="roving.onKeydown" @focusin="roving.onFocusin">
    <AppButton
      v-for="item in items"
      :key="item.id"
      variant="text"
      class="frame-popover__tile"
      :class="{ 'frame-popover__tile--danger': item.id === 'remove' }"
      :action="item.action"
      :deps="deps"
      :icon-size="20"
      :selected="item.checked"
      :aria-label="item.action.name(t)"
      :data-testid="`margin-frame-tools-${item.id}`"
      @click="emit('tool', item)"
    >
      <span>{{ t.frame.margin.tiles[item.id] }}</span>
    </AppButton>
  </div>
</template>

<style scoped>
/* The tools: tiles three by two, a 20px icon over a short word. */
.frame-popover__tools {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-4);
  padding: var(--space-4) var(--space-4) var(--space-6);
}

.frame-popover__tools :deep(.app-button-wrap) {
  display: flex;
  min-width: 0;
}

.frame-popover__tools :deep(.frame-popover__tile) {
  flex: 1 1 auto;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
  height: auto;
  min-height: var(--frame-popover-tile);
  padding: var(--space-6) var(--space-2);
  font: var(--type-small);
  white-space: normal;
  text-align: center;
  overflow-wrap: anywhere;
  border-color: var(--line-soft);
  border-radius: var(--radius-sm);
}

.frame-popover__tools :deep(.frame-popover__tile--danger:not([aria-disabled='true'])) {
  color: var(--danger);
}

/* A narrow window gives the tiles two columns, so the longest word keeps to one line. */
@media (max-width: 380px) {
  .frame-popover__tools {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

/* Mirror the whole Frame on: the band's own selected look, in the accent. */
.frame-popover__tools :deep(.frame-popover__tile.app-button--selected) {
  color: var(--on-accent);
  background: var(--accent);
  border-color: var(--accent);
}

.frame-popover__tools :deep(.frame-popover__tile.app-button--selected:focus-visible) {
  outline-color: var(--focus-ring-on-accent);
}

@media (pointer: coarse) {
  .frame-popover__tools :deep(.frame-popover__tile) {
    min-height: calc(var(--touch-target) + var(--space-16));
  }
}
</style>
