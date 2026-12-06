<script setup lang="ts">
import { computed, ref, toRaw, watch } from 'vue'
import { controlAction } from '../../composables/shell/controlRegistry'
import { useIdlePieces } from '../../composables/canvas/idlePieces'
import type { Project } from '../../domain/project'
import { inSavedOrder, lastSaved, shownFrameSize, summarizeProject } from '../../domain/projectLibrary'
import { piecesOf } from '../../domain/pieces'
import { beadsOver, SIZE_GATE_BEADS, tooManyToWalk } from '../../domain/openingLimits'
import type { SealedProject } from '../../domain/sealedProject'
import { beadOfLayer, heldWeave, layerOf, projectNameOf, firstFrameId, openLayerOf } from '../../domain/layerRecord'
import { weaveBeadLine } from '../../i18n/weaveBeadLine'
import type { Motif } from '../../domain/shelf'
import { SHELF_SECTION_ID } from '../../composables/project/useShelfFlow'
import { plural } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import ProjectImport from '../import/ProjectImport.vue'
import PanelItem from '../shell/PanelItem.vue'
import PanelSection from '../shell/PanelSection.vue'
import TextField from '../ui/form/TextField.vue'
import ProjectTag from './ProjectTag.vue'
import ShelfList from './ShelfList.vue'
import { fillBlanks } from '../../domain/fillBlanks'

// The Projects library, a subpanel of the Menu (ticket 0553; MenuPanel and Shelf cards): Import, Export all, Delete all,
// a search over both lists, then Projects newest first (145) and the Shelf of Motifs (spec 1284). A sealed Project
// (0716) is never decoded: its bead count stands in for the size, its Tooltip has both dates.
const props = withDefaults(
  defineProps<{
    projects: Project[]
    /** The Projects kept in their stored form (ticket 0716), listed among the rest by last save. */
    sealed?: SealedProject[]
    activeProjectId?: string
    /** Whether it offers Delete all Projects (the editor's library; ticket 0984), under Save all, away from the list. */
    deletesAll?: boolean
    /** The Shelf's Motifs (spec 1284). */
    shelf?: readonly Motif[]
    /** Opened by the Shelf button (ticket 1293): scrolled to the Shelf. */
    atShelf?: boolean
  }>(),
  { sealed: () => [], activeProjectId: undefined, deletesAll: false, shelf: () => [], atShelf: false },
)

const emit = defineEmits<{
  select: [id: string]
  remove: [id: string]
  /** The Projects a file held, ready to be saved. */
  import: [projects: Project[], pictures: ReadonlyMap<string, Blob>, shelf: readonly Motif[], motifFile: boolean]
  rename: [id: string, name: string]
  pasteMotif: [id: string]
  removeMotif: [id: string]
  saveMotifFile: [id: string]
  makeProject: [id: string]
  saveProjectFile: [id: string]
  saveShelf: []
  renameMotif: [id: string, name: string]
  moveMotif: [id: string, to: number]
  /** The Shelf `atShelf` asked for is in sight: asked once. */
  shelfShown: []
  exportAll: []
  deleteAll: []
}>()

const { t, locale } = useI18n()
/** This shell's idle Piece walks (ticket 0797). */
const piecesWhenIdle = useIdlePieces()
const exportAll = controlAction('export-all')
const deleteAll = controlAction('delete-all-projects')

/** Every row: the Projects in the order they arrive, each sealed one put in by last save. */
const rows = computed(() => {
  const merged: (Project | SealedProject)[] = [...props.projects]
  for (const kept of inSavedOrder([...props.sealed])) {
    const at = merged.findIndex((other) => inSavedOrder([other, kept])[0] === kept)
    merged.splice(at === -1 ? merged.length : at, 0, kept)
  }
  return merged
})
const isSealed = (entry: Project | SealedProject): entry is SealedProject => 'stored' in entry
const count = computed(() => props.projects.length + props.sealed.length)

/** A Project's Pieces: counted at once on an ordinary layer; on one too big to walk (ticket 0716) counted in idle time,
 * undefined until then, and never past the size gate. */
function piecesNow(shown: Project): number | 'counting' | 'too big' {
  // The answers are kept per set of beads, so ask with the beads themselves, never a reactive copy of them.
  const project = toRaw(shown)
  const beads = layerOf(project, 'canvas').beads
  const weave = heldWeave(project, 'canvas')
  if (!tooManyToWalk(beads)) return piecesOf(beads, weave).length
  if (beadsOver(beads, SIZE_GATE_BEADS)) return 'too big'
  return piecesWhenIdle(`saved-projects:${project.id}`, beads, weave)?.length ?? 'counting'
}

