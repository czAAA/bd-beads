<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { controlDeps } from '../../composables/shell/controlRegistry'
import type { RowPress } from '../../composables/project/useRowOps'
import { ownLength } from '../../composables/ui/cssZoom'
import { replacingFrom, useReplaceColor } from '../../composables/palette/useReplaceColorFlow'
import { useElementSize } from '../../composables/ui/useElementSize'
import type { FrameId } from '../../domain/grid'
import type { Project } from '../../domain/project'
import { NO_INSETS, type Insets, type PillPosition, type PillRect } from '../../domain/toolPill'
import { NO_PARTS, type ExpandedForm, type ExpandedParts } from '../../rendering/expandedSheet'
import { MARGIN_PX } from '../../rendering/marginSizes'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import MarginBeadsNeeded from './MarginBeadsNeeded.vue'
import MarginCorners from './MarginCorners.vue'
import MarginFoot from './MarginFoot.vue'
import MarginTools from './MarginTools.vue'
import MarginTopLine from './MarginTopLine.vue'
import { handBackExpandFocus } from './expandFocus'
import { useFrameTools } from './frameTools'
import type { FrameActions } from './frameActions'
import type { SheetCorners } from './sheetCorners'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  project: Project
  frame: FrameId
  actions: FrameActions
  editing: boolean
  rowHighlight?: boolean
  rowPress?: RowPress
  mirrorOnFrame?: boolean
  /** The Frame's settings popover is asked to open: everything it holds is already here, on a tablet behind ···. */
  popoverAsked?: boolean
  /** The save ring stands at the sheet's top-right: the top line ends left of it. */
  underRing?: boolean
  /** The Tool pill's side of the Frame, whose room the fit counts. */
  pillEdge?: PillPosition
  /** As the fit has it. */
  form: ExpandedForm
  /** The window the Frame's rows are seen in, left bare in the paper. */
  window?: Insets
  /** The Frame as it is seen, its numbers and needle with it, in the drawing area's px. */
  frameBox?: PillRect
  /** The Tool pill as it stands, in the same px: a tablet's Beads needed grows no further than its end. */
  pillBox?: PillRect
  exportOpen?: boolean
  /** On a tablet, in place of the top line. */
  corners?: SheetCorners
}>()

const emit = defineEmits<{
  'popover-opened': []
  /** The sheet's fixed parts, for the fit to work out the Frame's room. */
  parts: [parts: ExpandedParts]
}>()

const canvas = useCanvasBackground(() => props.project)
const deps = computed(() => controlDeps({ activeProject: () => props.project, frame: () => props.frame, canUndo: () => !!props.corners?.canUndo, canRedo: () => !!props.corners?.canRedo }))
const tools = useFrameTools(() => props.project, () => props.frame, {
  mirrorOn: () => !!props.mirrorOnFrame,
  actions: () => props.actions,
  // Export's panel and Margin color's popover are the tools' buttons' own.
  openExport: () => {},
  openColor: () => {},
})

/** With Name and size on the margin off, the sheet keeps its buttons, Beads needed and Letters. */
const named = computed(() => canvas.margin.titleBlock.value)

const rootEl = ref<HTMLElement>()
const topEl = ref<HTMLElement>()
/** A tablet's row of controls, as tall over a wide Frame whether it stands there now or not. */
const rowGaugeEl = ref<HTMLElement>()
const columnGaugeEl = ref<HTMLElement>()
const tilesEl = ref<HTMLElement>()
const footEl = ref<HTMLElement>()
const beadsContentEl = ref<HTMLElement>()
/** Its sizes are the tokens' the script needs in px: the pill's thickness, the legend's column and least height. */
const gaugeEl = ref<HTMLElement>()
const pillGaugeEl = ref<HTMLElement>()
const rootSize = useElementSize(rootEl)
const topSize = useElementSize(topEl, { box: 'border-box' })
const rowGaugeSize = useElementSize(rowGaugeEl)
const tilesSize = useElementSize(tilesEl, { box: 'border-box' })
const footSize = useElementSize(footEl)
const beadsSize = useElementSize(beadsContentEl, { box: 'border-box' })

const parts = ref<ExpandedParts>(NO_PARTS)
/** Where the top line's first tool icon starts: the column beside a long Frame grows no further. */
const toolsLeft = ref<number>()

