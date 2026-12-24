<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from '../../i18n/useI18n'
import { useElementSize } from '../../composables/ui/useElementSize'
import { useRovingFocus } from '../../composables/ui/useRovingFocus'
import { useMediaQuery } from '../../composables/ui/useMediaQuery'
import { useRotateCopy } from '../../composables/ui/useRotateCopy'
import { ownPoint } from '../../composables/ui/cssZoom'
import { type BarFitInput, fitItems } from '../../composables/tools/selectionBarFit'
import { areaBarPlacement, BAR_EDGE_PX, type BarBox, barOutOfView, type SelectionAnchor, selectionBarPlacement, type SheetArea } from '../../composables/tools/selectionBarPlacement'
import AppMenuItem from '../ui/AppMenuItem.vue'
import IconButton from '../ui/IconButton.vue'
import MenuButton from '../ui/MenuButton.vue'
import MirrorBarItems from './MirrorBarItems.vue'
import AreaMoveGrip from './AreaMoveGrip.vue'
import ReplaceColorButton from './ReplaceColorButton.vue'
import { controlAction, controlDeps, type ControlAction } from '../../composables/shell/controlRegistry'
import type { Project } from '../../domain/project'
import { colorsInScope } from '../../domain/replaceColor'
import { selectionExportable } from '../../domain/selectionExport'
import { isFrameLayer } from '../../domain/grid'
import type { ShelfRefusal } from '../../domain/shelf'
import { selectionHasBeads, selectionInFinishedRows, selectionLayer, type Selection } from '../../domain/selection'
import type { Rect } from '../../domain/canvas'
import type { MirrorFit, MirrorSetting, ShapeAxes } from '../../domain/mirror'

export interface MirrorBarState {
  setting: MirrorSetting
  summary: string
  rect?: Rect
  fit?: MirrorFit
  shape?: ShapeAxes
}

const props = withDefaults(defineProps<{
  selectionSummary?: string
  selection?: Selection
  /** In the canvas box's own pixels. */
  anchor?: SelectionAnchor
  /** The bar steps out of the way until the gesture, pan or pinch ends. */
  gesturing?: boolean
  /** While `gesturing`, shrink to the size readout in place instead of hiding. */
  sizeOnly?: boolean
  pasteArmed: boolean
  hasClipboard?: boolean
  shelfRefusal?: () => { reason: ShelfRefusal; technique?: string } | undefined
  project: Project
  canRemoveLine: boolean
  hasPaintColor?: boolean
  selectActive?: boolean
  /** The Replace color strip it opened is open. */
  replacing?: boolean
  /** In the same pixels as `anchor`: the bar keeps clear of it. */
  obstacle?: BarBox
  /** Given with no Selection, the bar is the Mirror bar, anchored to `mirrorAnchor` and shrunk to its readout while
   * `mirrorSizeOnly` and a gesture runs. */
  mirror?: MirrorBarState
  mirrorAnchor?: SelectionAnchor
  mirrorSizeOnly?: boolean
}>(), { hasPaintColor: true })

const emit = defineEmits<{
  'replace-color': []
  copy: []
  cut: []
  paste: []
  'add-to-shelf': []
  fill: []
  frame: []
  'clear-selection': []
  rotate: []
  'mirror-selection': []
  'export-selection': []
  'update:mirror': [setting: MirrorSetting]
  'close-mirror': []
  'select-all': []
  'remove-line': []
  'move-press': [event: PointerEvent, area: SheetArea]
  'move-key': [event: KeyboardEvent, area: SheetArea]
}>()

const { t } = useI18n()

const actions = {
  selectAll: controlAction('select-all'),
  copy: controlAction('copy'),
  cut: controlAction('cut'),
  paste: controlAction('tool-paste'),
  addToShelf: controlAction('add-to-shelf'),
  fill: controlAction('fill-selection'),
  frame: controlAction('frame-from-selection'),
  rotate: controlAction('rotate'),
  mirrorSelection: controlAction('mirror-selection'),
  exportSelection: controlAction('export-selection'),
  removeLine: controlAction('remove-line'),
  clear: controlAction('empty-selection'),
}