/** What a row's Tooltip says of a Project's Pieces: the count, or what stands for it. */
const pieceFacts = computed(() =>
  new Map(
    props.projects.map((project) => {
      const pieces = piecesNow(project)
      if (pieces === 'counting') return [project.id, t.value.projects.countingPieces]
      if (pieces === 'too big') return [project.id, t.value.projects.tooBigToCount]
      return [project.id, plural(locale.value, pieces, t.value.projects.pieces)]
    }),
  ),
)

const query = ref('')
const searching = computed(() => query.value.trim() !== '')
const named = (name: string) => name.toLocaleLowerCase().includes(query.value.trim().toLocaleLowerCase())
const foundRows = computed(() => rows.value.filter((entry) => !searching.value || named(isSealed(entry) ? entry.name : projectNameOf(entry))))
const foundMotifs = computed(() => (searching.value ? props.shelf.filter((motif) => named(motif.name)) : undefined))
const nothingFound = computed(() => searching.value && foundRows.value.length === 0 && foundMotifs.value!.length === 0)

/** The open layer's Weave, whose Technique's section the Shelf opens first. */
const openWeave = computed(() => {
  const open = props.projects.find((project) => project.id === props.activeProjectId)
  return open && heldWeave(open, openLayerOf(open))
})

/** A tag's "{technique} · {bead}" of the Project's Canvas. */
const weaveLine = (project: Project) => weaveBeadLine(t.value, heldWeave(project, 'canvas').technique, beadOfLayer(project, 'canvas').bead)

/** A row's second line: "24 × 14 beads · saved Nov 12", then the maker's name when set. */
function projectLine(project: Project): string {
  const size = shownFrameSize(project, firstFrameId(project))
  return [size && fillBlanks(t.value.projects.rowSize, size), savedOn(project), project.makerName].filter(Boolean).join(' · ')
}

/** A sealed row's second line: "31 771 464 beads · saved Oct 30". */
function sealedLine(project: SealedProject): string {
  return `${plural(locale.value, project.beads, t.value.projects.beads)} · ${savedOn(project)}`
}

