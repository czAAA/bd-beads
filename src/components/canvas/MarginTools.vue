<script setup lang="ts">
import { computed, ref } from 'vue'
import type { controlDeps } from '../../composables/shell/controlRegistry'
import type { FrameId } from '../../domain/grid'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import { MARGIN_PX } from '../../rendering/marginSizes'
import IconButton from '../ui/IconButton.vue'
import FrameToolTiles from './FrameToolTiles.vue'
import MarginColorPopover from './MarginColorPopover.vue'
import type { FrameToolItem } from './framePopoverTools'
import type { FrameActions } from './frameActions'

// The expanded sheet's Frame tools: a row of icons, or the popover's tiles.
const props = defineProps<{
  project: Project
  frame: FrameId
  actions: FrameActions
  items: readonly FrameToolItem[]
  deps: ReturnType<typeof controlDeps>
  editing: boolean
  exportOpen?: boolean
  tiles?: boolean
}>()

const { t } = useI18n()
const colorOpen = ref(false)
const rootEl = ref<HTMLElement>()
const colorButton = computed(() => (colorOpen.value ? (rootEl.value?.querySelector<HTMLElement>('[data-testid="margin-color"]') ?? undefined) : undefined))

/** The band's own test ids, one control wherever it stands. */
const TEST_IDS = { mirror: 'margin-mirror-frame', rotate: 'margin-rotate-frame', edit: 'frame-edit-toggle', export: 'margin-export', shelf: 'margin-add-to-shelf', color: 'margin-color', remove: 'frame-chrome-remove' } as const

const buttons = computed(() =>
  props.items.map((item) => ({
    ...item,
    testid: TEST_IDS[item.id as keyof typeof TEST_IDS],
    label: item.id === 'mirror' && item.checked ? t.value.mirror.mirrorOff : undefined,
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
  <div v-if="tiles" ref="rootEl" data-testid="margin-tool-tiles">
    <FrameToolTiles :items="buttons" :deps="deps" :frame="frame" on-sheet @tool="press" />
    <MarginColorPopover v-if="colorOpen && colorButton" :project="project" :frame="frame" :actions="actions" :anchor="colorButton" @close="colorOpen = false" />
  </div>
  <div v-else ref="rootEl" class="margin-top-tools" role="group" :aria-label="t.frame.margin.frameTools" data-testid="margin-top-tools">
    <template v-for="button in buttons" :key="button.id">
      <span v-if="button.id === 'remove'" class="margin-top-tools__divider" aria-hidden="true" />
      <IconButton
        variant="plain"
        class="margin-top-tools__tool"
        :class="{ 'margin-top-tools__mirror--on': button.checked, 'margin-top-tools__remove': button.id === 'remove' }"
        :icon-size="MARGIN_PX.icon.full"
        :action="button.action"
        :deps="deps"
        :label="button.label"
        :pressed="button.checked"
        :selected="button.selected"
        :aria-haspopup="button.id === 'color' ? 'dialog' : undefined"
        :aria-expanded="button.popup"
        :data-frame="frame"
        :data-testid="button.testid"
        @click="press(button)"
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
  gap: var(--margin-tools-gap, var(--space-4));
}

.margin-top-tools :deep(.icon-btn-wrap) {
  flex: none;
}

.margin-top-tools :deep(.icon-btn) {
  width: var(--margin-tools-box, var(--margin-tool));
  height: var(--margin-tools-box, var(--margin-tool));
  border-radius: calc(var(--radius-md) + var(--margin-tools-inset, 0px));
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
  margin-inline: var(--margin-tools-divider, 0);
  background: var(--margin-line);
}
</style>
