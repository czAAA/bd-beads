<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { MAX_PROJECT_NAME, normalizeProjectName } from '../../domain/projectName'
import type { Motif } from '../../domain/shelf'
import { useI18n } from '../../i18n/useI18n'
import { motifPixels } from '../../rendering/motifThumbnail'
import IconButton from '../ui/IconButton.vue'
import EditableLine from './EditableLine.vue'
import PaperTag from './PaperTag.vue'

// A Motif's tag on the Shelf (spec 1284; Shelf card): Move up, the drag handle and Move down; the picture; the name with
// its pencil over "{technique} · {bead}" and its size and day; Delete.
const props = defineProps<{
  motif: Motif
  /** "Peyote · Miyuki Delica". */
  weaveLine: string
  /** "24 × 14 beads · saved Nov 12". */
  line: string
  /** "12 beads · added Nov 12 · 3.1 KB" (ticket 1319): the last line, where the library page knows the sizes. */
  factsLine?: string
  first: boolean
  last: boolean
  /** No order to change: a filtered list. */
  still?: boolean
  /** Add as Frame is offered (a Project is open); `off` is why it is disabled, none when it works. */
  addFrame?: { off?: string }
}>()
const emit = defineEmits<{
  paste: []
  remove: []
  saveFile: []
  makeProject: []
  addFrame: []
  rename: [name: string]
  /** Move up (-1) or down (1). */
  step: [by: -1 | 1]
  /** The handle pressed: the list drags the tag. */
  grab: [event: PointerEvent]
}>()

const { t } = useI18n()
const pressLabel = computed(() => [props.motif.name, props.weaveLine, props.line, props.factsLine].filter(Boolean).join(' '))

/** Pixels on the picture's longer side: `--motif-tag-picture` at twice the density. */
const DRAWN_SIZE = 112
const canvas = ref<HTMLCanvasElement>()
function draw() {
  const context = canvas.value?.getContext('2d')
  if (!canvas.value || !context) return
  const image = motifPixels(props.motif, DRAWN_SIZE)
  canvas.value.width = image.width
  canvas.value.height = image.height
  context.putImageData(new ImageData(image.data as Uint8ClampedArray<ArrayBuffer>, image.width, image.height), 0, 0)
}
onMounted(draw)
watch(() => props.motif.cells, draw)

function onArrow(event: KeyboardEvent) {
  const by = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : undefined
  if (!by || props.still) return
  event.preventDefault()
  emit('step', by)
}
</script>