watch(
  [rootSize.width, rootSize.height, topSize.height, rowGaugeSize.height, footSize.height, beadsSize.height, () => props.form, () => props.pillEdge],
  () => {
    const root = rootEl.value
    const top = topEl.value ?? rowGaugeEl.value
    const column = columnGaugeEl.value
    const foot = footEl.value
    const gauge = gaugeEl.value
    const beads = beadsContentEl.value
    if (!root || !top || !foot || !gauge || !beads || !root.clientWidth) return
    const icon = root.querySelector('.margin-top-tools svg')
    toolsLeft.value = icon ? ownLength(root, icon.getBoundingClientRect().left - root.getBoundingClientRect().left) : undefined
    const around = 2 * beads.offsetTop
    parts.value = {
      top: top.offsetTop + top.offsetHeight,
      ...(column ? { corner: { width: column.offsetWidth, height: column.offsetHeight } } : {}),
      bottom: root.clientHeight - foot.offsetTop,
      column: gauge.offsetWidth,
      // One line of it, however many it wraps to in the column: its place must not change what its place goes by.
      heading: (beads.querySelector<HTMLElement>('.margin-beads__switch')?.offsetHeight ?? 0) + around,
      // What the table holds, at most its headings, two rows and the Total: it grows from there into spare room.
      legend: Math.min(beads.offsetHeight + around, gauge.offsetHeight),
      pill: pillGaugeEl.value?.offsetWidth ?? 0,
      position: props.pillEdge,
    }
    emit('parts', parts.value)
  },
  { flush: 'post' },
)
const EDGE = MARGIN_PX.expanded.edge

/** Paper all round the window, so no bead shows past it and none is pressed there. */
const paperCut = computed(() => {
  const window = props.window ?? NO_INSETS
  const [top, right, bottom, left] = [window.top, window.right, window.bottom, window.left].map((side) => Math.max(0, side - EDGE))
  const [x, y] = [`calc(100% - ${right}px)`, `calc(100% - ${bottom}px)`]
  return `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${left}px ${top}px, ${left}px ${y}, ${x} ${y}, ${x} ${top}px, ${left}px ${top}px)`
})

/** Beside a long Frame on a tablet, the tools are tiles at the foot of Beads needed's column. */
const tiled = computed(() => !!props.corners && props.form === 'long')

/** Beads needed: one column beside a long Frame, else at the foot, growing up as far as the Frame or its pill. */
const beadsPlace = computed(() => {
  const { top, bottom, column, legend, pill } = parts.value
  const { pillGap, legendGap } = MARGIN_PX.expanded
  const { width, height } = { width: rootSize.width.value, height: rootSize.height.value }
  const box = props.frameBox
  const under = (side: PillPosition) => (props.pillEdge === side ? pill + pillGap : 0)
  if (tiled.value) {
    return { top: `${top}px`, bottom: `${bottom + tilesSize.height.value}px`, right: `${EDGE}px`, width: `${column}px` }
  }
  if (props.form === 'long') {
    // Its own padding (space-8) lies left of the icon.
    const icons = toolsLeft.value === undefined ? 0 : width - EDGE - toolsLeft.value + 2 * EDGE
    const free = box ? width - EDGE - (box.left + box.width + (under('right') || pillGap)) : 0
    return { top: `${top}px`, bottom: `${bottom}px`, right: `${EDGE}px`, width: `${Math.max(column, Math.min(icons, free))}px` }
  }
  const frameEnd = box ? box.top + box.height : height - (props.window?.bottom ?? 0)
  const pillEnd = props.corners && props.pillBox && (props.pillEdge === 'left' || props.pillEdge === 'right') ? props.pillBox.top + props.pillBox.height : 0
  const most = Math.max(legend, height - bottom - Math.max(frameEnd + under('bottom'), pillEnd) - legendGap)
  return { left: `${EDGE}px`, right: `${EDGE}px`, bottom: `${bottom}px`, maxHeight: `calc(${most}px + var(--replace-cover, 0px))` }
})

watch(
  () => props.popoverAsked,
  (asked) => asked && !props.corners && emit('popover-opened'),
  { immediate: true },
)

// Turned, a tablet's Export button goes, its panel with it.
watch(tiled, () => props.corners && props.exportOpen && props.actions.openExport('margin-export'))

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
  <div ref="rootEl" class="margin-expanded" :class="[`margin-expanded--${form}`, { 'margin-expanded--tiled': tiled }]" :style="style" :data-frame="frame" data-testid="margin-expanded">
    <div class="margin-expanded__paper" :style="{ clipPath: paperCut }" />
    <!-- The window itself, which takes no press: they go through to the beads. -->
    <div class="margin-expanded__window" :style="window && { top: `${window.top}px`, right: `${window.right}px`, bottom: `${window.bottom}px`, left: `${window.left}px` }" data-testid="margin-expanded-window" />
    <span ref="gaugeEl" class="margin-expanded__legend-gauge" aria-hidden="true" />
    <span ref="pillGaugeEl" class="margin-expanded__pill-gauge" aria-hidden="true" />
    <template v-if="corners">
      <span ref="rowGaugeEl" class="margin-expanded__row-gauge" aria-hidden="true" />
      <span ref="columnGaugeEl" class="margin-expanded__column-gauge" aria-hidden="true" />
      <MarginCorners
        :project="project"
        :frame="frame"
        :actions="actions"
        :items="tools.items.value"
        :deps="deps"
        :corners="corners"
        :column="tiled"
        :editing="editing"
        :export-open="exportOpen"
        :popover-asked="popoverAsked"
        @popover-opened="emit('popover-opened')"
      />
    </template>
    <div v-else ref="topEl" class="margin-expanded__top" :class="{ 'margin-expanded__top--under-ring': underRing }">
      <MarginTopLine
        :project="project"
        :frame="frame"
        :actions="actions"
        :items="tools.items.value"
        :deps="deps"
        :named="named"
        :editing="editing"
        :export-open="exportOpen"
      />
    </div>
    <div ref="beadsEl" class="margin-expanded__beads" :style="[beadsPlace, covered(beadsEl)]">
      <div ref="beadsContentEl">
        <MarginBeadsNeeded :project="project" :frame="frame" :actions="actions" foldable />
      </div>
    </div>
    <div v-if="tiled" ref="tilesEl" class="margin-expanded__tiles" :style="{ right: `${EDGE}px`, bottom: `${parts.bottom}px`, width: `${parts.column}px` }">
      <MarginTools :project="project" :frame="frame" :actions="actions" :items="tools.items.value" :deps="deps" :editing="editing" :export-open="exportOpen" tiles />
    </div>
    <div ref="footEl" class="margin-expanded__progress">
      <MarginFoot
        v-if="footSize.width.value"
        class="margin-expanded__foot"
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
/* The same paper the canvas draws, opaque, so the rows scroll under it; the window in it lets every press through
   to the beads. */
