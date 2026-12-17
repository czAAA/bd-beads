<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { dayDate, projectsOnDay, type ActivityLog } from '../../domain/activityLog'
import { formatByteSize } from '../../domain/byteSize'
import { offeredProjects } from '../../domain/storageNudge'
import { formatDate } from '../../i18n/dateFormats'
import { editedAgo } from '../../i18n/spanWords'
import { controlAction } from '../../composables/shell/controlRegistry'
import type { LibraryView } from '../../composables/shell/useAppPage'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { useLibrarySearch } from '../../composables/project/useLibrarySearch'
import { MAX_IMAGE_COLORS } from '../../domain/imageConversion'
import { fillBlanks } from '../../domain/fillBlanks'
import type { Project } from '../../domain/project'
import { lastSaved } from '../../domain/projectLibrary'
import { PROJECT_SORTS, sortedRows, nameOf, techniqueOfRow, techniquesIn, type ProjectSort } from '../../domain/projectSort'
import type { Technique } from '../../domain/weave'
import type { SealedProject } from '../../domain/sealedProject'
import { deletedId, deletedName, type DeletedItem } from '../../domain/recentlyDeleted'
import type { Motif } from '../../domain/shelf'
import { useI18n } from '../../i18n/useI18n'
import ProjectImport from '../import/ProjectImport.vue'
import AppButton from '../ui/AppButton.vue'
import AppIcon from '../ui/AppIcon.vue'
import AppMessage from '../ui/AppMessage.vue'
import FilterChip from '../ui/FilterChip.vue'
import IconButton from '../ui/IconButton.vue'
import AppMenuItem from '../ui/AppMenuItem.vue'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'
import MenuButton from '../ui/MenuButton.vue'
import TextField from '../ui/form/TextField.vue'
import ActivityMap from './ActivityMap.vue'
import DefaultMakerName from './DefaultMakerName.vue'
import DeletedRow from './DeletedRow.vue'
import LibraryCard from './LibraryCard.vue'
import ProjectTagList from './ProjectTagList.vue'
import ShelfList from './ShelfList.vue'

// The Projects library as an App page (ticket 1314, ADRs 0085, 0086; ProjectsLibrary card): a rail with the lists and the
// library-wide actions, and a main column with the search field and the current list. Its header holds the Technique
// filter and Sort (ticket 1315), Select (1320); above it the Activity map (1321).
const props = defineProps<{
  projects: Project[]
  /** The Projects kept in their stored form (ticket 0716), listed among the rest by last save. */
  sealed: SealedProject[]
  activeProjectId?: string
  shelf: readonly Motif[]
  /** Add as Frame on a Motif's tag: offered while a Project is open, `off` saying why it is disabled. */
  addFrame?: { off?: string }
  /** Recently deleted (ticket 1318), the newest first; the rail lists it only while it holds something. */
  deleted: readonly DeletedItem[]
  view: LibraryView
  /** The Linked file's name by Project id, for the rows' badge (ticket 1315). */
  linkedFiles?: ReadonlyMap<string, string>
  /** The open Project's id while another tab is drawing it. */
  drawnElsewhereId?: string
  /** The Projects list's order, kept on the device by the app shell. */
  sort: ProjectSort
  /** The order turned around (ticket 1349), kept like `sort`. */
  sortReversed?: boolean
  /** What each Project and Motif takes on the device, by id (ticket 1319), and the whole library's with Recently deleted. */
  projectBytes?: ReadonlyMap<string, number>
  motifBytes?: ReadonlyMap<string, number>
  libraryBytes?: number
  deletedBytes?: number
  /** Whether the browser keeps the library; undefined until it has been read, when nothing shows. */
  persisted?: boolean
  /** The browser is short of room, or a save failed: the nudge shows. */
  pressed?: boolean
  /** The Activity log (ticket 1321) and whether its map is open; the map is folded until opened. */
  activity?: ActivityLog
  activityOpen?: boolean
  /** The day this device first ran the app: the map's "Last year" starts its month (ticket 1327). */
  activitySince?: string
  /** This device's maker's name (ticket 1383); empty when none is set. */
  makerName?: string
}>()