const dateFormat = computed(() => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', year: 'numeric' }))
const shortDateFormat = computed(() => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short' }))

/** A row's last save, short: "saved Oct 30". */
function savedOn(project: Project | SealedProject): string {
  return fillBlanks(t.value.projects.savedOn, { date: shortDateFormat.value.format(new Date(lastSaved(project))) })
}

/** A sealed row's dates in full, for its Tooltip: when it was made and last saved. */
function sealedDates(project: SealedProject): string {
  const date = (at: number) => dateFormat.value.format(new Date(at))
  return fillBlanks(t.value.projects.sealedDates, { created: date(project.createdAt), saved: date(project.savedAt ?? project.updatedAt) })
}

const shelfSection = ref<InstanceType<typeof PanelSection>>()
watch(
  [() => props.atShelf, shelfSection],
  ([asked, section]) => {
    if (!asked || !section) return
    // A frame later, once the tags above have their pictures and so their height.
    window.requestAnimationFrame?.(() => {
      ;(section.$el as HTMLElement).scrollIntoView?.({ block: 'nearest' })
      emit('shelfShown')
    })
  },
  { flush: 'post' },
)
</script>

<template>
  <div class="projects-library" data-testid="project-list">
    <div class="projects-library__import" data-testid="menu-import">
      <ProjectImport :projects="[...projects, ...sealed]" testid-prefix="menu-" value=".openbeads" @import="(imported, pictures, motifs, motifFile) => emit('import', imported, pictures, motifs, motifFile)" />
    </div>
    <PanelItem
      icon="export"
      value=".openbeads"
      :disabled="count === 0"
      :name="exportAll.name(t)"
      :disabled-body="t.projects.emptyTitle"
      stays
      data-testid="menu-export-all"
      @select="emit('exportAll')"
    >
      {{ exportAll.name(t) }}
    </PanelItem>
    <PanelItem
      v-if="deletesAll"
      icon="delete"
      danger
      :disabled="count === 0"
      :name="deleteAll.name(t)"
      :disabled-body="t.projects.emptyTitle"
      data-testid="menu-delete-all"
      @select="emit('deleteAll')"
    >
      {{ deleteAll.name(t) }}
    </PanelItem>
    <hr class="projects-library__rule" />

    <TextField v-model="query" class="projects-library__search" type="search" :placeholder="t.projects.shelfSearch" :aria-label="t.projects.shelfSearch" data-testid="library-search" />

    <p v-if="nothingFound" class="projects-library__nothing" role="status" data-testid="library-nothing">{{ fillBlanks(t.projects.nothingNamed, { query: query.trim() }) }}</p>
    <template v-else>
      <PanelSection v-if="!searching || foundRows.length > 0" id="library:projects" :label="t.projects.projectsSection" :summary="String(count)" :held-open="searching" data-testid="library-projects">
        <div v-if="count === 0" class="projects-library__empty" data-testid="project-list-empty">
          <p class="projects-library__empty-title">{{ t.projects.emptyTitle }}</p>
          <p class="projects-library__empty-body">{{ t.projects.emptyBody }}</p>
        </div>
        <ul v-else class="projects-library__list">
          <li v-for="entry in foundRows" :key="entry.id" data-testid="project-item">
            <ProjectTag
              v-if="isSealed(entry)"
              :id="entry.id"
              :name="entry.name"
              :line="sealedLine(entry)"
              :tip="sealedDates(entry)"
              :remove-label="`${t.projects.removeButton}: ${entry.name}`"
              @select="emit('select', entry.id)"
              @remove="emit('remove', entry.id)"
              @save-file="emit('saveProjectFile', entry.id)"
            />
            <ProjectTag
              v-else
              :id="entry.id"
              :name="projectNameOf(entry)"
              :project="entry"
              :weave-line="weaveLine(entry)"
              :line="projectLine(entry)"
              :tip="pieceFacts.get(entry.id)!"
              :remove-label="`${t.projects.removeButton}: ${summarizeProject(entry)}`"
              :active="entry.id === activeProjectId"
              @select="emit('select', entry.id)"
              @remove="emit('remove', entry.id)"
              @save-file="emit('saveProjectFile', entry.id)"
              @rename="emit('rename', entry.id, $event)"
            />
          </li>
        </ul>
      </PanelSection>
      <PanelSection v-if="!searching || foundMotifs!.length > 0" ref="shelfSection" :id="SHELF_SECTION_ID" :label="t.projects.shelfSection" :summary="String(shelf.length)" :held-open="searching" data-testid="library-shelf">
        <PanelItem icon="save" :disabled="shelf.length === 0" :name="t.projects.saveShelf" :disabled-body="t.projects.noMotifsTitle" stays data-testid="save-shelf" @select="emit('saveShelf')">{{ t.projects.saveShelf }}</PanelItem>
        <ShelfList
          :motifs="shelf"
          :found="foundMotifs"
          :open-weave="openWeave"
          @paste="emit('pasteMotif', $event)"
          @remove="emit('removeMotif', $event)"
          @save-file="emit('saveMotifFile', $event)"
          @make-project="emit('makeProject', $event)"
          @rename="(id, name) => emit('renameMotif', id, name)"
          @move="(id, to) => emit('moveMotif', id, to)"
        />
      </PanelSection>
    </template>
  </div>
</template>

<style scoped>
/* Open Project file is a file label (ProjectImport), dressed as one of the rows around it: the full width, its
 * `.openbeads` at the right edge like the Save row's, its result on a line of its own under it (ticket 0859). */
.projects-library__import {
  display: flex;
  flex-wrap: wrap;
}

.projects-library__import :deep(.app-tooltip) {
  display: flex;
  flex: 1 0 100%;
}

/* Its text from the rows' label column; an error's icon in their icon column. */
.projects-library__import :deep(.project-import__result),
.projects-library__import :deep(.project-import__error) {
  padding: var(--space-2) var(--space-10) var(--space-4) calc(var(--space-10) + 16px + var(--space-8));
  font: var(--type-small);
}

.projects-library__import :deep(.project-import__error) {
  gap: var(--space-8);
  padding-left: var(--space-10);
}

.projects-library__import :deep(.project-import__button) {
  display: flex;
  flex-wrap: wrap;
  width: 100%;
  box-sizing: border-box;
  height: auto;
  min-height: var(--panel-item-height);
  white-space: normal;
  padding: 0 var(--space-10);
  gap: var(--space-2) var(--space-8);
  border-radius: var(--radius-sm);
}

.projects-library__import :deep(.project-import__label) {
  min-width: min-content;
}

.projects-library__rule {
  margin: var(--space-4) 0;
  border: 0;
  border-top: 1px solid var(--line-soft);
}

.projects-library__search {
  margin: var(--space-4) 0;
}

.projects-library__nothing {
  margin: 0;
  padding: var(--space-16) var(--space-10);
  font: var(--type-small);
  color: var(--muted);
  text-align: center;
}

.projects-library__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.projects-library__empty {
  padding: var(--space-16) var(--space-10);
  text-align: center;
}

.projects-library__empty-title {
  margin: 0;
  font: var(--type-control);
  color: var(--ink);
}

.projects-library__empty-body {
  margin: var(--space-4) 0 0;
  font: var(--type-small);
  color: var(--muted);
}
</style>