const deps = computed(() =>
  controlDeps({
    activeProject: () => props.project,
    hasSelection: () => props.selectionSummary !== undefined,
    selectionHasBeads: () => !!props.selection && selectionHasBeads(props.project, props.selection),
    selectionInFinishedRows: () => !!props.selection && selectionInFinishedRows(props.project, props.selection),
    hasClipboard: () => !!props.hasClipboard,
    shelfRefusal: () => props.shelfRefusal?.(),
    canRemoveSelectedLine: () => props.canRemoveLine,
    hasPaintColor: () => props.hasPaintColor,
    selectionOnFrame: () => !!props.selection && isFrameLayer(selectionLayer(props.selection)),
    selectionExportable: () => !!props.selection && selectionExportable(props.project, props.selection),
  }),
)

/** A stylus tap that selects must not also press a bar button: the bar is disabled this long after every new,
 * resized or moved Selection. Keyboard shortcuts don't read it. */
const ARMING_DELAY_MS = 350
const armed = ref(false)
let armingTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => props.selection && { ...props.selection },
  () => {
    armed.value = false
    clearTimeout(armingTimer)
    armingTimer = setTimeout(() => (armed.value = true), ARMING_DELAY_MS)
  },
  { immediate: true, deep: true },
)
onBeforeUnmount(() => clearTimeout(armingTimer))

/** The bar is hidden during a gesture, which would otherwise count them anew at each step. */
const colors = computed(() => (props.selection && !props.gesturing ? colorsInScope(props.project, { selection: props.selection }).map(({ hex }) => hex) : []))

const touch = useMediaQuery('(pointer: coarse)')
const iconSize = computed(() => (touch.value ? 18 : 16))

interface BarItem {
  id: string
  action: ControlAction
  group: number
  run: () => void
  danger?: boolean
}

const items = computed<BarItem[]>(() => {
  const showSelectAll = props.selectActive && !props.pasteArmed
  const list: BarItem[] = [
    ...(showSelectAll ? [{ id: 'select-all', action: actions.selectAll, group: 0, run: () => emit('select-all') }] : []),
    { id: 'copy', action: actions.copy, group: 1, run: () => emit('copy') },
    { id: 'cut', action: actions.cut, group: 1, run: () => emit('cut') },
    ...(props.hasClipboard ? [{ id: 'paste', action: actions.paste, group: 1, run: () => emit('paste') }] : []),
    { id: 'add-to-shelf', action: actions.addToShelf, group: 1, run: () => emit('add-to-shelf') },
  ]
  list.push({ id: 'fill', action: actions.fill, group: 2, run: () => emit('fill') })
  list.push({ id: 'frame', action: actions.frame, group: 2, run: () => emit('frame') })
  list.push({ id: 'rotate', action: actions.rotate, group: 2, run: rotateFromBar })
  list.push({ id: 'mirror-selection', action: actions.mirrorSelection, group: 2, run: () => emit('mirror-selection') })
  list.push({ id: 'export', action: actions.exportSelection, group: 2, run: () => emit('export-selection') })
  if (props.canRemoveLine) list.push({ id: 'remove-line', action: actions.removeLine, group: 2, run: () => emit('remove-line') })
  list.push({ id: 'clear', action: actions.clear, group: 3, run: () => emit('clear-selection'), danger: true })
  return list
})

// In px, in step with the CSS: `--space-2` between items and at each side, a 1px divider with 3px either side. The gap
// and the side padding are read from the bar where it is drawn, since touch spaces it wider.
const BAR_ITEM_GAP_PX = 2
const BAR_SIDE_PADDING_PX = 2
const BAR_DIVIDER_PX = 1 + 2 * 3
const CHIP_GAP_PX = 6

const rootEl = ref<HTMLElement>()
const roving = useRovingFocus(rootEl, { selector: '.context-bar__button, .context-bar__control', axis: () => 'horizontal', managesTabIndex: true })
const readoutEl = ref<HTMLElement>()
const replaceEl = ref<HTMLElement>()
// Placed by its outer edge: its padding and the dark theme's border count, or it would sit on what it keeps clear of.
const bar = useElementSize(rootEl, { box: 'border-box' })
const readout = useElementSize(readoutEl)
const replaceButton = useElementSize(replaceEl)

