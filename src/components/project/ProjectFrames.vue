<script setup lang="ts">
import { computed, inject } from 'vue'
import PanelItem from '../shell/PanelItem.vue'
import PanelListRow from '../shell/PanelListRow.vue'
import PanelSection from '../shell/PanelSection.vue'
import { PANEL_CONTEXT } from '../shell/panelContext'
import IconButton from '../ui/IconButton.vue'
import ProjectThumbnail from './ProjectThumbnail.vue'
import { controlAction } from '../../composables/shell/controlRegistry'
import { fitToDrawing } from '../../domain/frame'
import { framesFull } from '../../domain/frameLimit'
import { framesFullReason } from '../../i18n/framesFullReason'
import { seenSize } from '../../domain/frameOrientation'
import { settingValuesOf } from '../../domain/frameShape'
import type { FrameId } from '../../domain/grid'
import { frameIdOf, framesOf } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { frameLabel } from '../../i18n/frameLabel'
import { plural } from '../../i18n/plural'
import { techniqueName } from '../../i18n/techniqueName'
import { useI18n } from '../../i18n/useI18n'

const props = defineProps<{ project: Project }>()
const emit = defineEmits<{
  fit: []
  'select-frame': []
  'show-frame': [frame: FrameId]
  'export-frame': [frame: FrameId]
  'remove-frame': [frame: FrameId]
}>()

const { t, locale } = useI18n()
const context = inject(PANEL_CONTEXT, undefined)
const fromStarter = controlAction('add-frame-from-starter')
const fitAction = controlAction('fit-to-drawing')
const frames = computed(() => framesOf(props.project))
const full = computed(() => framesFull(props.project))
const fullReason = computed(() => framesFullReason(t.value, locale.value))
/** Needs something drawn that no Frame covers. */
const nothingToFit = computed(() => fitToDrawing(props.project) === undefined)

/** For a screen reader: what the button does, then to which Frame. */
const named = (action: string, frame: string) => `${action}: ${frame}`

/** Export and Remove open something else, so the panel goes first, as for a PanelItem. */
function leaveFor(go: () => void) {
  context?.close()
  go()
}

/** "Peyote · 11 × 100", or a Custom frame's "Kite · 9 rows". */
function summaryOf(frame: ReturnType<typeof framesOf>[number]): string {
  const first = settingValuesOf(frame)[0]
  if (first && frame.shape) return `${t.value.frame.shapes[frame.shape]} · ${plural(locale.value, first.value, t.value.frame.sizeSettings[first.name].summary)}`
  const { columns, rows } = seenSize(frame)
  return `${techniqueName(t.value, frame.technique)} · ${columns} × ${rows}`
}
</script>

<template>
  <div class="project-frames" data-testid="project-frames">
    <PanelSection id="project:frames-add" :label="t.frame.addFrameHeading" :folded="frames.length > 0" data-testid="project-frames-add">
      <p class="project-frames__line" data-testid="project-frames-line">{{ full ? fullReason : t.frame.noFrameLine }}</p>
      <PanelItem
        icon="frame"
        accent
        accent-icon
        sub
        stays
        :disabled="full"
        :name="t.frame.fromStarter"
        :disabled-body="fullReason"
        :body="fromStarter.body?.(t)"
        data-testid="frame-from-starter"
        @select="context?.openSub(t.starters.title, { opener: 'frame-from-starter' })"
      >{{ t.frame.fromStarter }}</PanelItem>
      <PanelItem
        icon="frame"
        stays
        :disabled="full || nothingToFit"
        :name="t.frame.fitAFrame"
        :disabled-body="full ? fullReason : t.frame.fitNothing"
        :body="fitAction.body?.(t)"
        data-testid="frame-fit"
        @select="emit('fit')"
      >{{ t.frame.fitAFrame }}</PanelItem>
      <PanelItem icon="select" :disabled="full" :name="t.frame.selectAFrame" :disabled-body="fullReason" :body="t.frame.selectFrameHint" data-testid="frame-select" @select="emit('select-frame')">{{ t.frame.selectAFrame }}</PanelItem>
    </PanelSection>

    <PanelSection v-if="frames.length > 0" id="project:frames" :label="t.frame.framesHeading" :folded="frames.length >= 2" data-testid="project-frames-list">
      <div v-for="(frame, at) in frames" :key="frame.id" class="project-frames__frame" :data-frame="frame.id" data-testid="project-frame">
        <PanelListRow :name="frameLabel(t, frame, at)" :sub="summaryOf(frame)" still wraps>
          <template #thumb><ProjectThumbnail :project="project" :frame="frameIdOf(frame)" /></template>
          <template #actions>
            <IconButton variant="plain" icon="fit" :icon-size="16" tooltip :label="t.frame.showFrame" :aria-label="named(t.frame.showFrame, frameLabel(t, frame, at))" data-testid="project-frame-show" @click="emit('show-frame', frameIdOf(frame))" />
            <IconButton variant="plain" icon="export" :icon-size="16" tooltip :label="t.frame.exportThisFrame" :aria-label="named(t.frame.exportThisFrame, frameLabel(t, frame, at))" data-testid="project-frame-export" @click="leaveFor(() => emit('export-frame', frameIdOf(frame)))" />
            <IconButton variant="plain" icon="delete" :icon-size="16" tooltip class="project-frames__remove" :label="t.frame.removeThisFrame" :aria-label="named(t.frame.removeThisFrame, frameLabel(t, frame, at))" data-testid="project-frame-remove" @click="leaveFor(() => emit('remove-frame', frameIdOf(frame)))" />
          </template>
        </PanelListRow>
      </div>
    </PanelSection>
  </div>
</template>

<style scoped>
.project-frames {
  display: flex;
  flex-direction: column;
}

.project-frames__line {
  margin: 0;
  padding: var(--space-4) var(--space-10);
  font: var(--type-meta-small);
  color: var(--muted);
}

.project-frames > :deep(.panel-section:first-of-type) {
  margin-top: var(--space-4);
}

.project-frames__frame :deep(.project-frames__remove) {
  color: var(--danger);
}

/* Three icons side by side, so each is the touch target itself and the hit areas don't overlap. */
@media (pointer: coarse) {
  .project-frames__frame :deep(.icon-btn) {
    width: var(--touch-target);
    height: var(--touch-target);
  }
}
</style>
