<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useChipPopover } from '../../composables/canvas/useChipPopover'
import { controlAction } from '../../composables/shell/controlRegistry'
import { useShellScope } from '../../composables/ui/shellScope'
import type { FrameId } from '../../domain/grid'
import { beadOfLayer } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { saveReminderMeta } from '../../i18n/saveReminderWords'
import { useI18n } from '../../i18n/useI18n'
import AppButton from '../ui/AppButton.vue'
import IconButton from '../ui/IconButton.vue'
import MarginBeadCell from './MarginBeadCell.vue'
import MarginFrameIdentity from './MarginFrameIdentity.vue'
import MarginSizeFact from './MarginSizeFact.vue'
import { closingBeforeQuestions, type FrameActions } from './frameActions'

// A tablet's ··· on the expanded sheet: the facts, a line each, and Save while work waits for a Project file. The
// facts are here with Name and size on the margin off too: they are not on the margin.
const props = defineProps<{
  project: Project
  frame: FrameId
  actions: FrameActions
  /** Beads since the last Project file, from the save ring's threshold on. */
  unsaved?: number
  asked?: boolean
}>()
const emit = defineEmits<{ save: []; opened: [] }>()

const teleportTo = useShellScope().teleportTo
const { t, locale } = useI18n()
const save = controlAction('save-project-file')
const bead = computed(() => beadOfLayer(props.project, props.frame).bead)

const rootEl = ref<HTMLElement>()
const popupEl = ref<HTMLElement>()
const { open, style, close, toggle } = useChipPopover(rootEl, popupEl, () => 'below')
const sheetActions = computed(() => closingBeforeQuestions(props.actions, () => close()))

const countId = useId()
const count = computed(() => (props.unsaved === undefined ? undefined : saveReminderMeta(t.value.saveReminder, locale.value, { beads: props.unsaved }, 0)[0]))

function saveFile() {
  close()
  emit('save')
}

watch(
  () => props.asked,
  (asked) => {
    if (!asked) return
    if (!open.value) toggle()
    emit('opened')
  },
  { immediate: true },
)
</script>

<template>
  <span ref="rootEl" class="margin-more">
    <IconButton
      variant="plain"
      :icon-size="18"
      icon="more"
      :label="t.frame.margin.frameTools"
      :tooltip="{ suppressed: open }"
      aria-haspopup="dialog"
      :expanded="open"
      :aria-describedby="count ? countId : undefined"
      :data-frame="frame"
      data-testid="margin-frame-tools"
      @click="toggle"
    />
    <span v-if="count && !open" class="margin-more__dot" aria-hidden="true" data-testid="margin-save-dot" />
    <span v-if="count" :id="countId" class="margin-more__described">{{ count }}</span>
    <Teleport v-if="open" :to="teleportTo">
      <div ref="popupEl" class="margin-more__popover anchored-popup" popover="manual" :style="style" role="dialog" :aria-label="t.frame.margin.frameTools" data-testid="margin-facts-popover">
        <AppButton v-if="count" class="margin-more__save" variant="text" :action="save" data-testid="margin-save-project-file" @click="saveFile" />
        <MarginFrameIdentity :project="project" :frame="frame" :actions="sheetActions" :only="['name']" />
        <MarginFrameIdentity :project="project" :frame="frame" :actions="sheetActions" :only="['maker']" />
        <MarginFrameIdentity :project="project" :frame="frame" :actions="sheetActions" :only="['technique']" />
        <MarginSizeFact :project="project" :frame="frame" :actions="sheetActions" />
        <MarginBeadCell v-if="bead" :bead="bead" below @pick="sheetActions.replaceBead" />
      </div>
    </Teleport>
  </span>
</template>

<style scoped>
.margin-more {
  position: relative;
  display: inline-flex;
}

/* Close over the three dots' right end. */
.margin-more__dot {
  position: absolute;
  top: calc(50% - var(--space-12));
  inset-inline-start: calc(50% + var(--space-6));
  width: var(--note-dot-size);
  height: var(--note-dot-size);
  background: var(--accent-strong);
  border-radius: var(--radius-full);
  pointer-events: none;
}

.margin-more__described {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* As wide as Beads needed beside a long Frame, so there it stands on no bead. */
.margin-more__popover {
  position: fixed;
  z-index: var(--z-popover);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: calc(var(--legend-column-touch) + 2 * var(--space-8) - var(--space-4));
  max-height: calc(100% - var(--margin-phone-gutter) - var(--space-24));
  padding: var(--space-8);
  overflow: hidden auto;
  overscroll-behavior: contain;
  color: var(--ink);
  background: var(--overlay-fill);
  border: 1px solid var(--overlay-line);
  border-radius: var(--radius-md);
  box-shadow: var(--elevation-3);
}

:root[data-theme='contrast'] .margin-more__popover {
  border-width: var(--border-emphasis);
  box-shadow: none;
}

.margin-more__popover > * {
  flex: none;
  justify-content: flex-start;
  min-height: var(--margin-phone-gutter);
}

/* A long Technique's setting goes under it, whole. */
.margin-more__popover > .margin-identity {
  flex-wrap: wrap;
  row-gap: 0;
}

.margin-more__popover > .margin-identity :deep(.margin-identity__part) {
  max-width: 100%;
  min-height: var(--margin-phone-gutter);
  align-items: center;
}

.margin-more__popover > .margin-bead {
  align-items: center;
}

.margin-more__popover :deep(.margin-size-fact__line) {
  min-height: var(--margin-phone-gutter);
}

/* As tall as its line, so no two hit areas overlap. */
.margin-more__popover :deep(button.ui-control.margin-chip)::before {
  inset: calc((var(--margin-tool-compact) - 2px - var(--margin-phone-gutter)) / 2) 0;
  width: auto;
  height: auto;
  transform: none;
}

.margin-more__popover :deep(.margin-more__save) {
  flex: 1 1 auto;
  height: auto;
  min-height: var(--margin-phone-gutter);
  white-space: normal;
  text-align: start;
  border-color: var(--line-soft);
  border-radius: var(--radius-sm);
}
</style>
