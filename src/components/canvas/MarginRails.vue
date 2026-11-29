<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { controlDeps } from '../../composables/shell/controlRegistry'
import type { ExportChoice } from '../../composables/shell/openPanel'
import type { RowPress } from '../../composables/project/useRowOps'
import { useElementSize } from '../../composables/ui/useElementSize'
import { useI18n } from '../../i18n/useI18n'
import type { FrameEdge } from '../../domain/frame'
import type { FrameSettings } from '../../domain/frameShape'
import type { FrameId } from '../../domain/grid'
import type { Background, Project } from '../../domain/project'
import type { SeenWay } from '../../domain/rowProgress'
import type { Insets, PillPosition } from '../../domain/toolPill'
import type { Technique } from '../../domain/weave'
import { expandedLayout, frameShapeAsSeen, type ExpandedLayout, type TabletLayout } from '../../rendering/expandedSheet'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import IconButton from '../ui/IconButton.vue'
import MarginBeadsNeeded from './MarginBeadsNeeded.vue'
import MarginFoot from './MarginFoot.vue'
import MarginRailFacts from './MarginRailFacts.vue'
import MarginRailTools from './MarginRailTools.vue'
import MarginTabletFacts from './MarginTabletFacts.vue'
import MarginTabletTools from './MarginTabletTools.vue'
import { handBackExpandFocus } from './expandFocus'
import { useFrameTools } from './frameTools'

// The expanded Frame's sheet (MarginSheet card; tickets 1260, 1277): facts and Beads needed in the left rail and tools
// in the right (a wide Frame has bands instead), its rows in the window between and Row progress across the bottom. A
// tablet's is leaner: Expand in the corner, one-line facts, icon tools. No ···: everything is on the sheet.
defineOptions({ inheritAttrs: false })
const props = defineProps<{
  project: Project
  frame: FrameId
  /** Whether the Frame's handles are on (Edit Frame). */
  editing: boolean
  rowHighlight?: boolean
  rowPress?: RowPress
  /** Whether the whole Frame is the Mirror's Area (ADR 0082). */
  mirrorOnFrame?: boolean
  /** The Frame's settings popover is asked to open (ticket 1222): everything it holds is already here. */
  popoverAsked?: boolean
  /** A PNG or PDF is being drawn. */
  exporting?: ExportChoice
  /** The save ring stands at the drawing area's top-right, over the right rail's start. */
  underRing?: boolean
  /** The side of the rows the Tool pill stands on (ticket 1259): paper is kept there for it, none on the others. */
  pillEdge?: PillPosition
  /** How a tablet's sheet lies (Expanded on an iPad, ticket 1277); none on another, which lays itself out. */
  tablet?: TabletLayout
  /** Whether the Export panel is open under the tablet sheet's Export. */
  exportOpen?: boolean
}>()

const emit = defineEmits<{
  mirror: []
  rotate: []
  'toggle-edit': []
  remove: []
  'toggle-expand': []
  'move-row': [delta: number]
  'reset-progress': []
  'set-row-direction': [way: SeenWay]
  'toggle-row-highlight': []
  rename: [name: string]
  'set-technique': [technique: Technique]
  'set-setting': [id: string, value: number]
  'save-maker-name': [name: string]
  'replace-bead': [beadId: string]
  'set-letters': [on: boolean]
  step: [edge: FrameEdge, step: 1 | -1]
  resize: [columns: number, rows: number]
  'set-settings': [change: FrameSettings]
  'set-background': [background: Background]
  'settle-settings': []
  'popover-opened': []
  /** The tablet sheet's Export asked for the Export panel, under its button. */
  export: [opener: 'margin-export']
  'export-png': [part: Project]
  'export-pdf': [typedName: undefined, part: Project]
  'save-project-file': []
  /** What the rails and Row progress take from each side of the drawing area, with the Tool pill's place (`chrome`:
   * the canvas fits the rows into the rest) and without it (`round`: the pill docks round the rest). */
  measured: [chrome: Insets, round: Insets]
}>()

const canvas = useCanvasBackground(() => props.project)
const deps = computed(() => controlDeps({ activeProject: () => props.project, frame: () => props.frame }))
const tools = useFrameTools(() => props.project, () => props.frame, {
  mirrorOn: () => !!props.mirrorOnFrame,
  run: {
    mirror: () => emit('mirror'),
    rotate: () => emit('rotate'),
    edit: () => emit('toggle-edit'),
    // Export and Margin color are the rails' own: unfolded in them, or a tablet's panel and popover.
    export: () => {},
    color: () => {},
    remove: () => emit('remove'),
  },
})

