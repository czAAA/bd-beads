<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { formatByteSize } from '../../domain/byteSize'
import { fillBlanks } from '../../domain/fillBlanks'
import { deletedBytes, deletedId, daysLeft, deletedName, type DeletedItem } from '../../domain/recentlyDeleted'
import { decodeProject } from '../../domain/projectEncoding'
import type { EncodedProject } from '../../domain/projectEncoding'
import { gated } from '../../domain/sealedProject'
import { normalizeProject } from '../../domain/storedProject'
import { pluralForm } from '../../i18n/plural'
import { spanWords } from '../../i18n/spanWords'
import { useI18n } from '../../i18n/useI18n'
import { motifPixels } from '../../rendering/motifThumbnail'
import AppButton from '../ui/AppButton.vue'
import ProjectThumbnail from './ProjectThumbnail.vue'

// One row of Recently deleted (ticket 1318; ProjectsLibrary card): a small picture, the name, "Project" or "Motif", how
// long ago and how many days are left, the size; Restore and Delete now. A Project is decoded only to draw its picture,
// and never one over the size gate.
const props = defineProps<{ item: DeletedItem }>()
const emit = defineEmits<{ restore: []; deleteNow: [] }>()

const { t, locale } = useI18n()
const id = computed(() => deletedId(props.item))
const name = computed(() => deletedName(props.item))
const kind = computed(() => (props.item.kind === 'project' ? t.value.projects.deletedProjectKind : t.value.projects.deletedMotifKind))
const ago = computed(() => {
  const now = Date.now()
  const days = daysLeft(props.item, now)
  const time = spanWords(Math.max(0, now - props.item.deletedAt), locale.value)
  return fillBlanks(pluralForm(locale.value, days, t.value.projects.deletedAgo), { time }, { count: days })
})
const size = computed(() => formatByteSize(deletedBytes(props.item), locale.value))

const picture = computed(() => {
  const { item } = props
  if (item.kind !== 'project' || gated(item.project)) return undefined
  try {
    return normalizeProject(decodeProject(JSON.parse(item.project.stored) as EncodedProject))
  } catch {
    return undefined // A Project that can't be read shows no picture; Restore tells.
  }
})

/** Pixels on a Motif picture's longer side: its well at twice the density. */
const DRAWN_SIZE = 96
const canvas = ref<HTMLCanvasElement>()
function draw() {
  const { item } = props
  const context = canvas.value?.getContext('2d')
  if (!canvas.value || !context || item.kind !== 'motif') return
  const image = motifPixels(item.motif, DRAWN_SIZE)
  canvas.value.width = image.width
  canvas.value.height = image.height
  context.putImageData(new ImageData(image.data as Uint8ClampedArray<ArrayBuffer>, image.width, image.height), 0, 0)
}
onMounted(draw)
watch(() => props.item, draw)
</script>

<template>
  <li class="deleted-row" data-testid="deleted-row">
    <span class="deleted-row__well" aria-hidden="true">
      <ProjectThumbnail v-if="picture" :project="picture" well />
      <canvas v-else-if="item.kind === 'motif'" ref="canvas" />
    </span>
    <span class="deleted-row__main">
      <span class="deleted-row__name" data-user-text>{{ name }}</span>
      <span class="deleted-row__line" data-testid="deleted-kind">{{ kind }}</span>
    </span>
    <span class="deleted-row__line deleted-row__ago" data-testid="deleted-ago">{{ ago }}</span>
    <span class="deleted-row__line deleted-row__size" data-testid="deleted-size">{{ size }}</span>
    <span class="deleted-row__actions">
      <AppButton variant="text" :data-testid="`restore-deleted-${id}`" @click="emit('restore')">{{ t.projects.deletedRestore }}</AppButton>
      <AppButton class="deleted-row__delete" variant="text" icon="delete" :data-testid="`delete-now-${id}`" @click="emit('deleteNow')">{{ t.projects.deletedDeleteNow }}</AppButton>
    </span>
  </li>
</template>

<style scoped>
.deleted-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4) var(--space-12);
  box-sizing: border-box;
  padding: var(--space-6) var(--space-8);
  background: var(--elevated);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-lg);
}

.deleted-row__well {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--library-row-picture-narrow-width);
  height: var(--library-row-picture-narrow-height);
  overflow: hidden;
  background: var(--board);
  border-radius: var(--radius-sm);
}

.deleted-row__well canvas {
  max-width: 100%;
  max-height: 100%;
  image-rendering: pixelated;
}

.deleted-row__main {
  display: flex;
  flex: 1 1 var(--library-row-main-width);
  flex-direction: column;
  min-width: 0;
}

.deleted-row__name {
  overflow: hidden;
  font: var(--type-title);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.deleted-row__line {
  font: var(--type-meta-small);
  color: var(--muted);
}

.deleted-row__size {
  min-width: var(--library-row-size-width);
  text-align: right;
}

.deleted-row__actions {
  display: flex;
  flex: 0 1 auto;
  flex-wrap: wrap;
  min-width: 0;
  gap: var(--space-4);
  margin-left: auto;
}

.deleted-row__delete {
  color: var(--danger);
}
</style>