/** Undefined with no measured box (a test): everything then fits. */
function fitInput(readoutLead: number[]): BarFitInput | undefined {
  const viewport = props.anchor?.viewport.width
  if (!viewport || !readout.width.value || !bar.height.value) return undefined
  const style = rootEl.value ? getComputedStyle(rootEl.value) : undefined
  return {
    room: viewport - 2 * BAR_EDGE_PX,
    button: bar.height.value,
    gap: Number.parseFloat(style?.columnGap ?? '') || BAR_ITEM_GAP_PX,
    side: Number.parseFloat(style?.paddingLeft ?? '') || BAR_SIDE_PADDING_PX,
    divider: BAR_DIVIDER_PX,
    lead: [...(gripArea.value ? [bar.height.value] : []), ...readoutLead, replaceButton.width.value],
    groups: items.value.map((item) => item.group),
  }
}
/** When not every item fits beside the readout, it leaves the bar for a chip above it, so the bar's room goes to the
 * tools. */
const readoutChip = computed(() => {
  const input = fitInput([readout.width.value])
  return !mirrorShown.value && !!input && fitItems(input) < items.value.length
})
const shownCount = computed(() => {
  const input = fitInput(readoutChip.value ? [] : [readout.width.value])
  return input ? fitItems(input) : items.value.length
})
const shown = computed(() => items.value.slice(0, shownCount.value))
const folded = computed(() => items.value.slice(shownCount.value))

const mirrorShown = computed(() => props.selectionSummary === undefined && !!props.mirror)
/** None for a Piece's shape and the whole Frame, whose bars float. */
const sheetArea = computed<SheetArea | undefined>(() => {
  if (mirrorShown.value) return props.mirror!.setting.place?.layer === 'canvas' ? 'mirror' : undefined
  return props.selection && !props.selection.cells ? 'selection' : undefined
})
/** The sheet's, or a Piece's shape, whose bar floats and whose beads go with it. */
const gripArea = computed<SheetArea | undefined>(() => sheetArea.value ?? (!mirrorShown.value && props.selection?.cells ? 'selection' : undefined))
const readoutText = computed(() => (mirrorShown.value ? props.mirror!.summary : props.selectionSummary))
const chipIconSize = computed(() => (touch.value ? 18 : 16))

// Where the Mirror bar cannot fit the canvas box, first the readout drops (1), then the bar scrolls sideways (2);
// nothing folds away.
const mirrorFit = ref<0 | 1 | 2>(0)
const hostEl = computed(() => rootEl.value?.parentElement ?? undefined)
const host = useElementSize(hostEl)
watch(
  () => [mirrorShown.value, sheetArea.value, host.width.value, props.mirrorAnchor?.viewport.width, props.mirror?.setting.axes, props.mirror?.setting.mode, props.mirror?.shape] as const,
  async () => {
    mirrorFit.value = 0
    for (const next of [1, 2] as const) {
      await nextTick()
      const root = rootEl.value
      if (!mirrorShown.value || !root || root.scrollWidth <= root.clientWidth + 1) return
      mirrorFit.value = next
    }
  },
  { immediate: true, deep: true, flush: 'post' },
)

const placedAnchor = computed(() => (mirrorShown.value ? props.mirrorAnchor : props.anchor))
const placement = computed<{ left: number; top: number; below: boolean } | undefined>(() => {
  const anchor = placedAnchor.value
  if (!anchor) return undefined
  const size = { width: bar.width.value, height: bar.height.value }
  if (sheetArea.value) return areaBarPlacement(anchor.box, size, anchor.viewport, props.obstacle)
  // The whole Frame's bar never flips back over its band's tools.
  const keepSide = mirrorShown.value && props.mirror!.setting.place?.layer === 'frame'
  return selectionBarPlacement(anchor.box, size, anchor.viewport, props.obstacle, { keepSide })
})
/** On the side of the bar away from its Selection; where the canvas box has no room there, on the other. */
const chipBelow = computed(() => {
  const at = placement.value
  const viewport = placedAnchor.value?.viewport
  if (!at || !viewport) return false
  const room = bar.height.value + CHIP_GAP_PX
  return at.below ? at.top + bar.height.value + room + BAR_EDGE_PX <= viewport.height : at.top - room < BAR_EDGE_PX
})
/** Wholly outside the canvas box: hidden, so Tab never reaches it. */
const away = computed(() => {
  const at = placement.value
  const viewport = placedAnchor.value?.viewport
  return !!at && !!viewport && barOutOfView(at, { width: bar.width.value, height: bar.height.value }, viewport)
})
const placedStyle = computed(() => {
  const at = placement.value
  if (!at) return undefined
  return { left: `${at.left}px`, top: `${at.top}px`, ...(away.value ? { visibility: 'hidden' as const } : {}) }
})