const emit = defineEmits<{
  'update:view': [view: LibraryView]
  'update:sort': [sort: ProjectSort]
  'update:sortReversed': [reversed: boolean]
  'update:activityOpen': [open: boolean]
  saveMakerName: [name: string]
  /** Escape: back to the editor on the open Project. */
  close: []
  select: [id: string]
  remove: [id: string]
  rename: [id: string, name: string]
  saveProjectFile: [id: string]
  duplicate: [id: string]
  /** The dashed first row and the empty library's card: the Menu's New Project. */
  newProject: []
  convertImage: []
  importFile: [file: File]
  exportAll: []
  deleteAll: []
  pasteMotif: [id: string]
  removeMotif: [id: string]
  saveMotifFile: [id: string]
  makeProject: [id: string]
  addMotifFrame: [id: string]
  saveShelf: []
  renameMotif: [id: string, name: string]
  moveMotif: [id: string, to: number]
  restoreDeleted: [id: string]
  deleteNow: [id: string]
  emptyDeleted: []
  /** The nudge's offer: the Project's file saved, then the Project moved to Recently deleted. */
  saveAndDelete: [id: string]
  /** Select mode's bar (ticket 1320): the chosen Projects in one library file, or all to Recently deleted. */
  saveProjectsFile: [ids: string[]]
  deleteProjects: [ids: string[]]
}>()

const { t, locale } = useI18n()
const newProject = controlAction('new-project')
const convertImage = controlAction('convert-image')
const exportAll = controlAction('export-all')
const deleteAll = controlAction('delete-all-projects')
const selectProjects = controlAction('select-projects')
/** Select mode's bar (ticket 1320): Save as file, Delete and Done. */
const selectBar = { save: controlAction('save-chosen-projects'), delete: controlAction('delete-chosen-projects'), done: controlAction('select-done') }

const { rows, query, searching, named, foundMotifs, openWeave } = useLibrarySearch({
  projects: () => props.projects,
  sealed: () => props.sealed,
  shelf: () => props.shelf,
  activeProjectId: () => props.activeProjectId,
})
const count = computed(() => rows.value.length)
const empty = computed(() => count.value === 0)

/** The Technique chips (ticket 1315): All and each Technique the library holds; a Project not opened (sealed) has none known. */
const techniques = computed(() => techniquesIn(rows.value))
const picked = ref<Technique>()
const technique = computed(() => (picked.value && techniques.value.includes(picked.value) ? picked.value : undefined))
const sortLabels = computed<Record<ProjectSort, string>>(() => ({
  edited: t.value.projects.sortEdited,
  created: t.value.projects.sortCreated,
  name: t.value.projects.sortName,
  size: t.value.projects.sortSize,
}))
/** What the arrow by Sort is called: each sort's order as it is now, forward then turned around (ticket 1349). */
const orderLabel = computed(() => {
  const p = t.value.projects
  const dates = [p.orderNewest, p.orderOldest]
  const orders: Record<ProjectSort, string[]> = { edited: dates, created: dates, name: [p.orderAZ, p.orderZA], size: [p.orderBiggest, p.orderSmallest] }
  return orders[props.sort][props.sortReversed ? 1 : 0]
})
/** A newly picked sort starts forward. */
function pickSort(sort: ProjectSort) {
  if (sort === props.sort) return
  emit('update:sort', sort)
  if (props.sortReversed) emit('update:sortReversed', false)
}
/** The Activity map's picked day (ticket 1321): the list shows only the Projects changed that day. */
const pickedDay = ref<string>()
const dayCounts = computed(() => (pickedDay.value ? new Map(projectsOnDay(props.activity ?? {}, pickedDay.value)) : undefined))
const projectNames = computed(() => new Map(rows.value.map((entry) => [entry.id, nameOf(entry)])))
const dayLabel = computed(() => (pickedDay.value ? formatDate(locale.value, 'date', dayDate(pickedDay.value)) : ''))
const foundRows = computed(() =>
  sortedRows(
    rows.value.filter(
      (entry) =>
        (!dayCounts.value || dayCounts.value.has(entry.id)) &&
        (!technique.value || techniqueOfRow(entry) === technique.value) && (!searching.value || named(nameOf(entry))),
    ),
    props.sort,
    locale.value,
    props.projectBytes ?? new Map(),
    props.sortReversed,
  ),
)