const { t } = useI18n()
/** Name and size on the margin: off, a tablet's sheet keeps Beads needed and Letters alone, as the rails do. */
const named = computed(() => canvas.margin.titleBlock.value)

const rootEl = ref<HTMLElement>()
const areaEl = ref<HTMLElement>()
const windowEl = ref<HTMLElement>()
const footEl = ref<HTMLElement>()
const rootSize = useElementSize(rootEl)
const windowSize = useElementSize(windowEl)
const footSize = useElementSize(footEl)

const layout = computed<ExpandedLayout>(() => props.tablet ?? expandedLayout(frameShapeAsSeen(props.project, props.frame), { width: rootSize.width.value, height: rootSize.height.value }))

/** What lies between each side of the sheet and a part of it. */
function insetsOf(root: HTMLElement, { offsetLeft: left, offsetTop: top, offsetWidth, offsetHeight }: HTMLElement): Insets {
  return { left, top, right: Math.max(0, root.clientWidth - left - offsetWidth), bottom: Math.max(0, root.clientHeight - top - offsetHeight) }
}

watch(
  // The pill's side too: moved across, the rows' window keeps its size and only its place changes.
  [rootSize.width, rootSize.height, windowSize.width, windowSize.height, layout, () => props.pillEdge],
  () => {
    const root = rootEl.value
    const area = areaEl.value
    const window = windowEl.value
    if (!root || !area || !window || !window.offsetWidth) return
    emit('measured', insetsOf(root, window), insetsOf(root, area))
  },
  { flush: 'post' },
)

watch(
  () => props.popoverAsked,
  (asked) => asked && emit('popover-opened'),
  { immediate: true },
)

const style = computed(() => {
  const margin = canvas.projectTheme.value.margin
  return { '--margin-fill': margin.fill, '--margin-line': margin.line, '--margin-edge': margin.edge, '--expanded-around': canvas.background.value?.color ?? 'var(--canvas)' }
})

// The press that expanded the Frame took its button with it: the focus goes on to Back to the Canvas, and back.
onMounted(() => {
  if (document.activeElement === document.body) rootEl.value?.querySelector<HTMLElement>('[data-testid="margin-expand-frame"]')?.focus({ preventScroll: true })
})
onBeforeUnmount(() => {
  if (rootEl.value?.contains(document.activeElement)) handBackExpandFocus(props.frame)
})
</script>

<template>
  <div ref="rootEl" class="margin-rails" :class="`margin-rails--${layout}`" :style="style" :data-frame="frame" data-testid="margin-rails">
    <!-- A tablet's Back to the Canvas stands in the corner, so nothing moves for it. -->
    <div v-if="tablet" class="margin-rails__corner">
      <IconButton variant="plain" icon="collapse-frame" :label="t.frame.backToCanvas" tooltip data-testid="margin-expand-frame" @click="emit('toggle-expand')" />
    </div>
    <div v-if="tablet" class="margin-rails__facts">
      <!-- Beads needed's rows wrap in the narrow rail, as in the other rails. -->
      <div class="margin-rails__scroll" data-wrap-ok>
        <MarginTabletFacts
          v-if="named"
          :project="project"
          :frame="frame"
          :line="tablet === 'wide'"
          @rename="emit('rename', $event)"
          @set-technique="emit('set-technique', $event)"
          @set-setting="(id, value) => emit('set-setting', id, value)"
          @save-maker-name="emit('save-maker-name', $event)"
          @replace-bead="emit('replace-bead', $event)"
        />
        <MarginBeadsNeeded v-if="tablet === 'tall'" :project="project" :frame="frame" @set-letters="emit('set-letters', $event)" />
      </div>
    </div>
    <!-- The rails are narrow: their rows' words wrap rather than being cut. -->
    <div v-else class="margin-rails__facts" data-wrap-ok>
      <MarginRailFacts
        :project="project"
        :frame="frame"
        @back="emit('toggle-expand')"
        @rename="emit('rename', $event)"
        @set-technique="emit('set-technique', $event)"
        @set-setting="(id, value) => emit('set-setting', id, value)"
        @save-maker-name="emit('save-maker-name', $event)"
        @replace-bead="emit('replace-bead', $event)"
        @set-letters="emit('set-letters', $event)"
        @step="(edge, step) => emit('step', edge, step)"
        @resize="(columns, rows) => emit('resize', columns, rows)"
        @set-settings="emit('set-settings', $event)"
        @reset-progress="emit('reset-progress')"
        @settle-settings="emit('settle-settings')"
      />
    </div>
    <div ref="areaEl" class="margin-rails__area" :class="pillEdge && `margin-rails__area--${pillEdge}`">
      <!-- The Tool pill's place (ticket 1259): paper, so no bead lies under the pill. -->
      <div v-if="pillEdge" class="margin-rails__pill-place" data-testid="margin-rails-pill-place" />
      <div ref="windowEl" class="margin-rails__window" data-testid="margin-rails-window" />
    </div>
    <div v-if="tablet" class="margin-rails__tools" :class="{ 'margin-rails__tools--under-ring': underRing }">
      <MarginTabletTools
        :project="project"
        :frame="frame"
        :items="tools.items.value"
        :deps="deps"
        :column="tablet === 'tall'"
        :editing="editing"
        :export-open="exportOpen"
        @export="emit('export', 'margin-export')"
        @set-background="emit('set-background', $event)"
      />
    </div>
    <div v-else class="margin-rails__tools" :class="{ 'margin-rails__tools--under-ring': underRing }" data-wrap-ok>
      <MarginRailTools
        :project="project"
        :frame="frame"
        :items="tools.items.value"
        :deps="deps"
        :editing="editing"
        :exporting="exporting"
        @export-png="emit('export-png', $event)"
        @export-pdf="(name, part) => emit('export-pdf', name, part)"
        @save-project-file="emit('save-project-file')"
        @save-maker-name="emit('save-maker-name', $event)"
        @set-background="emit('set-background', $event)"
      />
    </div>
    <div v-if="tablet === 'wide'" class="margin-rails__beads">
      <MarginBeadsNeeded :project="project" :frame="frame" @set-letters="emit('set-letters', $event)" />
    </div>
    <div ref="footEl" class="margin-rails__progress">
      <MarginFoot
        v-if="footSize.width.value"
        class="margin-rails__foot"
        :project="project"
        :frame="frame"
        :row-highlight="rowHighlight"
        :row-press="rowPress"
        :room="footSize.width.value"
        :scale="1"
        sheet-form="full"
        expanded
        stacks
        data-testid="margin-foot"
        @move-row="emit('move-row', $event)"
        @reset-progress="emit('reset-progress')"
        @set-row-direction="emit('set-row-direction', $event)"
        @toggle-row-highlight="emit('toggle-row-highlight')"
      />
    </div>
  </div>