<template>
  <PaperTag class="motif-tag" :label="pressLabel" :press-testid="`paste-motif-${motif.id}`" @press="emit('paste')">
    <span class="motif-tag__order">
      <IconButton class="motif-tag__move" variant="plain" icon="arrow-up" :label="`${t.projects.motifUp}: ${motif.name}`" tooltip :disabled="first || still" :disabled-body="still ? t.projects.motifOrderSearching : t.projects.motifAlreadyFirst" :data-testid="`motif-up-${motif.id}`" @click="emit('step', -1)" />
      <IconButton class="motif-tag__move motif-tag__handle" variant="plain" :label="`${t.projects.motifDrag}: ${motif.name}`" tooltip :disabled="still" :disabled-body="t.projects.motifOrderSearching" :data-testid="`motif-drag-${motif.id}`" @pointerdown="still || emit('grab', $event)" @keydown="onArrow">
        <span class="motif-tag__pill" aria-hidden="true" />
      </IconButton>
      <IconButton class="motif-tag__move" variant="plain" icon="arrow-down" :label="`${t.projects.motifDown}: ${motif.name}`" tooltip :disabled="last || still" :disabled-body="still ? t.projects.motifOrderSearching : t.projects.motifAlreadyLast" :data-testid="`motif-down-${motif.id}`" @click="emit('step', 1)" />
    </span>
    <span class="motif-tag__picture" aria-hidden="true"><canvas ref="canvas" /></span>
    <div class="motif-tag__facts">
      <EditableLine
        class="motif-tag__name"
        unlabelled
        small
        :label="t.panels.project.nameLabel"
        :value="motif.name"
        :edit-label="`${t.projects.motifRename}: ${motif.name}`"
        :maxlength="MAX_PROJECT_NAME"
        :normalize="normalizeProjectName"
        :testid="`rename-motif-${motif.id}`"
        @save="emit('rename', $event)"
      />
      <span class="motif-tag__line" data-testid="motif-weave">{{ weaveLine }}</span>
      <span class="motif-tag__foot">
        <span class="motif-tag__lines">
          <span class="motif-tag__line" data-testid="motif-line">{{ line }}</span>
          <span v-if="factsLine" class="motif-tag__line" data-testid="motif-facts">{{ factsLine }}</span>
        </span>
        <span class="motif-tag__actions">
          <IconButton variant="plain" icon="plus" :label="`${t.projects.makeProject}: ${motif.name}`" tooltip :data-testid="`make-project-${motif.id}`" @click="emit('makeProject')" />
          <IconButton variant="plain" icon="copy" :label="`${t.projects.copyMotif}: ${motif.name}`" tooltip :data-testid="`copy-motif-${motif.id}`" @click="emit('paste')" />
          <IconButton v-if="addFrame" variant="plain" icon="frame" :label="`${t.projects.addMotifAsFrame}: ${motif.name}`" tooltip :disabled="!!addFrame.off" :disabled-body="addFrame.off" :data-testid="`add-motif-frame-${motif.id}`" @click="emit('addFrame')" />
          <IconButton variant="plain" icon="save" :label="`${t.projects.saveMotifFile}: ${motif.name}`" tooltip :data-testid="`save-motif-${motif.id}`" @click="emit('saveFile')" />
          <IconButton class="motif-tag__delete" variant="plain" icon="delete" :label="`${t.projects.motifDelete}: ${motif.name}`" tooltip :data-testid="`remove-motif-${motif.id}`" @click="emit('remove')" />
        </span>
      </span>
    </div>
  </PaperTag>
</template>

<style scoped>
.motif-tag {
  gap: var(--space-8);
  min-height: var(--motif-tag-min-height);
  padding: var(--space-2) var(--space-8) var(--space-2) 0;
}

.motif-tag__order {
  position: relative;
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: stretch;
  width: var(--touch-target);
}

.motif-tag__order :deep(.motif-tag__move),
.motif-tag__move {
  width: 100%;
  height: var(--motif-tag-move-height);
}

.motif-tag__order :deep(.motif-tag__handle) {
  display: grid;
  place-items: center;
  cursor: grab;
  touch-action: none;
}

.motif-tag__order :deep(.motif-tag__handle[aria-disabled='true']) {
  cursor: default;
  opacity: var(--swatch-faded-opacity);
}

.motif-tag__pill {
  width: var(--area-move-grip);
  height: var(--space-4);
  background: var(--muted);
  border-radius: var(--radius-full);
}

.motif-tag__picture {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--motif-tag-picture);
  height: var(--motif-tag-picture);
  pointer-events: none;
}

.motif-tag__picture canvas {
  max-width: 100%;
  max-height: 100%;
  image-rendering: pixelated;
}

.motif-tag__facts {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  pointer-events: none;
}

.motif-tag__facts :deep(:is(button, input, form, .app-tooltip)) {
  pointer-events: auto;
}

.motif-tag__name {
  min-height: 0;
  padding-right: var(--paper-tag-cut);
}

.motif-tag__line {
  font: var(--type-meta-small);
  color: var(--muted);
}

.motif-tag__lines {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.motif-tag__foot {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-4);
}

.motif-tag__actions {
  display: flex;
  flex: none;
}

.motif-tag__foot :deep(button.motif-tag__delete) {
  color: var(--danger);
}
</style>
