<script setup lang="ts">
import { computed } from 'vue'
import { fillBlanks } from '../../domain/fillBlanks'
import { MOTIFS_PER_TECHNIQUE, shelfSections, type Motif } from '../../domain/shelf'
import type { Weave } from '../../domain/weave'
import { useI18n } from '../../i18n/useI18n'
import PanelSection from '../shell/PanelSection.vue'
import AppNote from '../ui/AppNote.vue'
import MotifList from './MotifList.vue'

// The Shelf's sections, one a Technique (spec 1284; Shelf card): the open layer's first and open, the others folded, a
// full one saying so.
const props = defineProps<{
  /** Every Motif on the Shelf. */
  motifs: readonly Motif[]
  /** What a search found, in place of them all. */
  found?: readonly Motif[]
  openWeave?: Weave
  /** Each Motif's stored size by id (ticket 1319): the library page's tags tell it; the Menu's Shelf gives none. */
  bytes?: ReadonlyMap<string, number>
  /** Add as Frame is offered, and why it is off (see MotifTag). */
  addFrame?: { off?: string }
}>()
const emit = defineEmits<{ paste: [id: string]; remove: [id: string]; saveFile: [id: string]; makeProject: [id: string]; addFrame: [id: string]; rename: [id: string, name: string]; move: [id: string, to: number] }>()

const { t } = useI18n()
const sections = computed(() =>
  shelfSections(props.found ?? props.motifs, props.openWeave?.technique).map((section) => ({
    ...section,
    count: props.motifs.filter((motif) => motif.technique === section.technique).length,
  })),
)
const openFirst = computed(() => sections.value.find((section) => section.technique === props.openWeave?.technique)?.technique ?? sections.value[0]?.technique)
</script>

<template>
  <div v-if="motifs.length === 0" class="shelf-list__empty" data-testid="shelf-empty">
    <p class="shelf-list__empty-title">{{ t.projects.noMotifsTitle }}</p>
    <p class="shelf-list__empty-body">{{ t.projects.noMotifsBody }}</p>
  </div>
  <div v-else class="shelf-list">
    <PanelSection
      v-for="section in sections"
      :id="`shelf:${section.technique}`"
      :key="`${section.technique}:${section.technique === openFirst}`"
      :label="t.techniques[section.technique]!"
      :summary="`${section.count} / ${MOTIFS_PER_TECHNIQUE}`"
      keep-summary
      closed-first
      :starts-open="section.technique === openFirst"
      :held-open="!!found"
      :data-testid="`shelf-section-${section.technique}`"
    >
      <AppNote v-if="section.count >= MOTIFS_PER_TECHNIQUE" class="shelf-list__full" data-testid="shelf-full">{{ fillBlanks(t.projects.sectionFull, { technique: t.techniques[section.technique]! }) }}</AppNote>
      <MotifList
        :motifs="section.motifs"
        :still="!!found"
        :bytes="bytes"
        :add-frame="addFrame"
        @paste="emit('paste', $event)"
        @remove="emit('remove', $event)"
        @save-file="emit('saveFile', $event)"
        @make-project="emit('makeProject', $event)"
        @add-frame="emit('addFrame', $event)"
        @rename="(id, name) => emit('rename', id, name)"
        @move="(id, to) => emit('move', id, to)"
      />
    </PanelSection>
  </div>
</template>

<style scoped>
.shelf-list {
  padding-left: var(--space-8);
}

.shelf-list__full {
  padding: 0 var(--space-10) var(--space-4);
}

.shelf-list__empty {
  padding: var(--space-16) var(--space-10);
  text-align: center;
}

.shelf-list__empty-title {
  margin: 0;
  font: var(--type-control);
  color: var(--ink);
}

.shelf-list__empty-body {
  margin: var(--space-4) 0 0;
  font: var(--type-small);
  color: var(--muted);
}
</style>
