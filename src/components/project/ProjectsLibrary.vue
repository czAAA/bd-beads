<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { controlAction } from '../../composables/shell/controlRegistry'
import type { Project } from '../../domain/project'
import { isSealedRow, libraryRows } from '../../domain/projectLibrary'
import type { SealedProject } from '../../domain/sealedProject'
import { heldWeave, projectNameOf, openLayerOf } from '../../domain/layerRecord'
import type { Motif } from '../../domain/shelf'
import { SHELF_SECTION_ID } from '../../composables/project/useShelfFlow'
import { useI18n } from '../../i18n/useI18n'
import ProjectImport from '../import/ProjectImport.vue'
import PanelItem from '../shell/PanelItem.vue'
import PanelSection from '../shell/PanelSection.vue'
import TextField from '../ui/form/TextField.vue'
import ProjectTagList from './ProjectTagList.vue'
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
    /** Add as Frame on a Motif's tag: offered while a Project is open, `off` saying why it is disabled. */
    addFrame?: { off?: string }
  }>(),
  { sealed: () => [], activeProjectId: undefined, deletesAll: false, shelf: () => [], atShelf: false },
)

const emit = defineEmits<{
  select: [id: string]
  remove: [id: string]
  /** A file picked with Import file, for the app's one handler to read (ticket 1313). */
  importFile: [file: File]
  rename: [id: string, name: string]
  pasteMotif: [id: string]
  removeMotif: [id: string]
  saveMotifFile: [id: string]
  makeProject: [id: string]
  addMotifFrame: [id: string]
  saveProjectFile: [id: string]
  saveShelf: []
  renameMotif: [id: string, name: string]
  moveMotif: [id: string, to: number]
  /** The Shelf `atShelf` asked for is in sight: asked once. */
  shelfShown: []
  exportAll: []
  deleteAll: []
}>()

const { t } = useI18n()
const exportAll = controlAction('export-all')
const deleteAll = controlAction('delete-all-projects')

/** Every row: the Projects in the order they arrive, each sealed one put in by last save. */
const rows = computed(() => libraryRows(props.projects, props.sealed))
const count = computed(() => props.projects.length + props.sealed.length)

const query = ref('')
const searching = computed(() => query.value.trim() !== '')
const named = (name: string) => name.toLocaleLowerCase().includes(query.value.trim().toLocaleLowerCase())
const foundRows = computed(() => rows.value.filter((entry) => !searching.value || named(isSealedRow(entry) ? entry.name : projectNameOf(entry))))
const foundMotifs = computed(() => (searching.value ? props.shelf.filter((motif) => named(motif.name)) : undefined))
const nothingFound = computed(() => searching.value && foundRows.value.length === 0 && foundMotifs.value!.length === 0)

/** The open layer's Weave, whose Technique's section the Shelf opens first. */
const openWeave = computed(() => {
  const open = props.projects.find((project) => project.id === props.activeProjectId)
  return open && heldWeave(open, openLayerOf(open))
})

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
      <ProjectImport testid-prefix="menu-" value=".openbeads" @file="emit('importFile', $event)" />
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
        <ProjectTagList
          v-else
          :entries="foundRows"
          :active-project-id="activeProjectId"
          @select="emit('select', $event)"
          @remove="emit('remove', $event)"
          @save-project-file="emit('saveProjectFile', $event)"
          @rename="(id, name) => emit('rename', id, name)"
        />
      </PanelSection>
      <PanelSection v-if="!searching || foundMotifs!.length > 0" ref="shelfSection" :id="SHELF_SECTION_ID" :label="t.projects.shelfSection" :summary="String(shelf.length)" :held-open="searching" data-testid="library-shelf">
        <PanelItem icon="save" :disabled="shelf.length === 0" :name="t.projects.saveShelf" :disabled-body="t.projects.noMotifsTitle" stays data-testid="save-shelf" @select="emit('saveShelf')">{{ t.projects.saveShelf }}</PanelItem>
        <ShelfList
          :motifs="shelf"
          :found="foundMotifs"
          :open-weave="openWeave"
          :add-frame="addFrame"
          @paste="emit('pasteMotif', $event)"
          @remove="emit('removeMotif', $event)"
          @save-file="emit('saveMotifFile', $event)"
          @make-project="emit('makeProject', $event)"
          @add-frame="emit('addMotifFrame', $event)"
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