</template>

<style scoped>
/* Over the paper the canvas draws across the whole drawing area: the rails, the band and Row progress are the same paper,
 * opaque, so the rows scroll under them; the window between lets every press through to the beads. */
.margin-rails {
  --swatch-gap: var(--margin-fill);
  position: absolute;
  inset: 0;
  display: grid;
  box-sizing: border-box;
  overflow: hidden;
  /* The rails reach under the edge line drawn over them, so no bead shows between the two. */
  padding: var(--space-4);
  color: var(--ink);
  pointer-events: none;
}

/* The sheet's rounded corners and edge, `space-4` in from the drawing area, the Canvas's color round them. */
.margin-rails::after {
  content: '';
  position: absolute;
  inset: var(--space-4);
  border: 1px solid var(--margin-edge);
  border-radius: var(--margin-sheet-radius);
  box-shadow: 0 0 0 var(--space-16) var(--expanded-around);
}

.margin-rails--rails {
  grid-template-columns: var(--margin-rail) minmax(0, 1fr) var(--margin-rail);
  grid-template-rows: minmax(0, 1fr) auto;
  grid-template-areas:
    'facts window tools'
    'progress progress progress';
}

.margin-rails--band {
  grid-template-columns: minmax(0, 3fr) minmax(var(--margin-rail-compact), 1fr);
  grid-template-rows: fit-content(45%) minmax(0, 1fr) auto;
  grid-template-areas:
    'facts tools'
    'window window'
    'progress progress';
}

.margin-rails--narrow {
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: fit-content(25%) fit-content(25%) minmax(0, 1fr) auto;
  grid-template-areas:
    'facts'
    'tools'
    'window'
    'progress';
}

.margin-rails__facts,
.margin-rails__tools,
.margin-rails__beads,
.margin-rails__progress,
.margin-rails__pill-place {
  min-width: 0;
  min-height: 0;
  background: var(--margin-fill);
  pointer-events: auto;
}

.margin-rails__facts,
.margin-rails__tools {
  overflow: hidden auto;
  overscroll-behavior: contain;
  padding: var(--space-8);
  touch-action: pan-y;
}

.margin-rails__facts {
  grid-area: facts;
}

.margin-rails__tools {
  grid-area: tools;
}

.margin-rails__tools--under-ring {
  padding-top: calc(var(--touch-target) + var(--space-16));
}

.margin-rails__area {
  display: flex;
  grid-area: window;
  min-width: 0;
  min-height: 0;
}