.margin-expanded {
  --swatch-gap: var(--margin-fill);
  --beads-table-ground: var(--margin-fill);
  --beads-table-line: var(--margin-line);
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  overflow: hidden;
  color: var(--ink);
  pointer-events: none;
}

.margin-expanded::after {
  content: '';
  position: absolute;
  inset: var(--space-4);
  border: 1px solid var(--margin-edge);
  border-radius: var(--margin-sheet-radius);
  box-shadow: 0 0 0 var(--space-16) var(--expanded-around);
}

.margin-expanded__paper,
.margin-expanded__top,
.margin-expanded__beads,
.margin-expanded__tiles,
.margin-expanded__progress {
  position: absolute;
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
  background: var(--margin-fill);
  pointer-events: auto;
}

.margin-expanded__paper {
  inset: var(--space-4);
}

.margin-expanded__window {
  position: absolute;
}

.margin-expanded__legend-gauge,
.margin-expanded__pill-gauge,
.margin-expanded__row-gauge,
.margin-expanded__column-gauge {
  position: absolute;
  visibility: hidden;
}

.margin-expanded__legend-gauge {
  width: calc(var(--legend-column) + 2 * var(--space-8));
  height: calc(var(--touch-target) + 2 * var(--panel-row-two-line-touch) + 2 * var(--panel-row-touch) + var(--space-16));
}

/* On a tablet, its three switches one a line. */
.margin-expanded--tiled .margin-expanded__legend-gauge {
  width: calc(var(--legend-column-touch) + 2 * var(--space-8));
}

.margin-expanded--tiled .margin-expanded__beads :deep(:is(.panel-section__end, .margin-beads__switches)) {
  flex: 1 1 100%;
  flex-direction: column;
  align-items: stretch;
  width: 100%;
  margin: 0;
}

.margin-expanded--tiled .margin-expanded__beads :deep(.margin-beads__switch) {
  justify-content: space-between;
}

.margin-expanded__tiles {
  padding: var(--space-8);
}

.margin-expanded__row-gauge {
  top: var(--space-4);
  height: var(--margin-phone-gutter);
}

/* The tools' second row, as MarginCorners has it. */
@media (max-width: 743px) {
  .margin-expanded__row-gauge {
    height: calc(2 * var(--margin-phone-gutter));
  }
}

.margin-expanded__column-gauge {
  width: calc(var(--space-8) + var(--margin-phone-gutter));
  height: calc(var(--space-4) + 3 * var(--margin-phone-gutter));
}

/* The pill and its line. */
.margin-expanded__pill-gauge {
  width: calc(var(--pill-thickness) + 2px);
}

.margin-expanded__top {
  top: var(--space-4);
  right: var(--space-4);
  left: var(--space-4);
  padding: var(--space-8);
}

.margin-expanded__top--under-ring {
  padding-right: calc(var(--touch-target) + var(--space-16));
}

.margin-expanded__beads {
  --beads-table-top: calc(-1 * var(--space-4));
  --beads-table-bottom: calc(-1 * var(--space-4));
  overflow: hidden auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
  padding: var(--space-4) var(--space-8);
  border-bottom: var(--replace-cover, 0px) solid var(--margin-fill);
}

.margin-expanded--long .margin-expanded__beads {
  --beads-table-bottom: calc(-1 * var(--space-8));
  padding-bottom: var(--space-8);
}

.margin-expanded__progress {
  right: var(--space-4);
  bottom: var(--space-4);
  left: var(--space-4);
  padding: var(--space-8) var(--space-8) var(--space-6);
}

.margin-expanded__foot {
  width: 100%;
}
</style>