const isDisabled = (item: BarItem) => !armed.value || (item.action.enabled ? !item.action.enabled(deps.value) : false)
const disabledReason = (item: BarItem) => (armed.value && isDisabled(item) ? item.action.disabledBody?.(t.value, deps.value) : undefined)

const compact = computed(() => !!props.gesturing && (mirrorShown.value ? !!props.mirrorSizeOnly : !!props.sizeOnly && props.selectionSummary !== undefined))
const showing = computed(() => props.selectionSummary !== undefined || mirrorShown.value)

/** The copy waits where Rotate was pressed while the turned Selection takes the bar away. Nothing plays as the
 * Selection turns, so the bar's own button takes over the moment it is back under it. */
const rotateCopy = useRotateCopy({ handOverMs: 0 })
/** In the px of the box the bar is placed in, which the copy keeps however the bar moves. */
function inHost(x: number, y: number): { left: number; top: number } {
  const at = ownPoint(hostEl.value, { clientX: x, clientY: y })
  return { left: at.x, top: at.y }
}
/** A pointer's press leaves the copy over the button, or centred where the "…" item was pressed. */
function rotateFromBar(): void {
  const press = rotateCopy.takePress()
  emit('rotate')
  if (!press) return
  const size = bar.height.value
  const at = inHost(press.at.x, press.at.y)
  const place = press.button ? inHost(press.button.left, press.button.top) : { left: at.left - size / 2, top: at.top - size / 2 }
  rotateCopy.pressed({ ...place, scale: 1 }, press.touch)
}
/** The bar's arming wait is for a tap that selects, which this is not. */
function rotateFromCopy(): void {
  emit('rotate')
  rotateCopy.pressedAgain()
}
const copyStyle = computed(() => {
  const place = rotateCopy.place.value
  return place ? { left: `${place.left}px`, top: `${place.top}px` } : {}
})
function handOverIfUnder(): void {
  const own = rootEl.value?.querySelector('[data-rotate-from="button"]')?.getBoundingClientRect()
  rotateCopy.ownAt(own && inHost(own.left, own.top))
}
watch(placement, handOverIfUnder, { flush: 'post' })
watch(
  () => props.selectionSummary !== undefined && !props.gesturing && !props.pasteArmed,
  (stays) => stays || rotateCopy.drop(),
)
</script>