/** Select mode (ticket 1320): a box on each row, a press ticks it; only the Projects shown count. */
const selecting = ref(false)
const ticked = ref<ReadonlySet<string>>(new Set())
const chosen = computed(() => foundRows.value.filter((entry) => ticked.value.has(entry.id)).map((entry) => entry.id))
const chosenSize = computed(() => size(chosen.value.reduce((sum, id) => sum + (props.projectBytes?.get(id) ?? 0), 0)))
function toggle(id: string) {
  const next = new Set(ticked.value)
  if (!next.delete(id)) next.add(id)
  ticked.value = next
}
function leaveSelect() {
  selecting.value = false
  ticked.value = new Set()
}
function deleteChosen() {
  emit('deleteProjects', chosen.value)
  leaveSelect()
}
// Select mode belongs to the Projects list: another list, or no Project left, ends it.
watch([() => props.view, empty], ([shown, none]) => (shown !== 'projects' || none) && leaveSelect())

const foundDeleted = computed(() => (searching.value ? props.deleted.filter((item) => named(deletedName(item))) : props.deleted))
/** The Shelf goes on under the Projects (ticket 1349): when it holds a Motif the search finds, and not in select mode. */
const shelfFollows = computed(() => props.view === 'projects' && !selecting.value && (foundMotifs.value ?? props.shelf).length > 0)
const nothingFound = computed(
  () =>
    searching.value &&
    (props.view === 'projects' ? foundRows.value.length === 0 && !shelfFollows.value : props.view === 'deleted' ? foundDeleted.value.length === 0 : foundMotifs.value!.length === 0),
)

const size = (bytes: number | undefined) => formatByteSize(bytes ?? 0, locale.value)

/** The nudge's Project offers (ticket 1319): the biggest and the oldest untouched, each with its size and last edit. */
const offers = computed(() =>
  offeredProjects(rows.value, props.projectBytes ?? new Map(), props.activeProjectId).map((entry) => ({
    id: entry.id,
    name: nameOf(entry),
    line: [size(props.projectBytes?.get(entry.id)), editedAgo(t.value, locale.value, lastSaved(entry))].join(' · '),
  })),
)

const lists = computed(() => [
  { view: 'projects' as const, icon: 'library' as const, label: t.value.projects.projectsSection, count: count.value },
  { view: 'shelf' as const, icon: 'shelf' as const, label: t.value.projects.shelfSection, count: props.shelf.length },
  ...(props.deleted.length > 0 ? [{ view: 'deleted' as const, icon: 'delete' as const, label: t.value.projects.recentlyDeleted, count: props.deleted.length }] : []),
])

// The last of Recently deleted gone (restored, deleted now or emptied): back to the Projects.
watch(
  () => props.deleted.length,
  (left) => left === 0 && props.view === 'deleted' && emit('update:view', 'projects'),
)

const rootEl = ref<HTMLElement>()
// The page is the top layer while it shows, so Escape goes back; a press elsewhere (the strip's Menu) goes through.
useOverlayLayer({ isOpen: () => true, root: () => rootEl.value, close: () => (selecting.value ? leaveSelect() : emit('close')), outside: 'through', onOutsidePress: () => undefined })
onMounted(() => rootEl.value?.querySelector<HTMLElement>('[aria-current="true"]')?.focus({ preventScroll: true }))
</script>