.margin-rails__area--left {
  flex-direction: row;
}

.margin-rails__area--right {
  flex-direction: row-reverse;
}

.margin-rails__area--top {
  flex-direction: column;
}

.margin-rails__area--bottom {
  flex-direction: column-reverse;
}

.margin-rails__pill-place {
  flex: 0 0 var(--pill-room);
}

.margin-rails__window {
  flex: 1 1 0;
  min-width: 0;
  min-height: 0;
}

.margin-rails__progress {
  grid-area: progress;
  padding: var(--space-8) var(--space-8) var(--space-6);
}

.margin-rails__foot {
  width: 100%;
}

@media (max-width: 1500px) {
  .margin-rails {
    --margin-rail: var(--margin-rail-compact);
  }
}

/* A tablet's sheet (ticket 1277): a tall Frame between a slim facts rail and a column of tools. */
.margin-rails--tall {
  grid-template-columns: calc(var(--margin-rail-tablet) + var(--space-12) + var(--space-8)) minmax(0, 1fr) calc(var(--touch-target) + var(--space-6));
  grid-template-rows: minmax(0, 1fr) auto;
  grid-template-areas:
    'facts window tools'
    'progress progress progress';
}

/* A wide Frame keeps the width: a band above with the facts and tools, one below with Beads needed. */
.margin-rails--wide {
  grid-template-columns: minmax(0, 1fr) fit-content(60%);
  grid-template-rows: auto minmax(0, 1fr) fit-content(40%) auto;
  grid-template-areas:
    'facts tools'
    'window window'
    'beads beads'
    'progress progress';
}

/* In the sheet's top-left corner, its 44px hit area inside the edge. */
.margin-rails__corner {
  position: absolute;
  top: calc(var(--space-4) + var(--space-8));
  left: calc(var(--space-4) + var(--space-8));
  z-index: 1;
  pointer-events: auto;
}

.margin-rails__corner :deep(.icon-btn) {
  width: var(--margin-tool);
  height: var(--margin-tool);
  border-radius: var(--radius-md);
}

.margin-rails--tall .margin-rails__facts {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: calc(var(--touch-target) + var(--space-8)) var(--space-8) var(--space-8) var(--space-12);
}

.margin-rails__scroll {
  display: flex;
  flex-direction: column;
  gap: var(--space-12);
  min-width: 0;
  min-height: 0;
}

.margin-rails--tall .margin-rails__scroll {
  flex: 1;
  overflow: hidden auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
}

.margin-rails--tall .margin-rails__tools {
  padding: calc(var(--touch-target) + var(--space-8)) var(--space-6) var(--space-8) 0;
}

.margin-rails--tall .margin-rails__tools--under-ring {
  padding-top: calc(var(--touch-target) + var(--space-16));
}

/* The top band: the facts on one line past the corner, the tools at its end. */
.margin-rails--wide .margin-rails__facts {
  display: flex;
  align-items: center;
  justify-content: safe center;
  /* A band too narrow for even the cut facts scrolls along them, so no pencil is lost. */
  overflow: auto hidden;
  padding: var(--space-2) var(--space-8) var(--space-2) calc(var(--touch-target) + var(--space-8));
}

.margin-rails--wide .margin-rails__tools {
  display: flex;
  align-items: center;
  overflow: hidden;
  padding: var(--space-8);
}

.margin-rails--wide :deep(.margin-tablet-tools) {
  flex-wrap: wrap;
}

.margin-rails--wide .margin-rails__tools--under-ring {
  padding-right: calc(var(--touch-target) + var(--space-16));
}

.margin-rails__beads {
  grid-area: beads;
  overflow: hidden auto;
  overscroll-behavior: contain;
  padding: var(--space-4) var(--space-8);
  touch-action: pan-y;
}

/* One line takes the band's whole room before a word is cut. */
.margin-rails--wide .margin-rails__scroll {
  flex: 1;
}

/* The band's list keeps a readable width, its counts near their colors, under the middle of the Frame. */
.margin-rails__beads > * {
  width: min(100%, calc(2 * var(--margin-rail-tablet)));
  margin-inline: auto;
}

/* A phone: the tools two by two, an unfolded one across. */
.margin-rails--narrow :deep(.margin-rail-tools__rows) {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
}

.margin-rails--narrow :deep(.margin-rail-tools__tool--wide),
.margin-rails--narrow :deep(.margin-rail-tools__rule) {
  grid-column: 1 / -1;
}

/* The band: the facts' three groups side by side. */
.margin-rails--band :deep(.margin-rail-facts) {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: start;
}
</style>
