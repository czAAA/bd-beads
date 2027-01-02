<script setup lang="ts">
import { ref } from 'vue'
import { useFittingForm } from '../../composables/canvas/useFittingForm'
import type { controlDeps } from '../../composables/shell/controlRegistry'
import { useElementSize } from '../../composables/ui/useElementSize'
import { useRovingFocus } from '../../composables/ui/useRovingFocus'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import type { FrameId } from '../../domain/grid'
import type { FrameToolItem } from './framePopoverTools'

// Each is a second trigger of its action, with its name, check and reason for being off.
const props = defineProps<{
  items: readonly FrameToolItem[]
  deps: ReturnType<typeof controlDeps>
  frame?: FrameId
  /** Always in sight there: Remove is as quiet as the rest. */
  onSheet?: boolean
}>()
const emit = defineEmits<{ tool: [item: FrameToolItem] }>()

const { t } = useI18n()
const toolsEl = ref<HTMLElement>()
const roving = useRovingFocus(toolsEl, { selector: '.frame-popover__tile', managesTabIndex: true })

const toolsSize = useElementSize(toolsEl)
/** Three across on the sheet, or two where a language's longest word would not keep to one line. */
const fitting = useFittingForm<'three'>({
  forms: () => ['three'],
  // No width yet is the sheet not laid out.
  room: () => (props.onSheet && toolsSize.width.value) || Infinity,
  measure: () => {
    const widest = Math.max(0, ...[...(toolsEl.value?.querySelectorAll<HTMLElement>('.frame-popover__tile > span') ?? [])].map((word) => word.offsetWidth))
    const gap = parseFloat(toolsEl.value ? getComputedStyle(toolsEl.value).columnGap : '') || 0
    return 3 * (widest + gap) + 2 * gap
  },
  observed: () => [toolsEl.value],
  labels: () => props.items.map((item) => t.value.frame.margin.tiles[item.id]).join(),
})
</script>

<template>
  <div ref="toolsEl" class="frame-popover__tools" :class="{ 'frame-popover__tools--sheet': onSheet, 'frame-popover__tools--two': !fitting }" role="group" :aria-label="t.frame.margin.frameTools" @keydown="roving.onKeydown" @focusin="roving.onFocusin">
    <AppButton
      v-for="item in items"
      :key="item.id"
      variant="text"
      class="frame-popover__tile"
      :class="{ 'frame-popover__tile--danger': item.id === 'remove' && !onSheet, 'frame-popover__tile--open': item.selected }"
      :action="item.action"
      :deps="deps"
      :icon-size="20"
      :selected="item.checked ?? item.selected"
      :label="item.label"
      :aria-label="item.label ?? item.action.name(t)"
      :aria-haspopup="item.popup === undefined ? undefined : 'dialog'"
      :aria-expanded="item.popup"
      :data-frame="frame"
      :data-testid="item.testid ?? `margin-frame-tools-${item.id}`"
      @click="emit('tool', item)"
    >
      <span>{{ t.frame.margin.tiles[item.id] }}</span>
    </AppButton>
  </div>
</template>

<style scoped>
.frame-popover__tools {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-4);
  padding: var(--space-4) var(--space-4) var(--space-6);
}

.frame-popover__tools--sheet {
  padding: 0;
}

.frame-popover__tools--two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.frame-popover__tools.frame-popover__tools--sheet :deep(.frame-popover__tile) {
  overflow-wrap: normal;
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

.frame-popover__tools :deep(.frame-popover__tile.app-button--selected) {
  color: var(--on-accent);
  background: var(--accent);
  border-color: var(--accent);
}

.frame-popover__tools :deep(.frame-popover__tile.app-button--selected:focus-visible) {
  outline-color: var(--focus-ring-on-accent);
}

/* Edit Frame, Export and Margin color show open as their icons in a row do. */
.frame-popover__tools :deep(.frame-popover__tile--open.app-button--selected) {
  color: var(--canvas);
  background: var(--ink);
  border-color: var(--ink);
}

.frame-popover__tools :deep(.frame-popover__tile--open.app-button--selected:focus-visible) {
  outline-color: var(--focus-ring-lit);
}

@media (pointer: coarse) {
  .frame-popover__tools :deep(.frame-popover__tile) {
    min-height: calc(var(--touch-target) + var(--space-16));
  }
}
</style>