<template>
  <div ref="rootEl" class="library-page" role="region" :aria-label="t.projects.heading" data-testid="library-page">
    <nav class="library-page__rail" :aria-label="t.projects.heading" data-testid="library-rail">
      <h2 class="library-page__title">{{ t.projects.heading }}</h2>
      <ul class="library-page__lists">
        <li v-for="list in lists" :key="list.view">
          <button
            type="button"
            class="ui-control library-page__list"
            data-wrap-ok
            :aria-current="view === list.view ? 'true' : undefined"
            :data-testid="`library-list-${list.view}`"
            @click="emit('update:view', list.view)"
          >
            <AppIcon :name="list.icon" :size="16" />
            <span class="library-page__list-name">{{ list.label }}</span>
            <span class="library-page__list-count">{{ list.count }}</span>
          </button>
        </li>
      </ul>
      <div class="library-page__foot">
        <DefaultMakerName class="library-page__maker" :value="makerName ?? ''" @save="emit('saveMakerName', $event)" />
        <ProjectImport testid-prefix="library-" @file="emit('importFile', $event)" />
        <AppButton
          class="library-page__save"
          variant="text"
          :action="exportAll"
          :disabled="empty"
          :disabled-body="t.projects.emptyTitle"
          data-testid="library-export-all"
          @click="emit('exportAll')"
        />
        <div class="library-page__storage" data-testid="library-storage">
          <span class="library-page__size" role="group" :aria-label="`${t.projects.librarySize}: ${size(libraryBytes)}`" data-testid="library-size">{{ size(libraryBytes) }}</span>
          <span v-if="persisted" class="library-page__state" data-testid="storage-kept"><AppIcon name="device" :size="16" />{{ t.projects.storageKept }}</span>
          <span v-else-if="persisted === false" class="library-page__state" data-testid="storage-may-clear">
            {{ t.projects.storageMayClear }}
            <InfoTooltipButton :label="t.projects.storageMayClear" :body="t.projects.storageMayClearInfo" data-testid="storage-info" />
          </span>
        </div>
        <AppButton
          class="library-page__delete-all"
          variant="text"
          :action="deleteAll"
          :disabled="empty"
          :disabled-body="t.projects.emptyTitle"
          data-testid="library-delete-all"
          @click="emit('deleteAll')"
        />
      </div>
    </nav>

    <div class="library-page__main">
      <AppMessage v-if="pressed" tone="warning" placement="notice" :closable="false" data-testid="storage-nudge">
        <p class="library-page__nudge-lead">{{ t.projects.storageShort }}</p>
        <ul class="library-page__offers">
          <li v-if="deleted.length > 0" class="library-page__offer" data-testid="offer-empty-deleted">
            <span class="library-page__offer-name">{{ fillBlanks(t.projects.storageEmptyDeleted, { size: size(deletedBytes) }) }}</span>
            <AppButton variant="in-box" size="sm" data-testid="offer-empty-deleted-button" @click="emit('emptyDeleted')">{{ t.projects.deletedEmpty }}</AppButton>
          </li>
          <li v-for="offer in offers" :key="offer.id" class="library-page__offer" data-testid="offer-project">
            <span class="library-page__offer-name"><span data-user-text>{{ offer.name }}</span> · {{ offer.line }}</span>
            <AppButton variant="in-box" size="sm" :data-testid="`offer-save-delete-${offer.id}`" @click="emit('saveAndDelete', offer.id)">{{ t.projects.saveAndDelete }}</AppButton>
          </li>
        </ul>
      </AppMessage>
      <TextField v-model="query" class="library-page__search" type="search" :placeholder="t.projects.shelfSearch" :aria-label="t.projects.shelfSearch" data-testid="library-search" />

      <section v-if="view === 'projects'" class="library-page__list-area" data-testid="project-list">
        <ActivityMap
          v-if="!empty"
          :log="activity ?? {}"
          :since="activitySince"
          :names="projectNames"
          :open="activityOpen ?? false"
          v-model:day="pickedDay"
          @update:open="emit('update:activityOpen', $event)"
        />
        <header class="library-page__header">
          <h3 class="library-page__heading">{{ t.projects.projectsSection }}</h3>
          <span class="library-page__header-count">{{ count }}</span>
          <FilterChip
            v-if="pickedDay"
            pressed
            :aria-label="fillBlanks(t.projects.activityClearDay, { day: dayLabel })"
            data-testid="activity-day-chip"
            @click="pickedDay = undefined"
          >
            {{ dayLabel }} <AppIcon name="close" :size="12" />
          </FilterChip>
          <div v-if="!empty" class="library-page__chips" role="group" :aria-label="t.projects.filterLabel" data-testid="library-filter">
            <FilterChip :pressed="!technique" data-testid="library-filter-all" @click="picked = undefined">
              {{ t.projects.filterAll }}
            </FilterChip>
            <FilterChip v-for="each in techniques" :key="each" :pressed="technique === each" :data-testid="`library-filter-${each}`" @click="picked = each">
              {{ t.techniques[each] }}
            </FilterChip>
          </div>
          <span v-if="!empty" class="library-page__sort">
            <MenuButton variant="text" :label="`${t.projects.sortLabel}: ${sortLabels[sort]}`" align="end" data-testid="library-sort">
              <template #label>{{ sortLabels[sort] }}</template>
              <AppMenuItem v-for="each in PROJECT_SORTS" :key="each" :chosen="each === sort" :data-testid="`library-sort-${each}`" @select="pickSort(each)">{{
                sortLabels[each]
              }}</AppMenuItem>
            </MenuButton>
            <IconButton
              variant="plain"
              :icon="sortReversed ? 'arrow-up' : 'arrow-down'"
              :label="orderLabel"
              :tooltip="{ body: t.projects.orderTooltip }"
              data-testid="library-sort-order"
              @click="emit('update:sortReversed', !sortReversed)"
            />
            <AppButton
              variant="text"
              :action="selecting ? selectBar.done : selectProjects"
              data-testid="library-select"
              @click="selecting ? leaveSelect() : (selecting = true)"
            />
          </span>
        </header>
        <div v-if="empty" class="library-page__cards" data-testid="project-list-empty">
          <LibraryCard icon="plus" :name="newProject.name(t)" :detail="t.projects.emptyCardNewProject" data-testid="library-card-new-project" @click="emit('newProject')" />
          <ProjectImport testid-prefix="library-card-" :detail="t.projects.emptyCardImport" @file="emit('importFile', $event)" />
          <LibraryCard
            icon="image"
            :name="convertImage.name(t)"
            :detail="fillBlanks(t.projects.emptyCardConvert, { max: MAX_IMAGE_COLORS })"
            data-testid="library-card-convert-image"
            @click="emit('convertImage')"
          />
        </div>
        <template v-else>
          <button v-if="!searching" type="button" class="ui-control library-page__new" data-testid="library-new-project" @click="emit('newProject')">
            <span class="library-page__new-dot"><AppIcon name="plus" :size="16" /></span>
            <span class="library-page__new-name">{{ newProject.name(t) }}</span>
          </button>
          <p v-if="nothingFound" class="library-page__nothing" role="status" data-testid="library-nothing">{{ fillBlanks(t.projects.nothingNamed, { query: query.trim() }) }}</p>
          <ProjectTagList
            v-else
            :entries="foundRows"
            :active-project-id="activeProjectId"
            rows
            :linked-files="linkedFiles"
            :drawn-elsewhere-id="drawnElsewhereId"
            :bytes="projectBytes"
            :selecting="selecting"
            :ticked="ticked"
            :day-counts="dayCounts"
            @toggle="toggle"
            @duplicate="emit('duplicate', $event)"
            @select="emit('select', $event)"
            @remove="emit('remove', $event)"
            @save-project-file="emit('saveProjectFile', $event)"
            @rename="(id, name) => emit('rename', id, name)"
          />
        </template>
        <div v-if="selecting" class="library-page__bar" role="region" :aria-label="t.projects.select" data-testid="select-bar">
          <span class="library-page__bar-count" role="status" data-testid="select-count">{{ fillBlanks(t.projects.selectedCount, { count: chosen.length, size: chosenSize }) }}</span>
          <AppButton variant="accent-2" :action="selectBar.save" :disabled="chosen.length === 0" data-testid="select-save" @click="emit('saveProjectsFile', chosen)" />
          <AppButton class="library-page__bar-delete" variant="text" :action="selectBar.delete" :disabled="chosen.length === 0" data-testid="select-delete" @click="deleteChosen" />
          <AppButton variant="text" :action="selectBar.done" data-testid="select-done" @click="leaveSelect" />
        </div>
      </section>

      <section v-else-if="view === 'deleted'" class="library-page__list-area" data-testid="library-deleted">
        <header class="library-page__header">
          <h3 class="library-page__heading">{{ t.projects.recentlyDeleted }}</h3>
          <span class="library-page__header-count">{{ deleted.length }}</span>
          <InfoTooltipButton :label="t.projects.recentlyDeleted" :body="t.projects.recentlyDeletedInfo" data-testid="deleted-info" />
          <AppButton class="library-page__empty" variant="text" icon="delete" data-testid="empty-deleted" @click="emit('emptyDeleted')">{{ t.projects.deletedEmpty }}</AppButton>
        </header>
        <p v-if="nothingFound" class="library-page__nothing" role="status" data-testid="library-nothing">{{ fillBlanks(t.projects.nothingNamed, { query: query.trim() }) }}</p>
        <ul v-else class="library-page__deleted">
          <DeletedRow
            v-for="item in foundDeleted"
            :key="deletedId(item)"
            :item="item"
            @restore="emit('restoreDeleted', deletedId(item))"
            @delete-now="emit('deleteNow', deletedId(item))"
          />
        </ul>
      </section>

      <section v-if="view === 'shelf' || shelfFollows" class="library-page__list-area library-page__shelf" data-testid="library-shelf">
        <header class="library-page__header">
          <h3 class="library-page__heading">{{ t.projects.shelfSection }}</h3>
          <span class="library-page__header-count">{{ shelf.length }}</span>
          <AppButton
            class="library-page__save-shelf"
            variant="text"
            icon="save"
            :disabled="shelf.length === 0"
            :label="t.projects.saveShelf"
            :disabled-body="t.projects.noMotifsTitle"
            data-testid="save-shelf"
            @click="emit('saveShelf')"
          >
            {{ t.projects.saveShelf }}
          </AppButton>
        </header>
        <p v-if="nothingFound" class="library-page__nothing" role="status" data-testid="library-nothing">{{ fillBlanks(t.projects.nothingNamed, { query: query.trim() }) }}</p>
        <ShelfList
          v-else
          :motifs="shelf"
          :found="foundMotifs"
          :open-weave="openWeave"
          :bytes="motifBytes"
          :add-frame="addFrame"
          @paste="emit('pasteMotif', $event)"
          @remove="emit('removeMotif', $event)"
          @save-file="emit('saveMotifFile', $event)"
          @make-project="emit('makeProject', $event)"
          @add-frame="emit('addMotifFrame', $event)"
          @rename="(id, name) => emit('renameMotif', id, name)"
          @move="(id, to) => emit('moveMotif', id, to)"
        />
      </section>
    </div>
  </div>
