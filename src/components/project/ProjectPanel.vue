<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import type { FrameId, Layer } from '../../domain/grid'
import { frameOf } from '../../domain/layerRecord'
import type { Background, Project } from '../../domain/project'
import type { Technique } from '../../domain/weave'
import type { ImageRejection } from '../../domain/imageConversion'
import type { OpacityStep } from '../../domain/referenceImage'
import { controlAction } from '../../composables/shell/controlRegistry'
import { useI18n } from '../../i18n/useI18n'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import { colorsInScope } from '../../domain/replaceColor'
import { useReplaceColor } from '../../composables/palette/useReplaceColorFlow'
import ReplaceColorTable from '../palette/ReplaceColorTable.vue'
import ExportRows from '../canvas/ExportRows.vue'
import ProjectFrames from './ProjectFrames.vue'
import PanelItem from '../shell/PanelItem.vue'
import PanelSection from '../shell/PanelSection.vue'
import LayerSettings from './LayerSettings.vue'
import ProjectHead from './ProjectHead.vue'
import type { SinceFile } from '../../domain/beadsSinceFile'
import ReferenceImageSection from './ReferenceImageSection.vue'
import { layerSettingsOf, layerSummary } from './layerSettingsOf'

const props = defineProps<{
  project: Project
  saveFailed: boolean
  unsaved: boolean
  /** In another tab: the save state says nothing here is saved. */
  openElsewhere?: boolean
  /** `preparing` while a picture is made ready, `refusal` why the last file was not taken, `notSaved` when the
   * device doesn't keep it. */
  reference?: { thumbnail?: string; preparing: boolean; refusal?: ImageRejection; notSaved: boolean }
  /** The Project's Linked file's name, else its last saved file's; none before its first. */
  lastFileName?: string
  sinceFile?: SinceFile
  /** Only where the browser can link a file (ADR 0090). */
  canSaveAs?: boolean
}>()
const emit = defineEmits<{
  rename: [name: string]
  'set-technique': [layer: Layer, technique: Technique]
  'set-weave-setting': [layer: Layer, id: string, value: number]
  'set-background': [layer: Layer, background: Background]
  'replace-bead': [layer: Layer, beadId: string]
  'pick-reference-image': [file: File]
  'set-reference-opacity': [opacity: OpacityStep]
  'remove-reference-image': []
  save: []
  'save-project-file': [typedName?: string]
  'save-project-file-as': []
  fit: []
  'draw-frame': []
  'show-frame': [frame: FrameId]
  'export-frame': [frame: FrameId]
  'remove-frame': [frame: FrameId]
  'save-maker-name': [name: string]
  clear: []
  delete: []
}>()

const { t } = useI18n()
const backgrounds = useCanvasBackground(() => props.project)
const remove = controlAction('delete-project')
const clear = controlAction('clear-project')

/** Folded every time the panel opens and kept nowhere. */
const exportOpen = ref(false)
const exportRowsId = useId()
const replaceColor = useReplaceColor()
const colorsOpen = ref(false)
const colorsId = useId()
const colorCount = computed(() => colorsInScope(props.project, 'project').length)

const canvas = computed(() => layerSettingsOf(props.project, 'canvas'))
/** With a Frame on the Canvas the header says it sets the Canvas outside it. */
const canvasLabel = computed(() => (frameOf(props.project) ? t.value.layerSettings.canvasOutsideFrame : t.value.panels.project.canvas))
const canvasSummary = computed(() => layerSummary(t.value, canvas.value))
</script>

<template>
  <div class="project-panel" data-testid="project-panel">
    <ProjectHead
      :project="project"
      :save-failed="saveFailed"
      :unsaved="unsaved"
      :reference-not-saved="reference?.notSaved"
      :open-elsewhere="openElsewhere"
      :since-file="sinceFile"
      :last-file-name="lastFileName"
      :can-save-as="canSaveAs"
      @rename="emit('rename', $event)"
      @save="emit('save')"
      @save-project-file="emit('save-project-file')"
      @save-project-file-as="emit('save-project-file-as')"
    />

    <ProjectFrames :project="project" @fit="emit('fit')" @select-frame="emit('draw-frame')" @show-frame="emit('show-frame', $event)" @export-frame="emit('export-frame', $event)" @remove-frame="emit('remove-frame', $event)" />

    <PanelSection id="project:canvas" :label="canvasLabel" :summary="canvasSummary">
      <LayerSettings
        v-bind="canvas"
        :background="backgrounds.shownOf('canvas').background"
        testid="canvas"
        @set-technique="emit('set-technique', 'canvas', $event)"
        @set-setting="(id, value) => emit('set-weave-setting', 'canvas', id, value)"
        @pick-bead="emit('replace-bead', 'canvas', $event)"
        @set-background="emit('set-background', 'canvas', $event)"
      />
    </PanelSection>

    <ReferenceImageSection
      :image="project.referenceImage"
      :thumbnail="reference?.thumbnail"
      :preparing="reference?.preparing"
      :refusal="reference?.refusal"
      @pick="emit('pick-reference-image', $event)"
      @set-opacity="emit('set-reference-opacity', $event)"
      @remove="emit('remove-reference-image')"
    />

    <div class="project-panel__rows" data-testid="project-rows">
      <template v-if="replaceColor && colorCount > 0">
        <PanelItem icon="palette" :value="String(colorCount)" :expanded="colorsOpen" :aria-controls="colorsId" data-testid="project-colors-used" @select="colorsOpen = !colorsOpen">{{ t.colorsUsed.heading }}</PanelItem>
        <div v-if="colorsOpen" :id="colorsId" role="group" :aria-label="t.colorsUsed.heading">
          <ReplaceColorTable :project="project" />
        </div>
      </template>
      <PanelItem icon="settings" :expanded="exportOpen" :aria-controls="exportRowsId" data-testid="project-export" @select="exportOpen = !exportOpen">{{ t.frame.exportSettings }}</PanelItem>
      <div v-if="exportOpen" :id="exportRowsId" class="project-panel__export" role="group" :aria-label="t.frame.exportSettings" data-testid="project-export-rows">
        <ExportRows scope="settings" :project="project" @save-maker-name="emit('save-maker-name', $event)" />
      </div>
      <PanelItem icon="erase" danger data-testid="project-clear" @select="emit('clear')">{{ clear.name(t) }}</PanelItem>
      <PanelItem icon="delete" danger data-testid="project-delete" @select="emit('delete')">{{ remove.name(t) }}</PanelItem>
    </div>
  </div>
</template>

<style scoped>
.project-panel {
  display: flex;
  flex-direction: column;
  color: var(--ink);
}

/* The Canvas section follows the Frames' wrapper, so it draws the rule between sections itself. */
.project-frames + :deep(.panel-section) {
  margin-top: var(--space-4);
  padding-top: var(--space-4);
  border-top: 1px solid var(--line-soft);
}

.project-panel__rows {
  margin-top: var(--space-4);
  padding-top: var(--space-4);
  border-top: 1px solid var(--line-soft);
}

.project-panel__export {
  display: flex;
  flex-direction: column;
}

.project-panel > :deep(.panel-section:first-of-type) {
  margin-top: var(--space-4);
}
</style>
