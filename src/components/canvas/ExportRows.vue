<script setup lang="ts">
import { computed } from 'vue'
import ExportSection from './ExportSection.vue'
import PanelItem from '../shell/PanelItem.vue'
import AppButton from '../ui/AppButton.vue'
import AppMenuItem from '../ui/AppMenuItem.vue'
import MenuButton from '../ui/MenuButton.vue'
import { fitToDrawing } from '../../domain/frame'
import type { FrameId } from '../../domain/grid'
import type { Project } from '../../domain/project'
import { frameLabel } from '../../i18n/frameLabel'
import { useI18n } from '../../i18n/useI18n'
import { frameById, frameIdOf, framesOf, frameOf, lastEditedFrameId, soloFrame } from '../../domain/layerRecord'
import { controlAction } from '../../composables/shell/controlRegistry'
import type { ExportChoice } from '../../composables/shell/openPanel'

// What the Export panel holds (ticket 0652; ExportPanel card), also unfolded under the Project panel's Export row (1058):
// the export rows of one Frame (spec 1214), a Frame dropdown over them with several (1222); with none, the line, the ways
// to set one (Fit a Frame to the drawing, Drag a Frame), under the strip's Project file button (tickets 1133, 1373).
const props = defineProps<{
  project: Project
  /** The Frame the rows are about: the Last edited Frame when none is named. */
  frame?: FrameId
  /** A PNG or PDF is being drawn: those two wait, so a second press doesn't start a second one. */
  exporting?: ExportChoice
  /** The row it opens on, focused (ticket 0847): Picture, from the Progress bar's Fit a Frame and export a picture. */
  opensOn?: ExportChoice
  /** What the rows hold (ticket 1343), as ExportSection's: the Project panel's `settings` has no Frame to choose. */
  scope?: 'strip' | 'frame' | 'settings'
}>()

const emit = defineEmits<{
  fit: []
  'select-frame': []
  'select-piece-frame': []
  /** A Frame picked in the dropdown. */
  'pick-frame': [frame: FrameId]
  'export-png': [typedName?: string]
  'export-pdf': [typedName?: string]
  /** Motif file of the chosen Frame (ticket 1309). */
  'save-motif-file': [frame: FrameId]
  'export-project-file': []
  'save-maker-name': [name: string]
}>()

const { t } = useI18n()
const projectFile = controlAction('save-project-file')
/** Fit a Frame to the drawing needs something drawn. */
const nothingToFit = computed(() => fitToDrawing(props.project) === undefined)
/** The Frames to choose from, and the one the rows are of. */
const frames = computed(() => framesOf(props.project))
const chosen = computed(() => (props.frame && frameById(props.project, props.frame) ? props.frame : lastEditedFrameId(props.project)))
const chosenName = computed(() => frameLabel(t.value, frameById(props.project, chosen.value) ?? {}, frames.value.findIndex((each) => each.id === chosen.value)))
/** The Project of the one Frame chosen: what the rows count and save. */
const solo = computed(() => soloFrame(props.project, chosen.value))
</script>

<template>
  <ExportSection v-if="scope === 'settings'" scope="settings" :project="project" @save-maker-name="emit('save-maker-name', $event)" />
  <template v-else>
    <div v-if="frames.length > 1" class="export-rows__pick" data-testid="export-frame-pick">
      <span class="export-rows__pick-label">{{ t.frame.title }}</span>
      <MenuButton :label="chosenName" variant="secondary" align="end" data-testid="export-frame-button">
        <AppMenuItem v-for="(each, at) in frames" :key="each.id" :chosen="each.id === chosen" :data-testid="`export-frame-${each.id}`" @select="emit('pick-frame', frameIdOf(each))">
          <span data-user-text>{{ frameLabel(t, each, at) }}</span>
        </AppMenuItem>
      </MenuButton>
    </div>
    <ExportSection v-if="frameOf(project)" :scope="scope" :project="solo" :exporting="exporting" :opens-on="opensOn" @export-png="emit('export-png', $event)" @export-pdf="emit('export-pdf', $event)" @save-motif-file="emit('save-motif-file', chosen)" @export-project-file="emit('export-project-file')" @save-maker-name="emit('save-maker-name', $event)" />
    <template v-else>
      <!-- With no Frame the Project file is the one export there is, so it leads as the one accent button (ticket 1373). -->
      <div v-if="scope === 'strip'" class="export-rows__file">
        <AppButton variant="primary" :icon="projectFile.icon" :label="projectFile.name(t)" :tooltip="{ body: t.frame.exportProjectBody }" :aria-label="`${projectFile.name(t)}, ${t.frame.exportProjectBody}`" data-testid="export-project-file" @click="emit('export-project-file')">{{ projectFile.name(t) }}</AppButton>
      </div>
      <p class="export-rows__line" data-testid="export-needs-frame">{{ t.frame.exportNeedsFrame }}</p>
      <!-- The one-tap way first once something is drawn (ticket 0944); `frame`, as `fit` is the zoom's. -->
      <PanelItem v-if="!nothingToFit" icon="frame" stays data-testid="export-fit" :name="t.frame.fitAFrame" :body="t.tooltips.fitToDrawing" @select="emit('fit')">{{ t.frame.fitAFrame }}</PanelItem>
      <PanelItem icon="select" data-testid="export-select-frame" :name="t.frame.selectAFrame" :body="t.frame.selectFrameHint" @select="emit('select-frame')">{{ t.frame.selectAFrame }}</PanelItem>
      <PanelItem icon="piece" data-testid="export-select-piece-frame" @select="emit('select-piece-frame')">{{ t.frame.selectAPieceFrame }}</PanelItem>
      <PanelItem v-if="nothingToFit" icon="frame" stays disabled :name="t.frame.fitAFrame" :disabled-body="t.frame.fitNothing" data-testid="export-fit">{{ t.frame.fitAFrame }}</PanelItem>
    </template>
  </template>
</template>

<style scoped>
/* The Frame dropdown over the rows (ticket 1222): its name at the start, the button at the end. */
.export-rows__pick {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-8);
  padding: var(--space-4) var(--space-10);
}

.export-rows__pick-label {
  font: var(--type-control);
  color: var(--ink);
}

.export-rows__file {
  display: flex;
  flex-direction: column;
  padding: var(--space-4) var(--space-10);
}

.export-rows__file :deep(.app-button) {
  width: 100%;
  justify-content: center;
}

.export-rows__line {
  margin: 0;
  padding: var(--space-4) var(--space-10);
  font: var(--type-meta-small);
  color: var(--muted);
}
</style>