<template>
  <div
    v-if="showing"
    ref="rootEl"
    v-show="!gesturing || compact"
    class="context-bar"
    :class="{ 'context-bar--placed': placement, 'context-bar--below': placement?.below, 'context-bar--area': sheetArea, 'context-bar--mirror': mirrorShown, 'context-bar--scrolls': mirrorShown && mirrorFit === 2 && !compact }"
    :style="placedStyle"
    role="toolbar"
    :aria-label="mirrorShown ? t.mirror.title : t.contextBar.label"
    :data-testid="mirrorShown ? 'mirror-bar' : 'context-bar'"
    @keydown="roving.onKeydown"
    @focusin="roving.onFocusin"
    @pointerdown.capture="rotateCopy.notePress"
    @keydown.capture="rotateCopy.forgetPress"
  >
    <AreaMoveGrip v-if="gripArea" v-show="!compact" :area="gripArea" :piece="!!selection?.cells" @press="emit('move-press', $event, gripArea)" @key="emit('move-key', $event, gripArea)" />
    <span
      v-show="!mirrorShown || mirrorFit === 0 || compact"
      ref="readoutEl"
      class="context-bar__size"
      :class="{ 'context-bar__size--chip': readoutChip && !compact, 'context-bar__size--chip-below': readoutChip && !compact && chipBelow }"
      data-testid="context-bar-size"
    >{{ readoutText }}</span>
    <span v-if="!mirrorShown" v-show="!compact" ref="replaceEl" class="context-bar__replace">
      <ReplaceColorButton :colors="colors" :open="!!replacing" :deps="deps" :icon-size="iconSize" :armed="armed" @press="emit('replace-color')" />
    </span>
    <MirrorBarItems
      v-if="mirrorShown"
      v-show="!compact"
      :setting="mirror!.setting"
      :fit="mirror!.fit"
      :shape="mirror!.shape"
      :icon-size="chipIconSize"
      @update:setting="emit('update:mirror', $event)"
      @close="emit('close-mirror')"
    />
    <template v-for="(item, index) in mirrorShown ? [] : shown" :key="item.id">
      <span v-if="index === 0 || shown[index - 1].group !== item.group" v-show="!compact" class="context-bar__divider" aria-hidden="true" />
      <IconButton
        v-show="!compact"
        class="context-bar__button"
        :class="{ 'context-bar__button--danger': item.danger }"
        :icon-size="iconSize"
        :action="item.action"
        :deps="deps"
        :disabled="armed ? undefined : true"
        :data-testid="`context-bar-${item.id}`"
        :data-rotate-from="item.id === 'rotate' ? 'button' : undefined"
        @click="item.run()"
      />
    </template>
    <template v-if="!mirrorShown && folded.length">
      <span v-show="!compact" class="context-bar__divider" aria-hidden="true" />
      <MenuButton v-show="!compact" class="context-bar__button" icon="more" icon-only :label="t.contextBar.moreLabel" align="end" data-testid="context-bar-more">
        <AppMenuItem
          v-for="item in folded"
          :key="item.id"
          :icon="item.action.icon"
          :disabled="isDisabled(item)"
          :name="item.action.name(t)"
          :disabled-body="disabledReason(item)"
          :data-testid="`context-bar-more-${item.id}`"
          :data-rotate-from="item.id === 'rotate' ? 'menu' : undefined"
          @select="item.run()"
        >
          {{ item.action.name(t) }}
        </AppMenuItem>
      </MenuButton>
    </template>
  </div>
  <!-- Hidden from Tab and screen readers, so Rotate is there once: the bar's own button is the keyboard's. -->
  <div
    v-if="rotateCopy.place.value"
    :ref="rotateCopy.copyEl"
    class="context-bar__rotate-copy"
    :class="{ 'context-bar__rotate-copy--leaving': rotateCopy.leaving.value }"
    :style="copyStyle"
    data-testid="context-bar-rotate-copy"
    aria-hidden="true"
    @pointerenter="rotateCopy.enter"
    @pointerleave="rotateCopy.leave"
  >
    <IconButton class="context-bar__button" :icon-size="iconSize" :action="actions.rotate" :deps="deps" tabindex="-1" @pointerdown="rotateCopy.noteCopyPress" @mousedown.prevent @click="rotateFromCopy" />
  </div>
</template>

<style scoped>
.context-bar {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  box-sizing: border-box;
  height: var(--selbar-height);
  padding: 0 var(--space-2);
  color: var(--canvas);
  background: var(--ink);
  border-radius: var(--radius-sm);
  box-shadow: var(--elevation-3);
}

:root[data-theme='dark'] .context-bar {
  border: 1px solid var(--line-strong);
  box-shadow: none;
}

/* The items stand `touch-target` apart, so each button's hit area lies over no other's, and the ends' pads stay
   inside the bar, so they never make the Mirror bar scroll. */
@media (pointer: coarse) {
  .context-bar {
    gap: calc(var(--touch-target) - var(--selbar-height-touch));
    height: var(--selbar-height-touch);
    padding: 0 calc((var(--touch-target) - var(--selbar-height-touch)) / 2);
  }
}

.context-bar--placed {
  position: absolute;
  z-index: var(--z-context-bar);
  max-width: calc(100% - 2 * var(--space-8));
}

/* Under the Selection bar where the two meet, until it takes focus: a bar reached by Tab is never hidden. */
.context-bar--placed.context-bar--mirror:not(:focus-within) {
  z-index: calc(var(--z-context-bar) - 1);
}

.context-bar--scrolls {
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}

.context-bar__size {
  flex: none;
  padding: 0 var(--space-6);
  font: var(--type-meta);
  color: color-mix(in srgb, var(--canvas) 74%, transparent);
  white-space: nowrap;
}

