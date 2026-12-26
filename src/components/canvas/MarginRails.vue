<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { controlDeps } from '../../composables/shell/controlRegistry'
import type { RowPress } from '../../composables/project/useRowOps'
import { ownLength } from '../../composables/ui/cssZoom'
import { useMediaQuery } from '../../composables/ui/useMediaQuery'
import { replacingFrom, useReplaceColor } from '../../composables/palette/useReplaceColorFlow'
import { useElementSize } from '../../composables/ui/useElementSize'
import type { FrameId } from '../../domain/grid'
import type { Project } from '../../domain/project'
import type { Insets, PillPosition } from '../../domain/toolPill'
import { frameShapeAsSeen, tabletLayout, type TabletLayout } from '../../rendering/expandedSheet'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import MarginBeadsNeeded from './MarginBeadsNeeded.vue'
import MarginFoot from './MarginFoot.vue'
import MarginTopLine from './MarginTopLine.vue'
import { handBackExpandFocus } from './expandFocus'
import { insetsOf } from './insetsOf'
import { useFrameTools } from './frameTools'
import type { FrameActions } from './frameActions'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  project: Project
  frame: FrameId
  actions: FrameActions
  editing: boolean
  rowHighlight?: boolean
  rowPress?: RowPress
  mirrorOnFrame?: boolean
  /** The Frame's settings popover is asked to open: everything it holds is already here. */
  popoverAsked?: boolean
  /** The save ring stands at the sheet's top-right: the top line ends left of it. */
  underRing?: boolean
  /** Paper is kept for the Tool pill on this side of the rows, none on the others. */
  pillEdge?: PillPosition
  /** How a tablet's sheet lies, as the fit has it; none with a mouse, whose sheet lays itself out. */
  tablet?: TabletLayout
  exportOpen?: boolean
}>()

const emit = defineEmits<{
  'popover-opened': []
  /** What the sheet's parts take from each side of the drawing area, with the Tool pill's place (`chrome`:
   * the canvas fits the rows into the rest) and without it (`round`: the pill docks round the rest). */
  measured: [chrome: Insets, round: Insets]
}>()

// Without a tablet's sheet too, as a touch device's drawing area can be too narrow to be one.
const coarse = useMediaQuery('(pointer: coarse)')
const canvas = useCanvasBackground(() => props.project)
const deps = computed(() => controlDeps({ activeProject: () => props.project, frame: () => props.frame }))
const tools = useFrameTools(() => props.project, () => props.frame, {
  mirrorOn: () => !!props.mirrorOnFrame,
  actions: () => props.actions,
  // Export's panel and Margin color's popover are the top line's buttons' own.
  openExport: () => {},
  openColor: () => {},
})

/** With Name and size on the margin off, the sheet keeps its buttons, Beads needed and Letters. */
const named = computed(() => canvas.margin.titleBlock.value)

const rootEl = ref<HTMLElement>()
const areaEl = ref<HTMLElement>()
const windowEl = ref<HTMLElement>()
const footEl = ref<HTMLElement>()
const rootSize = useElementSize(rootEl)
const windowSize = useElementSize(windowEl)
const footSize = useElementSize(footEl)

const layout = computed<TabletLayout>(() => props.tablet ?? tabletLayout(frameShapeAsSeen(props.project, props.frame), { width: rootSize.width.value, height: rootSize.height.value }))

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

/** How far the Replace color strip its Beads needed opened reaches up each part's place: the part ends above it. */
const replaceColor = useReplaceColor()
const beadsEl = ref<HTMLElement>()
const covered = (el: HTMLElement | undefined) => {
  const top = replacingFrom(replaceColor, { frame: props.frame }) && replaceColor?.menuTop.value
  if (!el || top === undefined) return undefined
  return { '--replace-cover': `${Math.max(0, ownLength(el, el.getBoundingClientRect().bottom - top))}px` }
}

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
    <div class="margin-rails__top" :class="{ 'margin-rails__top--under-ring': underRing }">
      <MarginTopLine
        :project="project"
        :frame="frame"
        :actions="actions"
        :items="tools.items.value"
        :deps="deps"
        :named="named"
        :touch="!!tablet || coarse"
        :editing="editing"
        :export-open="exportOpen"
      />
    </div>
    <div ref="beadsEl" class="margin-rails__beads" :style="covered(beadsEl)">
      <MarginBeadsNeeded :project="project" :frame="frame" :actions="actions" :place="layout === 'wide' ? 'band' : undefined" />
    </div>
    <div ref="areaEl" class="margin-rails__area" :class="pillEdge && `margin-rails__area--${pillEdge}`">
      <!-- Paper, so no bead lies under the pill. -->
      <div v-if="pillEdge" class="margin-rails__pill-place" data-testid="margin-rails-pill-place" />
      <div ref="windowEl" class="margin-rails__window" data-testid="margin-rails-window" />
    </div>
    <div ref="footEl" class="margin-rails__progress">
      <MarginFoot
        v-if="footSize.width.value"
        class="margin-rails__foot"
        :project="project"
        :frame="frame"
        :actions="actions"
        :row-highlight="rowHighlight"
        :row-press="rowPress"
        :room="footSize.width.value"
        :scale="1"
        expanded
        data-testid="margin-foot"
      />
    </div>
  </div>
</template>

<style scoped>
/* The same paper the canvas draws, opaque, so the rows scroll under it; the window between lets every press through
   to the beads. */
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

.margin-rails::after {
  content: '';
  position: absolute;
  inset: var(--space-4);
  border: 1px solid var(--margin-edge);
  border-radius: var(--margin-sheet-radius);
  box-shadow: 0 0 0 var(--space-16) var(--expanded-around);
}

.margin-rails--tall {
  grid-template-columns: minmax(0, 1fr) calc(var(--legend-column) + 2 * var(--space-8));
  grid-template-rows: auto minmax(0, 1fr) auto;
  grid-template-areas:
    'top top'
    'window beads'
    'progress progress';
}

.margin-rails--wide {
  grid-template-columns: minmax(0, 1fr);
  /* At most 40% of the height, but never less than Beads needed's heading and two rows of it. */
  grid-template-rows: auto minmax(0, 1fr) fit-content(max(40%, calc(var(--touch-target) + 2 * var(--legend-row-two-line) + var(--space-16)))) auto;
  grid-template-areas:
    'top'
    'window'
    'beads'
    'progress';
}

.margin-rails__top,
.margin-rails__beads,
.margin-rails__progress,
.margin-rails__pill-place {
  min-width: 0;
  min-height: 0;
  background: var(--margin-fill);
  pointer-events: auto;
}

.margin-rails__top {
  grid-area: top;
  padding: var(--space-8);
}

.margin-rails__top--under-ring {
  padding-right: calc(var(--touch-target) + var(--space-16));
}

.margin-rails__beads {
  grid-area: beads;
  overflow: hidden auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
}

.margin-rails--tall .margin-rails__beads {
  box-sizing: border-box;
  padding: var(--space-4) var(--space-8) var(--space-8);
  border-bottom: var(--replace-cover, 0px) solid var(--margin-fill);
}

/* Up over the window by what the strip covers, so the band's row keeps its height; positioned, to lie over the Tool
   pill's paper there. */
.margin-rails--wide .margin-rails__beads {
  position: relative;
  margin-top: calc(-1 * var(--replace-cover, 0px));
  padding: var(--space-4) var(--space-8);
  border-bottom: var(--replace-cover, 0px) solid var(--margin-fill);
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
</style>
