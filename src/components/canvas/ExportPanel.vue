<script setup lang="ts">
import { seenSelectionSize } from '../../domain/selection'
import { computed, shallowRef } from 'vue'
import ExportRows from './ExportRows.vue'
import CutText from '../ui/CutText.vue'
import type { Project } from '../../domain/project'
import type { FrameId } from '../../domain/grid'
import type { Selection } from '../../domain/selection'
import { useI18n } from '../../i18n/useI18n'
import { fillBlanks } from '../../domain/fillBlanks'
import { projectNameOf } from '../../domain/layerRecord'
import { loadPrintCode, type PrintCode } from '../../rendering/loadPrintCode'
import type { ExportChoice } from '../../composables/shell/openPanel'

const props = defineProps<{
  project: Project
  /** The one picked, else the Last edited Frame. */
  frame?: FrameId
  /** Exports this Selection alone; absent, the Project's Frame. */
  selection?: Selection
  /** PNG and PDF wait while one is being drawn, so a second press doesn't start a second one. */
  exporting?: ExportChoice
  /** Focused as the panel opens. */
  opensOn?: ExportChoice
  /** `strip`: the strip's Export button's panel, which also exports the Project file; else the Frame's. */
  scope?: 'strip' | 'frame'
}>()

const emit = defineEmits<{
  fit: []
  'select-frame': []
  'select-piece-frame': []
  'pick-frame': [frame: FrameId]
  /** `part` is a Selection's Project to export in the open one's place. */
  'export-png': [typedName?: string, part?: Project]
  'export-pdf': [typedName?: string, part?: Project]
  'save-motif-file': [frame?: FrameId]
  'export-project-file': []
  'save-maker-name': [name: string]
}>()

const { t } = useI18n()
/** Lays the Selection as a Project of its own (selectionPart), and works out the rows' estimate. */
const printCode = shallowRef<PrintCode>()
loadPrintCode().then(
  (code) => (printCode.value = code),
  () => undefined,
)
/** None while a Selection's Project is not yet worked out, which leaves the rows out. */
const shown = computed(() => (props.selection ? printCode.value?.selectionPart(props.project, props.selection, t.value.frame.partFileName) : props.project))
const onPng = (typedName?: string) => (props.selection ? emit('export-png', typedName, shown.value) : emit('export-png', typedName))
const onPdf = (typedName?: string) => (props.selection ? emit('export-pdf', typedName, shown.value) : emit('export-pdf', typedName))
const title = computed(() => (props.selection ? fillBlanks(t.value.frame.exportingSelection, { ...seenSelectionSize(props.project, props.selection) }) : undefined))
</script>

<template>
  <div class="export-panel" role="group" :aria-label="t.panels.project.exportHeading" data-testid="export-panel">
    <div class="export-panel__title">
      <span v-if="title" class="export-panel__label" data-testid="export-panel-scope">{{ title }}</span>
      <span v-else class="export-panel__label">
        <span>{{ t.panels.project.exportHeading }}</span>
        <!-- The strip may show no name (under 1024px). -->
        <span class="export-panel__project"><span>·</span><CutText :text="projectNameOf(project)" data-testid="export-panel-project" /></span>
      </span>
    </div>
    <ExportRows v-if="shown" :project="shown" :frame="selection ? undefined : frame" :exporting="exporting" :opens-on="opensOn" :scope="selection ? 'frame' : scope" @fit="emit('fit')" @select-frame="emit('select-frame')" @select-piece-frame="emit('select-piece-frame')" @pick-frame="emit('pick-frame', $event)" @export-png="onPng" @export-pdf="onPdf" @save-motif-file="emit('save-motif-file', $event)" @export-project-file="emit('export-project-file')" @save-maker-name="emit('save-maker-name', $event)" />
  </div>
</template>

<style scoped>
.export-panel {
  display: flex;
  flex-direction: column;
  color: var(--ink);
}

.export-panel__title {
  display: flex;
  align-items: center;
  min-height: var(--panel-item-height);
  padding: var(--space-4) var(--space-10) 0;
}

.export-panel__label {
  display: flex;
  gap: var(--space-4);
  min-width: 0;
  font: var(--type-label);
  color: var(--muted);
  text-transform: lowercase;
}

.export-panel__project {
  display: none;
  gap: var(--space-4);
  min-width: 0;
  text-transform: none;
}

@container shell (max-width: 1023px) {
  .export-panel__project {
    display: flex;
  }
}
</style>