</template>

<style scoped>
.library-page {
  display: flex;
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--box);
}

/* The rail (ProjectsLibrary card): `--library-rail-width` wide, the panel's fill, a 1px edge on its right. */
.library-page__rail {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: var(--space-12);
  box-sizing: border-box;
  width: var(--library-rail-width);
  padding: var(--space-20) var(--space-16) var(--space-16);
  overflow-y: auto;
  background: var(--panel);
  border-right: 1px solid var(--line);
}

.library-page__title {
  margin: 0;
  font: var(--type-title);
  color: var(--ink);
}

.library-page__lists {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.library-page__list {
  display: flex;
  align-items: center;
  gap: var(--space-8);
  box-sizing: border-box;
  width: 100%;
  min-height: var(--library-list-height);
  padding: 0 var(--space-10);
  font: var(--type-control);
  color: var(--ink);
  background: none;
  border: 0;
  border-left: var(--library-list-edge) solid transparent;
  border-radius: var(--radius-md);
  cursor: pointer;
}

.library-page__list-name {
  flex: 1 1 auto;
  min-width: 0;
  text-align: left;
  overflow-wrap: anywhere;
}

.library-page__list-count {
  flex: none;
  font: var(--type-meta);
  color: var(--muted);
}

.library-page__list[aria-current='true'] {
  color: var(--accent-strong);
  background: var(--elevated);
  border-left-color: var(--accent);
}

.library-page__list[aria-current='true'] .library-page__list-count {
  color: var(--accent-strong);
}

@media (hover: hover) {
  .library-page__list:hover:not([aria-current='true']) {
    background: var(--hover-fill);
  }
}

/* The Library size and where the browser keeps it, over Delete all at the rail's foot (ProjectsLibrary card). */
.library-page__storage {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-4) var(--space-8);
  padding: 0 var(--space-10);
  font: var(--type-meta);
  color: var(--muted);
}

