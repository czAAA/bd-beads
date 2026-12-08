<script setup lang="ts">
import { computed, ref } from 'vue'
import { findBead } from '../../domain/beads'
import { formatByteSize } from '../../domain/byteSize'
import { fillBlanks } from '../../domain/fillBlanks'
import { groupThousands } from '../../domain/formatNumber'
import { pluralForm } from '../../i18n/plural'
import { motifSize, type Motif } from '../../domain/shelf'
import { ownLength } from '../../composables/ui/cssZoom'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { weaveBeadLine } from '../../i18n/weaveBeadLine'
import { useI18n } from '../../i18n/useI18n'
import MotifTag from './MotifTag.vue'

// One Technique's Motifs on the Shelf (spec 1284; Shelf card), moved by their arrows or by dragging a tag's handle: the
// held tag follows the pointer and the others make room.
const props = defineProps<{
  motifs: readonly Motif[]
  /** A search's filtered list: no order to change. */
  still?: boolean
  /** Each Motif's stored size by id (ticket 1319); tags tell it when given. */
  bytes?: ReadonlyMap<string, number>
  /** Add as Frame is offered, and why it is off (see MotifTag). */
  addFrame?: { off?: string }
}>()
const emit = defineEmits<{ paste: [id: string]; remove: [id: string]; saveFile: [id: string]; makeProject: [id: string]; addFrame: [id: string]; rename: [id: string, name: string]; move: [id: string, to: number] }>()

const { t, locale } = useI18n()
const dayFormat = computed(() => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short' }))

const weaveLine = (motif: Motif) => weaveBeadLine(t.value, motif.technique, motif.bead ?? findBead(motif.beadId))

function line(motif: Motif): string {
  const { rows, columns } = motifSize(motif)
  return fillBlanks(t.value.projects.motifSizeSaved, { width: columns, height: rows, date: dayFormat.value.format(new Date(motif.addedAt)) })
}

/** "12 beads · added Nov 12 · 3.1 KB": a tag's last line (ticket 1319), only where the sizes are known. */
function factsLine(motif: Motif): string | undefined {
  if (!props.bytes) return undefined
  const size = formatByteSize(props.bytes.get(motif.id) ?? 0, locale.value)
  const count = motif.cells.length
  return fillBlanks(pluralForm(locale.value, count, t.value.projects.motifFacts), { date: dayFormat.value.format(new Date(motif.addedAt)), size }, { count: groupThousands(count, locale.value) })
}

/** The tag held by its handle: where it was, where it would go, how far the pointer has come and a place's height. */
const held = ref<{ id: string; from: number; to: number; offset: number; step: number; startY: number }>()
const list = ref<HTMLElement>()

function grab(event: PointerEvent, id: string, from: number) {
  const item = (event.currentTarget as HTMLElement).closest('li')
  if (!item || event.button > 0) return
  const next = item.nextElementSibling ?? item.previousElementSibling
  const step = next instanceof HTMLElement ? Math.abs(next.offsetTop - item.offsetTop) : item.offsetHeight
  const handle = event.currentTarget as HTMLElement
  handle.setPointerCapture?.(event.pointerId)
  event.preventDefault()
  held.value = { id, from, to: from, offset: 0, step: step || 1, startY: event.clientY }
}

function drag(event: PointerEvent) {
  const holding = held.value
  if (!holding || !list.value) return
  const offset = ownLength(list.value, event.clientY - holding.startY)
  const to = Math.max(0, Math.min(props.motifs.length - 1, holding.from + Math.round(offset / holding.step)))
  held.value = { ...holding, offset, to }
}

function drop() {
  const holding = held.value
  held.value = undefined
  if (holding && holding.to !== holding.from) emit('move', holding.id, holding.to)
}

/** How far a tag stands from its place while one is held. */
function shift(id: string, at: number): string | undefined {
  const holding = held.value
  if (!holding) return undefined
  if (id === holding.id) return `translateY(${holding.offset}px)`
  const by = at > holding.from && at <= holding.to ? -1 : at < holding.from && at >= holding.to ? 1 : 0
  return by ? `translateY(${by * holding.step}px)` : undefined
}

// Escape lets the tag go back; a press elsewhere can't happen while a pointer holds it.
useOverlayLayer({ isOpen: () => !!held.value, root: () => list.value, close: () => (held.value = undefined) })
</script>

<template>
  <ul ref="list" class="motif-list" @pointermove="drag" @pointerup="drop" @pointercancel="held = undefined">
    <li v-for="(motif, at) in motifs" :key="motif.id" class="motif-list__item" :class="{ 'motif-list__item--held': held?.id === motif.id }" :style="{ transform: shift(motif.id, at) }" data-testid="motif-item">
      <MotifTag
        :motif="motif"
        :weave-line="weaveLine(motif)"
        :line="line(motif)"
        :facts-line="factsLine(motif)"
        :first="at === 0"
        :last="at === motifs.length - 1"
        :still="still"
        :add-frame="addFrame"
        @paste="emit('paste', motif.id)"
        @remove="emit('remove', motif.id)"
        @save-file="emit('saveFile', motif.id)"
        @make-project="emit('makeProject', motif.id)"
        @add-frame="emit('addFrame', motif.id)"
        @rename="emit('rename', motif.id, $event)"
        @step="emit('move', motif.id, at + $event)"
        @grab="grab($event, motif.id, at)"
      />
    </li>
  </ul>
</template>

<style scoped>
.motif-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.motif-list__item {
  transition: transform var(--duration-fast) var(--ease-standard);
}

.motif-list__item--held {
  position: relative;
  z-index: 1;
  transition: none;
}

.motif-list__item--held :deep(.paper-tag) {
  --paper-tag-edge-color: var(--accent);
}
</style>
