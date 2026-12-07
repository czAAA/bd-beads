<script setup lang="ts">
import { computed, toRaw } from 'vue'
import { useIdlePieces } from '../../composables/canvas/idlePieces'
import type { Project } from '../../domain/project'
import { hasHugeLayer, isSealedRow, lastSaved, shownFrameSize, summarizeProject } from '../../domain/projectLibrary'
import { piecesOf } from '../../domain/pieces'
import { beadsOver, SIZE_GATE_BEADS, tooManyToWalk } from '../../domain/openingLimits'
import type { SealedProject } from '../../domain/sealedProject'
import { beadOfLayer, heldWeave, layerOf, projectNameOf, firstFrameId } from '../../domain/layerRecord'
import { weaveBeadLine } from '../../i18n/weaveBeadLine'
import { plural } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import { formatByteSize } from '../../domain/byteSize'
import { fillBlanks } from '../../domain/fillBlanks'
import { spanWords } from '../../i18n/spanWords'
import ProjectRow from './ProjectRow.vue'
import ProjectTag from './ProjectTag.vue'

// The Projects' paper tags, one under another (ticket 0553, 1314; Shelf and ProjectsLibrary cards): the list the Menu's
// library and the library page share. A sealed Project (0716) is never decoded: its bead count stands in for the size,
// its Tooltip has both dates. On the library page (`rows`, ticket 1315) each is a full-width row with its facts and actions.
const props = defineProps<{
  /** The rows to draw, in order: decoded and sealed Projects (`libraryRows`), filtered or not. */
  entries: readonly (Project | SealedProject)[]
  activeProjectId?: string
  /** The library page's rows (ticket 1315) in place of the tags. */
  rows?: boolean
  /** The Linked file's name by Project id, for a row's badge. */
  linkedFiles?: ReadonlyMap<string, string>
  /** The open Project when another tab is drawing it: its row says so in place of "in editor". */
  drawnElsewhereId?: string
  /** Each Project's stored size by id (ticket 1319), for a row's size. */
  bytes?: ReadonlyMap<string, number>
  /** Select mode (ticket 1320): the rows show boxes, and `ticked` holds the ids chosen. */
  selecting?: boolean
  ticked?: ReadonlySet<string>
  /** A day picked on the Activity map (ticket 1321): the beads changed that day by Project id, in place of "edited … ago". */
  dayCounts?: ReadonlyMap<string, number>
}>()

const emit = defineEmits<{
  select: [id: string]
  remove: [id: string]
  rename: [id: string, name: string]
  saveProjectFile: [id: string]
  duplicate: [id: string]
  toggle: [id: string]
}>()

const { t, locale } = useI18n()
/** This shell's idle Piece walks (ticket 0797). */
const piecesWhenIdle = useIdlePieces()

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
    props.entries.flatMap((entry) => {
      if (isSealedRow(entry)) return []
      const pieces = piecesNow(entry)
      if (pieces === 'counting') return [[entry.id, t.value.projects.countingPieces] as const]
      if (pieces === 'too big') return [[entry.id, t.value.projects.tooBigToCount] as const]
      return [[entry.id, plural(locale.value, pieces, t.value.projects.pieces)] as const]
    }),
  ),
)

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

/** A row's "{width} × {height} beads", or a sealed Project's bead count. */
function rowSizeLine(entry: Project | SealedProject): string {
  if (isSealedRow(entry)) return plural(locale.value, entry.beads, t.value.projects.beads)
  const size = shownFrameSize(entry, firstFrameId(entry))
  return size ? fillBlanks(t.value.projects.rowSize, size) : ''
}

function editedLine(entry: Project | SealedProject): string {
  const that = props.dayCounts?.get(entry.id)
  if (that !== undefined) return plural(locale.value, that, t.value.projects.activityThatDay)
  return fillBlanks(t.value.projects.editedAgo, {
    time: spanWords(Math.max(0, Date.now() - lastSaved(entry)), locale.value),
  })
}

/** A row's details Tooltip: "Created … · Last edited … · 3 pieces · 1 frame · by Mira"; a sealed Project's dates only. */
function rowDetails(entry: Project | SealedProject): string {
  const date = (at: number) => dateFormat.value.format(new Date(at))
  const by = entry.makerName ? fillBlanks(t.value.projects.byMaker, { maker: entry.makerName }) : ''
  if (isSealedRow(entry)) return [sealedDates(entry), by].filter(Boolean).join(' · ')
  const frames = plural(locale.value, entry.layers.length - 1, t.value.projects.framesCount)
  const details = fillBlanks(t.value.projects.rowDetails, {
    created: date(entry.createdAt),
    edited: date(lastSaved(entry)),
    pieces: pieceFacts.value.get(entry.id) ?? '',
    frames,
  })
  return [details, by].filter(Boolean).join(' · ')
}

const stateOf = (entry: Project | SealedProject) =>
  entry.id !== props.activeProjectId ? undefined : entry.id === props.drawnElsewhereId ? 'another-tab' : 'editor'
</script>

<template>
  <ul class="project-tag-list">
    <li v-for="entry in entries" :key="entry.id" data-testid="project-item">
      <ProjectRow
        v-if="rows"
        :id="entry.id"
        :name="isSealedRow(entry) ? entry.name : projectNameOf(entry)"
        :project="isSealedRow(entry) ? undefined : entry"
        :weave-line="isSealedRow(entry) ? undefined : weaveLine(entry)"
        :size-line="rowSizeLine(entry)"
        :edited-line="editedLine(entry)"
        :bytes-line="formatByteSize(bytes?.get(entry.id) ?? 0, locale)"
        :tip="rowDetails(entry)"
        :linked-file="linkedFiles?.get(entry.id)"
        :huge="hasHugeLayer(entry)"
        :state="stateOf(entry)"
        :selecting="selecting"
        :ticked="ticked?.has(entry.id)"
        :remove-label="`${t.projects.removeButton}: ${isSealedRow(entry) ? entry.name : summarizeProject(entry)}`"
        @select="emit('select', entry.id)"
        @remove="emit('remove', entry.id)"
        @save-file="emit('saveProjectFile', entry.id)"
        @duplicate="emit('duplicate', entry.id)"
        @rename="emit('rename', entry.id, $event)"
        @toggle="emit('toggle', entry.id)"
      />
      <ProjectTag
        v-else-if="isSealedRow(entry)"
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
</template>

<style scoped>
.project-tag-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