.library-page__state {
  display: inline-flex;
  align-items: center;
  gap: var(--space-4);
}

.library-page__nudge-lead {
  margin: 0;
}

.library-page__offers {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  margin: var(--space-8) 0 0;
  padding: 0;
  list-style: none;
}

.library-page__offer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4) var(--space-12);
}

.library-page__offer-name {
  min-width: 0;
  font: var(--type-small);
  color: var(--muted);
}

/* Library-wide actions at the rail's foot. */
.library-page__foot {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  margin-top: auto;
}

.library-page__maker {
  padding: 0 var(--space-10);
}

.library-page__foot :deep(.app-tooltip),
.library-page__foot :deep(.project-import__button) {
  width: 100%;
}

.library-page__maker :deep(.app-tooltip),
.library-page__storage :deep(.app-tooltip) {
  width: auto;
}

.library-page__foot :deep(.project-import__button),
.library-page__save {
  justify-content: flex-start;
}

.library-page__foot :deep(.library-page__delete-all:not([aria-disabled='true'])) {
  color: var(--danger);
}

.library-page__main {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: var(--space-12);
  box-sizing: border-box;
  min-width: 0;
  padding: var(--space-20) var(--space-24);
  overflow-y: auto;
}

.library-page__list-area {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
}

.library-page__header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-8);
}