/* Out of the bar's flow, so the bar's room goes to the tools. Its 6px gap is in step with CHIP_GAP_PX. */
.context-bar__size--chip {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  display: flex;
  align-items: center;
  height: 100%;
  background: var(--ink);
  border-radius: var(--radius-sm);
  box-shadow: var(--elevation-3);
  transform: translateX(-50%);
}

.context-bar__size--chip-below {
  top: calc(100% + 6px);
  bottom: auto;
}

:root[data-theme='dark'] .context-bar__size--chip {
  border: 1px solid var(--line-strong);
  box-shadow: none;
}

.context-bar__divider {
  flex: none;
  width: 1px;
  height: var(--space-16);
  margin: 0 var(--selbar-divider-margin);
  background: color-mix(in srgb, var(--canvas) 28%, transparent);
}

.context-bar :deep(.context-bar__button) {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--selbar-height);
  min-width: var(--hit-min);
  height: var(--selbar-height);
  padding: 0;
  color: inherit;
  background: none;
  border: 0;
  border-radius: var(--radius-sm);
}

@media (pointer: coarse) {
  .context-bar :deep(.context-bar__button) {
    width: var(--selbar-height-touch);
    height: var(--selbar-height-touch);
  }
}

/* As wide as the colors in it. */
.context-bar__replace {
  display: flex;
  flex: none;
}

.context-bar__replace :deep(.context-bar__button) {
  gap: var(--space-4);
  width: auto;
  min-width: var(--selbar-height);
  padding: 0 var(--space-6);
}

@media (pointer: coarse) {
  .context-bar__replace :deep(.context-bar__button) {
    min-width: var(--selbar-height-touch);
  }
}

/* Parallel to the bar's corners: across, `radius-sm` less the side padding (and dark's line), never under
   `radius-xs`; up and down they reach the bar's edge, so `radius-sm`. */
.context-bar > :deep(:first-child .area-move-grip) {
  border-top-left-radius: calc(var(--radius-sm) - var(--space-2)) var(--radius-sm);
  border-bottom-left-radius: calc(var(--radius-sm) - var(--space-2)) var(--radius-sm);
}

.context-bar > :deep(:last-child .context-bar__button) {
  border-top-right-radius: calc(var(--radius-sm) - var(--space-2)) var(--radius-sm);
  border-bottom-right-radius: calc(var(--radius-sm) - var(--space-2)) var(--radius-sm);
}

:root[data-theme='dark'] .context-bar > :deep(:first-child .area-move-grip) {
  border-top-left-radius: calc(var(--radius-sm) - var(--space-2) - 1px) var(--radius-sm);
  border-bottom-left-radius: calc(var(--radius-sm) - var(--space-2) - 1px) var(--radius-sm);
}

:root[data-theme='dark'] .context-bar > :deep(:last-child .context-bar__button) {
  border-top-right-radius: calc(var(--radius-sm) - var(--space-2) - 1px) var(--radius-sm);
  border-bottom-right-radius: calc(var(--radius-sm) - var(--space-2) - 1px) var(--radius-sm);
}

@media (pointer: coarse) {
  .context-bar > :deep(:first-child .area-move-grip) {
    border-top-left-radius: calc(var(--radius-sm) - (var(--touch-target) - var(--selbar-height-touch)) / 2) var(--radius-sm);
    border-bottom-left-radius: calc(var(--radius-sm) - (var(--touch-target) - var(--selbar-height-touch)) / 2) var(--radius-sm);
  }

  .context-bar > :deep(:last-child .context-bar__button) {
    border-top-right-radius: calc(var(--radius-sm) - (var(--touch-target) - var(--selbar-height-touch)) / 2) var(--radius-sm);
    border-bottom-right-radius: calc(var(--radius-sm) - (var(--touch-target) - var(--selbar-height-touch)) / 2) var(--radius-sm);
  }

  :root[data-theme='dark'] .context-bar > :deep(:first-child .area-move-grip) {
    border-top-left-radius: var(--radius-xs) var(--radius-sm);
    border-bottom-left-radius: var(--radius-xs) var(--radius-sm);
  }

  :root[data-theme='dark'] .context-bar > :deep(:last-child .context-bar__button) {
    border-top-right-radius: var(--radius-xs) var(--radius-sm);
    border-bottom-right-radius: var(--radius-xs) var(--radius-sm);
  }
}

.context-bar :deep(.context-bar__button--danger) {
  color: var(--selbar-danger);
}

