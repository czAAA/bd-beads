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

const props = defineProps<{
  project: Project
  frame: FrameId
  actions: FrameActions
  items: readonly FrameToolItem[]
  deps: ReturnType<typeof controlDeps>
  editing: boolean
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
  <div ref="rootEl" class="margin-top-tools" role="group" :aria-label="t.frame.margin.frameTools" data-testid="margin-top-tools">
    <template v-for="button in buttons" :key="button.item.id">
      <span v-if="button.item.id === 'remove'" class="margin-top-tools__divider" aria-hidden="true" />
      <IconButton
        variant="plain"
        class="margin-top-tools__tool"
        :class="{ 'margin-top-tools__mirror--on': button.pressed, 'margin-top-tools__remove': button.item.id === 'remove' }"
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
.margin-top-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-4);
}

/* 28px buttons, their 44px hit areas side by side and never over each other. */
@media (pointer: coarse) {
  .margin-top-tools {
    gap: calc(var(--touch-target) - var(--margin-tool));
  }
}

.margin-top-tools :deep(.icon-btn-wrap) {
  flex: none;
}

.margin-top-tools :deep(.icon-btn) {
  width: var(--margin-tool);
  height: var(--margin-tool);
  border-radius: var(--radius-md);
}

.margin-top-tools :deep(.icon-btn:not(.icon-btn--selected):hover) {
  background: color-mix(in srgb, var(--ink) 10%, transparent);
}

.margin-top-tools :deep(.margin-top-tools__mirror--on.icon-btn),
.margin-top-tools :deep(.margin-top-tools__mirror--on.icon-btn:hover) {
  color: var(--on-accent);
  background: var(--accent);
}

.margin-top-tools :deep(.margin-top-tools__mirror--on.icon-btn:focus-visible) {
  outline-color: var(--focus-ring-on-accent);
}

.margin-top-tools :deep(.margin-top-tools__remove.icon-btn:hover) {
  color: var(--danger);
}

.margin-top-tools__divider {
  flex: none;
  width: 1px;
  height: var(--space-24);
  background: var(--margin-line);
}
</style>
