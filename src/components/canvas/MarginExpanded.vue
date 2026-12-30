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
import { NO_INSETS, type Insets, type PillPosition, type PillRect } from '../../domain/toolPill'
import { expandedForm, frameShapeAsSeen, type ExpandedForm, type ExpandedParts } from '../../rendering/expandedSheet'
import { MARGIN_PX } from '../../rendering/marginSizes'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import MarginBeadsNeeded from './MarginBeadsNeeded.vue'
import MarginFoot from './MarginFoot.vue'
import MarginTopLine from './MarginTopLine.vue'
import { handBackExpandFocus } from './expandFocus'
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
  /** The Tool pill's side of the Frame, whose room the fit counts. */
  pillEdge?: PillPosition
  /** As the fit has it; the sheet's own where none is given. */
  form?: ExpandedForm
  /** The window the Frame's rows are seen in, left bare in the paper. */
  window?: Insets
  /** The Frame as it is seen, in the drawing area's px. */
  frameBox?: PillRect
  exportOpen?: boolean
}>()

const emit = defineEmits<{
  'popover-opened': []
  /** The sheet's fixed parts, for the fit to work out the Frame's room. */
  parts: [parts: ExpandedParts]
}>()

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
const topEl = ref<HTMLElement>()
const footEl = ref<HTMLElement>()
const beadsContentEl = ref<HTMLElement>()
/** Its sizes are the tokens' the script needs in px: the pill's thickness, the legend's column and least height. */
const gaugeEl = ref<HTMLElement>()
const pillGaugeEl = ref<HTMLElement>()
const rootSize = useElementSize(rootEl)
const topSize = useElementSize(topEl, { box: 'border-box' })
const footSize = useElementSize(footEl)
const beadsSize = useElementSize(beadsContentEl, { box: 'border-box' })

const form = computed<ExpandedForm>(() => props.form ?? expandedForm(frameShapeAsSeen(props.project, props.frame), { width: rootSize.width.value, height: rootSize.height.value }))

const parts = ref<ExpandedParts>({ top: 0, bottom: 0, legend: 0, pill: 0 })
/** Where the top line's first tool icon starts: the column beside a long Frame grows no further. */
const toolsLeft = ref<number>()

watch(
  [rootSize.width, rootSize.height, topSize.height, footSize.height, beadsSize.height, form, () => props.pillEdge],
  () => {
    const root = rootEl.value
    const top = topEl.value
    const foot = footEl.value
    const gauge = gaugeEl.value
    const beads = beadsContentEl.value
    if (!root || !top || !foot || !gauge || !beads || !root.clientWidth) return
    const icon = root.querySelector('.margin-top-tools svg')
    toolsLeft.value = icon ? ownLength(root, icon.getBoundingClientRect().left - root.getBoundingClientRect().left) : undefined
    // Beside: the column. Under: what the table holds, at least its headings, two rows and the Total where it holds as much.
    const held = beads.offsetHeight + 2 * beads.offsetTop
    const most = form.value === 'stacked' ? Math.max(gauge.offsetHeight, root.clientHeight * STACKED_SHARE) : gauge.offsetHeight
    parts.value = {
      top: top.offsetTop + top.offsetHeight,
      bottom: root.clientHeight - foot.offsetTop,
      legend: form.value === 'long' ? gauge.offsetWidth : Math.min(held, most),
      pill: pillGaugeEl.value?.offsetWidth ?? 0,
      position: props.pillEdge,
    }
    emit('parts', parts.value)
  },
  { flush: 'post' },
)
/** The sheet's edge lies this far inside the drawing area. */
const EDGE = 4
/** Of the height: the most Beads needed takes under a long Frame in a narrow window. */
const STACKED_SHARE = 0.4

/** Paper all round the window, so no bead shows past it and none is pressed there. */
const paperCut = computed(() => {
  const window = props.window ?? NO_INSETS
  const [top, right, bottom, left] = [window.top, window.right, window.bottom, window.left].map((side) => Math.max(0, side - EDGE))
  const [x, y] = [`calc(100% - ${right}px)`, `calc(100% - ${bottom}px)`]
  return `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${left}px ${top}px, ${left}px ${y}, ${x} ${y}, ${x} ${top}px, ${left}px ${top}px)`
})

/** Beads needed: at the foot under a wide Frame, growing up as far as its pill; one column beside a long one; along
 * the foot when narrow. */
const beadsPlace = computed(() => {
  const { top, bottom, legend, pill } = parts.value
  const { pillGap, legendGap } = MARGIN_PX.expanded
  const { width, height } = { width: rootSize.width.value, height: rootSize.height.value }
  const box = props.frameBox
  const under = (side: PillPosition) => (props.pillEdge === side ? pill + pillGap : 0)
  if (form.value === 'long') {
    // Its own padding (space-8) lies left of the icon.
    const icons = toolsLeft.value === undefined ? 0 : width - EDGE - toolsLeft.value + 2 * EDGE
    const free = box ? width - EDGE - (box.left + box.width + (under('right') || pillGap)) : 0
    return { top: `${top}px`, bottom: `${bottom}px`, right: `${EDGE}px`, width: `${Math.max(legend, Math.min(icons, free))}px` }
  }
  const sides = { left: `${EDGE}px`, right: `${EDGE}px`, bottom: `${bottom}px` }
  if (form.value === 'stacked') return { ...sides, height: `${legend}px` }
  const window = props.window ?? NO_INSETS
  const frameEnd = box ? Math.min(height - window.bottom, Math.max(window.top, box.top + box.height)) : height - window.bottom
  const most = Math.max(legend, height - bottom - frameEnd - under('bottom') - legendGap)
  return { ...sides, maxHeight: `calc(${most}px + var(--replace-cover, 0px))` }
})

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
  <div ref="rootEl" class="margin-expanded" :class="`margin-expanded--${form}`" :style="style" :data-frame="frame" data-testid="margin-expanded">
    <div class="margin-expanded__paper" :style="{ clipPath: paperCut }" />
    <!-- The window itself, which takes no press: they go through to the beads. -->
    <div class="margin-expanded__window" :style="window && { top: `${window.top}px`, right: `${window.right}px`, bottom: `${window.bottom}px`, left: `${window.left}px` }" data-testid="margin-expanded-window" />
    <span ref="gaugeEl" class="margin-expanded__legend-gauge" aria-hidden="true" />
    <span ref="pillGaugeEl" class="margin-expanded__pill-gauge" aria-hidden="true" />
    <div ref="topEl" class="margin-expanded__top" :class="{ 'margin-expanded__top--under-ring': underRing }">
      <MarginTopLine
        :project="project"
        :frame="frame"
        :actions="actions"
        :items="tools.items.value"
        :deps="deps"
        :named="named"
        :touch="coarse"
        :editing="editing"
        :export-open="exportOpen"
      />
    </div>
    <div ref="beadsEl" class="margin-expanded__beads" :style="[beadsPlace, covered(beadsEl)]">
      <div ref="beadsContentEl">
        <MarginBeadsNeeded :project="project" :frame="frame" :actions="actions" foldable />
      </div>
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
.margin-expanded__pill-gauge {
  position: absolute;
  visibility: hidden;
}

.margin-expanded__legend-gauge {
  width: calc(var(--legend-column) + 2 * var(--space-8));
  height: calc(var(--touch-target) + 2 * var(--panel-row-two-line-touch) + 2 * var(--panel-row-touch) + var(--space-16));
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

/* Up by what the Replace color strip covers, so the table keeps its height over it. */
.margin-expanded--stacked .margin-expanded__beads {
  margin-top: calc(-1 * var(--replace-cover, 0px));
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
