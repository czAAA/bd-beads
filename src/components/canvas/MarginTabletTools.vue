<script setup lang="ts">
import { computed, ref } from 'vue'
import type { controlDeps } from '../../composables/shell/controlRegistry'
import type { FrameId } from '../../domain/grid'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import { MARGIN_PX } from '../../rendering/marginSizes'
import IconButton from '../ui/IconButton.vue'
import MarginColorPopover from './MarginColorPopover.vue'
import type { FrameToolItem } from './framePopoverTools'
import type { FrameActions } from './frameActions'

// The Frame's tools on a tablet's expanded sheet (MarginSheet card, Expanded on an iPad; ticket 1277): the band's icon
// buttons as one column in the right rail or a row in the top band. Each is a second trigger of its action, with the
// band's id; Export opens the Export panel under its button, Margin color the popover under its own.
const props = defineProps<{
  project: Project
  frame: FrameId
  actions: Pick<FrameActions, 'openExport' | 'setBackground'>
  items: readonly FrameToolItem[]
  deps: ReturnType<typeof controlDeps>
  /** One column, in the right rail. */
  column?: boolean
  /** Whether Edit Frame is on. */
  editing: boolean
  /** Whether the Export panel is open under this Export button. */
  exportOpen?: boolean
}>()

const { t } = useI18n()
const colorOpen = ref(false)
const rootEl = ref<HTMLElement>()
const colorButton = computed(() => (colorOpen.value ? (rootEl.value?.querySelector<HTMLElement>('[data-testid="margin-color"]') ?? undefined) : undefined))

/** The band's own test ids, one control wherever it stands. */
const TEST_IDS = { mirror: 'margin-mirror-frame', rotate: 'margin-rotate-frame', edit: 'frame-edit-toggle', export: 'margin-export', shelf: 'margin-add-to-shelf', color: 'margin-color', remove: 'frame-chrome-remove' } as const

const buttons = computed(() =>
  props.items.map((item) => ({
    item,
    testid: TEST_IDS[item.id as keyof typeof TEST_IDS],
    label: item.id === 'mirror' && item.checked ? t.value.mirror.mirrorOff : undefined,
    pressed: item.id === 'mirror' ? !!item.checked : undefined,
    selected: item.id === 'edit' ? props.editing : item.id === 'export' ? !!props.exportOpen : item.id === 'color' ? colorOpen.value : undefined,
    popup: item.id === 'color' ? colorOpen.value : undefined,
  })),
)

function press(item: FrameToolItem) {
  if (item.id === 'export') return props.actions.openExport('margin-export')
  if (item.id === 'color') return void (colorOpen.value = !colorOpen.value)
  item.run()
}
</script>

<template>
  <div ref="rootEl" class="margin-tablet-tools" :class="{ 'margin-tablet-tools--column': column }" role="group" :aria-label="t.frame.margin.frameTools" data-testid="margin-tablet-tools">
    <template v-for="button in buttons" :key="button.item.id">
      <span v-if="button.item.id === 'remove'" class="margin-tablet-tools__divider" aria-hidden="true" />
      <IconButton
        variant="plain"
        class="margin-tablet-tools__tool"
        :class="{ 'margin-tablet-tools__mirror--on': button.pressed, 'margin-tablet-tools__remove': button.item.id === 'remove' }"
        :icon-size="MARGIN_PX.icon.full"
        :action="button.item.action"
        :deps="deps"
        :label="button.label"
        :pressed="button.pressed"
        :selected="button.selected"
        :aria-haspopup="button.item.id === 'color' ? 'dialog' : undefined"
        :aria-expanded="button.popup"
        :data-frame="frame"
        :data-testid="button.testid"
        @click="press(button.item)"
      />
    </template>
    <MarginColorPopover v-if="colorOpen && colorButton" :project="project" :frame="frame" :actions="actions" :anchor="colorButton" @close="colorOpen = false" />
  </div>
</template>

<style scoped>
/* 28px buttons, their 44px hit areas side by side and never over each other. */
.margin-tablet-tools {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: calc(var(--touch-target) - var(--margin-tool));
}

.margin-tablet-tools--column {
  flex-direction: column;
  justify-content: flex-start;
}

.margin-tablet-tools :deep(.icon-btn-wrap) {
  flex: none;
}

.margin-tablet-tools :deep(.icon-btn) {
  width: var(--margin-tool);
  height: var(--margin-tool);
  border-radius: var(--radius-md);
}

.margin-tablet-tools :deep(.icon-btn:not(.icon-btn--selected):hover) {
  background: color-mix(in srgb, var(--ink) 10%, transparent);
}

/* Mirror the whole Frame on is the accent, as on the band. */
.margin-tablet-tools :deep(.margin-tablet-tools__mirror--on.icon-btn),
.margin-tablet-tools :deep(.margin-tablet-tools__mirror--on.icon-btn:hover) {
  color: var(--on-accent);
  background: var(--accent);
}

.margin-tablet-tools :deep(.margin-tablet-tools__mirror--on.icon-btn:focus-visible) {
  outline-color: var(--focus-ring-on-accent);
}

.margin-tablet-tools :deep(.margin-tablet-tools__remove.icon-btn:hover) {
  color: var(--danger);
}

.margin-tablet-tools__divider {
  flex: none;
  width: 1px;
  height: var(--space-24);
  background: var(--margin-line);
}

.margin-tablet-tools--column .margin-tablet-tools__divider {
  width: var(--space-24);
  height: 1px;
}
</style>