.context-bar :deep(.context-bar__button[aria-disabled='true']) {
  color: inherit;
  background: none;
  opacity: 0.5;
}

.context-bar__rotate-copy {
  --copy-side: var(--space-2);
  --copy-edge: 0px;

  position: absolute;
  z-index: calc(var(--z-context-bar) + 1);
  display: flex;
  margin: calc(-1 * var(--copy-edge)) 0 0 calc(-1 * (var(--copy-side) + var(--copy-edge)));
  padding: 0 var(--copy-side);
  color: var(--canvas);
  background: var(--ink);
  border-radius: var(--radius-sm);
  box-shadow: var(--elevation-3);
  pointer-events: auto;
  transition: opacity var(--rotate-copy-fade) var(--ease-in);
}

:root[data-theme='dark'] .context-bar__rotate-copy {
  --copy-edge: 1px;

  border: 1px solid var(--line-strong);
  box-shadow: none;
}

@media (pointer: coarse) {
  .context-bar__rotate-copy {
    --copy-side: calc((var(--touch-target) - var(--selbar-height-touch)) / 2);
  }
}

.context-bar__rotate-copy--leaving {
  opacity: 0;
}

.context-bar__rotate-copy :deep(.context-bar__button) {
  display: flex;
  align-items: center;
  justify-content: center;
  width: var(--selbar-height);
  min-width: var(--hit-min);
  height: var(--selbar-height);
  padding: 0;
  color: inherit;
  background: none;
  border: 0;
  border-radius: calc(var(--radius-sm) - var(--copy-side) - var(--copy-edge)) var(--radius-sm);
}

/* As the bar's end buttons: never under `radius-xs` across (touch's wider sides in dark). */
@media (pointer: coarse) {
  :root[data-theme='dark'] .context-bar__rotate-copy :deep(.context-bar__button) {
    border-radius: var(--radius-xs) var(--radius-sm);
  }
}

@media (pointer: coarse) {
  .context-bar__rotate-copy :deep(.context-bar__button) {
    width: var(--selbar-height-touch);
    height: var(--selbar-height-touch);
  }
}

.context-bar__rotate-copy :deep(.context-bar__button[aria-disabled='true']) {
  opacity: 0.5;
}

@media (hover: hover) {
  .context-bar__rotate-copy :deep(.context-bar__button:hover:not([aria-disabled='true'])) {
    background: color-mix(in srgb, var(--canvas) 12%, transparent);
  }
}

.context-bar__rotate-copy :deep(.context-bar__button:active:not([aria-disabled='true'])) {
  background: color-mix(in srgb, var(--canvas) 20%, transparent);
}

/* One set of states for every control in either bar, written to win over the icon button's own hover fill. "On" is
   only dimmed by hover and press, so its icon or text stays readable. */
@media (hover: hover) {
  .context-bar :deep(:is(.context-bar__button, .context-bar__control, .area-move-grip):hover:not([aria-disabled='true'])) {
    background: color-mix(in srgb, var(--canvas) 12%, transparent);
  }

  .context-bar :deep(:is(.context-bar__control:is([aria-pressed='true'], [aria-checked='true']), .replace-color-button[aria-expanded='true']):hover:not([aria-disabled='true'])) {
    background: color-mix(in srgb, var(--canvas) 86%, var(--ink));
  }
}

.context-bar :deep(:is(.context-bar__button, .context-bar__control, .area-move-grip):active:not([aria-disabled='true'])) {
  background: color-mix(in srgb, var(--canvas) 20%, transparent);
}

.context-bar :deep(:is(.context-bar__control:is([aria-pressed='true'], [aria-checked='true']), .replace-color-button[aria-expanded='true'])) {
  color: var(--ink);
  background: var(--canvas);
}

.context-bar :deep(:is(.context-bar__control:is([aria-pressed='true'], [aria-checked='true']), .replace-color-button[aria-expanded='true']):active:not([aria-disabled='true'])) {
  background: color-mix(in srgb, var(--canvas) 72%, var(--ink));
}

.context-bar :deep(:is(.context-bar__button, .context-bar__control, .area-move-grip):focus-visible) {
  outline: var(--focus-width) solid var(--canvas);
  outline-offset: var(--focus-offset);
}
</style>