.library-page__heading {
  margin: 0;
  font: var(--type-title);
  color: var(--ink);
}

.library-page__header-count {
  font: var(--type-meta);
  color: var(--muted);
}

.library-page__save-shelf,
.library-page__empty,
.library-page__sort {
  margin-left: auto;
}

.library-page__sort {
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-self: center;
  align-items: center;
}

.library-page__list-area + .library-page__shelf {
  margin-top: var(--space-12);
}

.library-page__deleted {
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
  margin: 0;
  padding: 0;
  list-style: none;
}

/* Select mode's bar (ProjectsLibrary card): pinned at the page's foot over the list. */
.library-page__bar {
  position: sticky;
  bottom: 0;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-8) var(--space-12);
  box-sizing: border-box;
  padding: var(--space-8) var(--space-12);
  background: var(--accent-2-soft);
  border: 2px solid var(--accent-2);
  border-radius: var(--radius-md);
  box-shadow: var(--elevation-3);
}

.library-page__bar-count {
  flex: 1 1 auto;
  font: var(--type-control);
  color: var(--accent-2);
}

.library-page__bar :deep(.library-page__bar-delete:not([aria-disabled='true'])) {
  color: var(--danger);
}

/* The Technique filter: chips (FilterChip) that stand for one Technique at a time. */
.library-page__chips {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-4);
  margin-left: var(--space-8);
}

/* The dashed first row: New Project, the Menu's own action. */
.library-page__new {
  display: flex;
  align-items: center;
  gap: var(--space-12);
  box-sizing: border-box;
  width: 100%;
  height: var(--library-new-height);
  padding: 0 var(--space-12);
  font: var(--type-control);
  color: var(--ink);
  background: none;
  border: 2px dashed var(--line-strong);
  border-radius: var(--radius-lg);
  cursor: pointer;
}

.library-page__new-dot {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--library-dot-size);
  height: var(--library-dot-size);
  color: var(--on-accent);
  background: var(--accent);
  border-radius: var(--radius-full);
}

@media (hover: hover) {
  .library-page__new:hover {
    border-color: var(--muted);
  }
}

/* An empty library: three cards side by side (LibraryCard), each running an action the app already has. */
.library-page__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
  gap: var(--space-12);
}

.library-page__nothing {
  margin: 0;
  padding: var(--space-16) var(--space-10);
  font: var(--type-small);
  color: var(--muted);
  text-align: center;
}

/* Narrower than an iPad upright (768px keeps the side rail): the rail lies over the list, its lists in a row. */
@media (max-width: 47.99rem) {
  .library-page {
    flex-direction: column;
    overflow-y: auto;
  }

  .library-page__rail {
    width: auto;
    overflow-y: visible;
    border-right: 0;
    border-bottom: 1px solid var(--line);
  }

  .library-page__lists {
    flex-flow: row wrap;
  }

  .library-page__list {
    flex: 1 1 8rem;
  }

  .library-page__foot {
    flex-flow: row wrap;
    margin-top: 0;
  }

  .library-page__maker {
    width: 100%;
  }

  .library-page__storage {
    flex-basis: 100%;
  }

  .library-page__main {
    overflow-y: visible;
  }
}
</style>
