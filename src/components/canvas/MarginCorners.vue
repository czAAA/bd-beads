<script setup lang="ts">
import { controlAction, type controlDeps } from '../../composables/shell/controlRegistry'
import { MAX_ZOOM_PERCENT, MIN_ZOOM_PERCENT, type FrameId } from '../../domain/grid'
import { LOCALE_OPTIONS } from '../../domain/locale'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import PanelPicker from '../shell/PanelPicker.vue'
import IconButton from '../ui/IconButton.vue'
import MarginFactsPopover from './MarginFactsPopover.vue'
import MarginTools from './MarginTools.vue'
import type { FrameToolItem } from './framePopoverTools'
import type { FrameActions } from './frameActions'
import type { SheetCorners } from './sheetCorners'

// A tablet's controls on the expanded sheet, in the order Tab takes them. Beside a long Frame the left ones are a
// column and its tools are tiles under Beads needed, so a row of tools stands only over a wide one.
defineProps<{
  project: Project
  frame: FrameId
  actions: FrameActions
  items: readonly FrameToolItem[]
  deps: ReturnType<typeof controlDeps>
  corners: SheetCorners
  column: boolean
  editing: boolean
  exportOpen?: boolean
  popoverAsked?: boolean
}>()
const emit = defineEmits<{ 'popover-opened': [] }>()

const { t, locale, setLocale } = useI18n()
const controls = {
  undo: controlAction('undo'),
  redo: controlAction('redo'),
  zoomIn: controlAction('zoom-in'),
  zoomOut: controlAction('zoom-out'),
  fit: controlAction('zoom-fit'),
}
</script>

<template>
  <div class="margin-corners" :class="{ 'margin-corners--column': column }" data-testid="margin-corners">
    <div class="margin-corners__start">
      <div class="margin-corners__history">
        <IconButton variant="plain" :icon-size="18" icon="collapse-frame" :label="t.frame.backToCanvas" tooltip data-testid="margin-expand-frame" @click="actions.toggleExpand()" />
        <IconButton variant="plain" :icon-size="18" :action="controls.undo" :deps="deps" data-testid="margin-corner-undo" @click="corners.undo()" />
        <IconButton variant="plain" :icon-size="18" :action="controls.redo" :deps="deps" data-testid="margin-corner-redo" @click="corners.redo()" />
      </div>
      <div v-if="!column" class="margin-corners__tools">
        <span class="margin-corners__divider" aria-hidden="true" />
        <MarginTools :project="project" :frame="frame" :actions="actions" :items="items" :deps="deps" :editing="editing" :export-open="exportOpen" />
      </div>
    </div>
    <div class="margin-corners__end">
      <template v-if="corners.zoomPercent !== undefined">
        <IconButton variant="plain" :icon-size="18" :action="controls.zoomIn" :disabled="corners.zoomPercent >= MAX_ZOOM_PERCENT" :disabled-body="t.tooltips.zoomInLimit" data-testid="margin-corner-zoom-in" @click="corners.zoomIn()" />
        <IconButton variant="plain" :icon-size="18" :action="controls.zoomOut" :disabled="corners.zoomPercent <= MIN_ZOOM_PERCENT" :disabled-body="t.tooltips.zoomOutLimit" data-testid="margin-corner-zoom-out" @click="corners.zoomOut()" />
        <IconButton variant="plain" :icon-size="18" :action="controls.fit" data-testid="margin-corner-fit" @click="corners.fit()" />
        <span class="margin-corners__divider" aria-hidden="true" />
        <PanelPicker
          toolbar
          icon-only
          :model-value="locale"
          :label="t.languageSwitcher.ariaLabel"
          icon="globe"
          :options="LOCALE_OPTIONS"
          :footer="{ label: t.panels.menu.reportTranslation, testid: 'margin-corner-report-translation' }"
          data-testid="margin-corner-language"
          @footer="corners.reportTranslation()"
          @update:model-value="setLocale"
        />
      </template>
      <MarginFactsPopover :project="project" :frame="frame" :actions="actions" :unsaved="corners.unsaved" :asked="popoverAsked" @save="corners.save()" @opened="emit('popover-opened')" />
    </div>
  </div>
</template>

<style scoped>
.margin-corners {
  --margin-tools-box: var(--margin-phone-gutter);
  --margin-tools-gap: 0;
  --margin-tools-inset: var(--space-4);
  --margin-tools-divider: var(--space-8);
  pointer-events: auto;
}

.margin-corners__start,
.margin-corners__end {
  position: absolute;
  top: var(--space-4);
  display: flex;
}

.margin-corners__start {
  left: var(--space-8);
}

.margin-corners__end {
  right: var(--space-8);
  align-items: center;
}

.margin-corners__history,
.margin-corners__tools {
  display: flex;
  align-items: center;
}

.margin-corners--column .margin-corners__history {
  flex-direction: column;
}

.margin-corners__divider {
  flex: none;
  width: 1px;
  height: var(--space-24);
  margin-inline: var(--margin-tools-divider);
  background: var(--margin-line);
}

/* A control's fill stays 4px inside its 44px box, so two lit ones never touch and it clears the sheet's corner. */
.margin-corners :deep(:is(.icon-btn, .panel-picker__button)) {
  justify-content: center;
  width: var(--margin-tools-box);
  height: var(--margin-tools-box);
  padding: 0;
  background-clip: padding-box;
  border: var(--margin-tools-inset) solid transparent;
  border-radius: calc(var(--radius-md) + var(--margin-tools-inset));
}

/* The box is the whole hit area, so no two overlap. */
.margin-corners :deep(.ui-control)::before {
  content: none;
}

.margin-corners :deep(:is(.icon-btn, .panel-picker__button):focus-visible) {
  outline-color: var(--focus-ring);
  outline-offset: calc(-1 * var(--focus-width));
}

/* No room for the tools beside both corners: they take a row under Back to the Canvas. */
@media (max-width: 743px) {
  .margin-corners__start {
    flex-direction: column;
  }

  .margin-corners__tools > .margin-corners__divider {
    display: none;
  }
}
</style>
