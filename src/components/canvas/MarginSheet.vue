<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ownPoint } from '../../composables/ui/cssZoom'
import { controlAction, controlDeps } from '../../composables/shell/controlRegistry'
import { overlapsSelectionHandles, type BarBox, type FrameAnchor } from '../../composables/tools/selectionBarPlacement'
import { useElementSize } from '../../composables/ui/useElementSize'
import { useMediaQuery } from '../../composables/ui/useMediaQuery'
import { useRovingFocus } from '../../composables/ui/useRovingFocus'
import type { Project } from '../../domain/project'
import { useI18n } from '../../i18n/useI18n'
import { marginForm, marginScale, type MarginForm } from '../../rendering/marginForm'
import { MARGIN_PX } from '../../rendering/marginSizes'
import { bandTools, type BandFit, type BandToolId } from '../../rendering/marginBand'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import IconButton from '../ui/IconButton.vue'
import MarginColorPopover from './MarginColorPopover.vue'
import MarginFrameTools from './MarginFrameTools.vue'
import { takeExpandFocus } from './expandFocus'
import { useFrameTools } from './frameTools'
import MarginMoveBar from './MarginMoveBar.vue'
import MarginFoot from './MarginFoot.vue'
import MarginTopFacts from './MarginTopFacts.vue'
import type { RowPress } from '../../composables/project/useRowOps'
import type { FrameId } from '../../domain/grid'
import { frameById } from '../../domain/layerRecord'
import { useRotateCopy } from '../../composables/ui/useRotateCopy'
import { FRAME_TURN_MS } from '../../rendering/frameTurn'
import type { FrameActions } from './frameActions'

// Lies over the sheet the canvas draws. The controls keep their layout and scale with the zoom; under the floor, bare,
// only the Move bar and its two buttons are left.
const props = defineProps<{
  project: Project
  frame: FrameId
  actions: FrameActions
  anchor: FrameAnchor
  /** The sheet of a Frame carried over this one: nothing of this one shows through it. */
  under?: BarBox
  editing: boolean
  /** So the Move bar knows when its drag has ended. */
  pressing: boolean
  rowHighlight?: boolean
  rowPress?: RowPress
  exportOpen?: boolean
  /** The Selection's handles win a press where the sheet's controls lie over them. */
  selection?: BarBox
  mirrorOnFrame?: boolean
  /** The canvas view is not yet set for its area: the sheet's place is a stand-in until it is. */
  placing?: boolean
  /** From elsewhere: the Frame stays toast's Open Frame. */
  popoverAsked?: boolean
}>()

const emit = defineEmits<{ 'move-press': [event: PointerEvent]; key: [event: KeyboardEvent]; 'popover-opened': [] }>()

const { t } = useI18n()
const own = computed(() => props.frame)
const deps = computed(() => controlDeps({ activeProject: () => props.project, frame: () => own.value }))
const frameTools = useFrameTools(() => props.project, () => own.value, {
  mirrorOn: () => !!props.mirrorOnFrame,
  actions: () => ({ ...props.actions, rotate: rotateFromBand }),
  openExport: () => props.actions.openExport('margin-frame-tools'),
  openColor: () => (colorOpen.value = true),
})
const toolIds = frameTools.ids
/** The ··· popover holds every tool, the band's own among them as second triggers. */
const menuItems = frameTools.items
const controls = { expand: controlAction('expand-frame'), ...frameTools.controls }

const frame = computed(() => frameById(props.project, own.value))

const canvas = useCanvasBackground(() => props.project)
const touch = useMediaQuery('(pointer: coarse)')
/** Unseen until the canvas view is set and two frames after: the line of facts and the foot first measure themselves
 * and step down to the forms that fit, so the sheet is first seen where it stays, in the forms it keeps. */
const arriving = ref(true)
watch(
  () => props.placing,
  (placing) => {
    if (placing) return
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(() => (arriving.value = false)))
    else arriving.value = false
  },
  { immediate: true },
)
/** Past any control that stands outside its sheet. */
const CLIP_REACH_PX = 9999
/** All but `hole`, in `sheet`'s own px; both lie in the drawing before the Table turn, so a leaning Table's agree. */
function clipRound(sheet: BarBox, hole: BarBox): string {
  const [left, top, far] = [hole.left - sheet.left, hole.top - sheet.top, CLIP_REACH_PX]
  return `path(evenodd, "M${-far} ${-far}H${far}V${far}H${-far}Z M${left} ${top}h${hole.width}v${hole.height}h${-hole.width}Z")`
}
/** Its lines are in the tint that reads on the margin color. */
const sheetStyle = computed(() => {
  const { sheet, tilt, viewport } = props.anchor
  // A Canvas leaning off its quarter turn turns the sheet with it, about the middle the drawing turns on.
  const leaning = tilt ? { transform: `rotate(${tilt}deg)`, transformOrigin: `${viewport.width / 2 - sheet.left}px ${viewport.height / 2 - sheet.top}px` } : {}
  return { left: `${sheet.left}px`, top: `${sheet.top}px`, width: `${sheet.width}px`, height: `${sheet.height}px`, '--margin-line': canvas.projectTheme.value.margin.line, ...(props.under ? { clipPath: clipRound(sheet, props.under) } : {}), ...leaning }
})

const form = computed<MarginForm>(() => marginForm(props.anchor.band))
/** The band's row and the foot are laid out in the drafting sheet's px and scaled with the beads, so the fitting
 * below measures in those px too. */
const scale = computed(() => marginScale(props.anchor.band))

/** In screen px at the sheet's scale. */
const place = computed(() => {
  const { top, side, border } = MARGIN_PX.place
  return { top: top * scale.value, side: side * scale.value, border: border * scale.value }
})
const scaledFrom = (origin: string) => ({ transform: `scale(${scale.value})`, transformOrigin: origin })

/** From the sheet's bottom-left corner, clear of the inner border. */
const footInset = computed(() => ({ side: MARGIN_PX.foot.side * scale.value, edge: MARGIN_PX.foot.bottom * scale.value }))
/** In screen px; in drafting px it is what the facts and Row progress fit into. */
const footRoom = computed(() => Math.max(0, props.anchor.sheet.width - 2 * footInset.value.side))
const footRoomAt1 = computed(() => footRoom.value / scale.value)

const foot = ref<InstanceType<typeof MarginFoot>>()
const footSize = useElementSize(computed(() => foot.value?.$el as HTMLElement | undefined))
// Always the bottom-left as seen, whatever the Canvas or the Frame is turned: it never shares the top band with the
// row.
const footStyle = computed(() => ({
  left: `${footInset.value.side}px`,
  bottom: `${footInset.value.edge}px`,
  width: `${footRoomAt1.value}px`,
  ...scaledFrom('0 100%'),
}))

/** In screen px. */
const bandRoom = computed(() => Math.max(0, props.anchor.sheet.width - 2 * place.value.side))
const bandLeft = computed(() => place.value.side)

const titleOn = computed(() => canvas.margin.titleBlock.value && !!frame.value)
const bandFit = computed<BandFit | undefined>(() =>
  form.value === 'bare' ? undefined : bandTools({
    tools: toolIds.value,
    room: bandRoom.value / scale.value,
    touch: touch.value,
  }),
)
const onBand = (id: BandToolId) => !!bandFit.value?.onBand.includes(id)
/** Only with a mouse and another tool before Remove Frame, as `bandRowWidth` counts it. */
const dividerShown = computed(() => !touch.value && (bandFit.value?.onBand.length ?? 0) > 1)
const rowTop = computed(() => place.value.top)
/** In drafting px. */
const rowHeight = MARGIN_PX.tool
const bandStyle = computed(() => ({ top: `${rowTop.value}px`, left: `${bandLeft.value}px`, width: `${bandRoom.value / scale.value}px`, height: `${rowHeight}px`, ...scaledFrom('0 0') }))

const line = MARGIN_PX.facts
/** In drafting px. */
const lineRoom = computed(() => bandRoom.value / scale.value - line.indent)
const lineTop = computed(() => rowTop.value + (rowHeight + line.gap) * scale.value)
const lineLeft = computed(() => bandLeft.value + line.indent * scale.value)
const lineStyle = computed(() => ({ top: `${lineTop.value}px`, left: `${lineLeft.value}px`, width: `${lineRoom.value}px`, height: `${line.height}px`, ...scaledFrom('0 0') }))
/** Where the sheet has its tools' row at all. */
const lineShown = computed(() => titleOn.value && !!bandFit.value)
const iconSize = MARGIN_PX.icon.full

// On the canvas box, for what gives way to a Selection's handles. The Tool pill needs no such rule: it is drawn over
// the sheet, so it takes its own presses.
const bandBox = computed<BarBox>(() => {
  const { sheet } = props.anchor
  return { left: sheet.left + bandLeft.value, top: sheet.top + rowTop.value, width: bandRoom.value, height: rowHeight * scale.value }
})
const footBox = computed<BarBox>(() => {
  const { sheet } = props.anchor
  const { width, height } = { width: footSize.width.value * scale.value, height: footSize.height.value * scale.value }
  const { side, edge } = footInset.value
  return { left: sheet.left + side, top: sheet.top + sheet.height - edge - height, width, height }
})
const lineBox = computed<BarBox>(() => {
  const { sheet } = props.anchor
  return { left: sheet.left + lineLeft.value, top: sheet.top + lineTop.value, width: lineRoom.value * scale.value, height: line.height * scale.value }
})
const yields = (box: BarBox) => !!props.selection && overlapsSelectionHandles(box, props.selection)
const bandYields = computed(() => yields(bandBox.value))
const lineYields = computed(() => yields(lineBox.value))

// Bare, the Move bar stands above the Frame's top line, so it takes no press meant for the beads; so it does where the
// sheet is too narrow for even the narrowest row, so the Frame can always be moved.
const handleShown = computed(() => form.value === 'bare' || !bandFit.value)
const handleAt = computed(() => ({ left: props.anchor.box.left - props.anchor.sheet.left + props.anchor.box.width / 2, top: props.anchor.box.top - props.anchor.sheet.top }))
const handleStyle = computed(() => ({ left: `${handleAt.value.left}px`, top: `${handleAt.value.top}px` }))
/** With the Frame tools button beside the Move bar, as one box that gives way. */
const handleWidth = MARGIN_PX.moveWidth + MARGIN_PX.gap + MARGIN_PX.tab
const handleYields = computed(() => {
  const { sheet } = props.anchor
  return yields({ left: sheet.left + handleAt.value.left - MARGIN_PX.moveWidth / 2, top: sheet.top + handleAt.value.top - MARGIN_PX.tab, width: handleWidth, height: MARGIN_PX.tab })
})
const footYields = computed(() => footSize.width.value > 0 && yields(footBox.value))

/** Until the canvas press ends. */
const dragging = ref(false)
watch(
  () => props.pressing,
  (pressing) => {
    if (!pressing) dragging.value = false
  },
)
function onMovePress(event: PointerEvent): void {
  dragging.value = true
  emit('move-press', event)
}

const toolsEl = ref<HTMLElement>()
const handleToolsEl = ref<HTMLElement>()
const toolsRoving = useRovingFocus(toolsEl, { selector: '.margin-sheet__tool', axis: () => 'horizontal', managesTabIndex: true })
const colorOpen = ref(false)
const colorButton = computed(() =>
  colorOpen.value ? ((toolsEl.value ?? handleToolsEl.value)?.querySelector<HTMLElement>('[data-testid="margin-color"], [data-testid="margin-frame-tools"]') ?? undefined) : undefined,
)
// Where the zoom or the width takes its button away, the popover closes rather than float.
const colorHangsFrom = computed(() => (!bandFit.value ? 'handle' : onBand('color') ? 'button' : 'menu'))
watch(colorHangsFrom, () => (colorOpen.value = false))

const sheetEl = ref<HTMLElement>()
// Back from the expanded rails, the focus returns to Expand the Frame once the sheet is shown.
watch(
  [arriving, sheetEl],
  ([hidden, sheet]) => {
    if (!hidden && sheet && takeExpandFocus(own.value) && document.activeElement === document.body) sheet.querySelector<HTMLElement>('[data-testid$="expand-frame"]')?.focus({ preventScroll: true })
  },
  { flush: 'post' },
)

const rotateCopy = useRotateCopy({ handOverMs: FRAME_TURN_MS })
/** In the px of the sheet's parent, which the copy keeps however the sheet moves. */
function inParent(x: number, y: number): { left: number; top: number } {
  const at = ownPoint(sheetEl.value, { clientX: x, clientY: y })
  return { left: at.x + props.anchor.sheet.left, top: at.y + props.anchor.sheet.top }
}
/** A pointer's press on the button leaves the copy over it. */
function rotateFromBand(): void {
  const press = rotateCopy.takePress()
  props.actions.rotate()
  // The popover's Rotate leaves none: the popover itself stays where it is.
  if (!press?.button) return
  rotateCopy.pressed({ ...inParent(press.button.left, press.button.top), scale: scale.value }, press.touch)
}
function rotateFromCopy(): void {
  props.actions.rotate()
  rotateCopy.pressedAgain()
}
const copyStyle = computed(() => {
  const place = rotateCopy.place.value
  if (!place) return {}
  return { left: `${place.left - props.anchor.sheet.left}px`, top: `${place.top - props.anchor.sheet.top}px`, '--copy-scale': place.scale }
})
// Turned back, the band's own Rotate Frame is under the copy again: it takes over.
watch(
  () => props.anchor,
  () => {
    const own = toolsEl.value?.querySelector('[data-rotate-from="button"]')?.getBoundingClientRect()
    rotateCopy.ownAt(own && inParent(own.left, own.top))
  },
  { flush: 'post' },
)
watch(frame, (now) => now || rotateCopy.drop())

const mirrorName = computed(() => (props.mirrorOnFrame ? t.value.mirror.mirrorOff : undefined))

/** Held through a turn: a Frame tools button drawn anew (the band's to the bare one) reopens the popover there. */
const popoverHeld = ref<Record<string, string>>()
const popoverBindings = computed(() => ({ project: props.project, asked: props.popoverAsked, held: popoverHeld.value, rowHighlight: props.rowHighlight, rowPress: props.rowPress }))
</script>

<template>
  <div
    ref="sheetEl"
    class="margin-sheet"
    :class="[`margin-sheet--${form}`, { 'margin-sheet--editing': editing && form !== 'bare', 'margin-sheet--arriving': arriving }]"
    :style="sheetStyle"
    :data-frame="own"
    data-testid="margin-sheet"
  >
    <div
      v-if="bandFit"
      class="margin-sheet__band"
      :class="[{ 'margin-sheet__band--touch': touch, 'margin-sheet__band--over': lineShown, 'margin-sheet__yielding': bandYields }]"
      :style="bandStyle"
      data-testid="margin-band"
    >
      <IconButton
        variant="plain"
        class="margin-sheet__expand"
        :icon-size="iconSize"
        :action="controls.expand"
        data-testid="margin-expand-frame"
        @click="actions.toggleExpand()"
      />
      <MarginMoveBar :dragging="dragging" @press="onMovePress" @key="emit('key', $event)" />
      <div ref="toolsEl" class="margin-sheet__tools" @keydown="toolsRoving.onKeydown" @focusin="toolsRoving.onFocusin" @pointerdown.capture="rotateCopy.notePress" @keydown.capture="rotateCopy.forgetPress">
        <IconButton
          v-if="onBand('mirror')"
          variant="plain"
          class="margin-sheet__tool margin-sheet__mirror"
          :class="{ 'margin-sheet__mirror--on': mirrorOnFrame }"
          :icon-size="iconSize"
          :action="controls.mirror"
          :label="mirrorName"
          :pressed="!!mirrorOnFrame"
          data-testid="margin-mirror-frame"
          @click="actions.mirror()"
        />
        <IconButton v-if="onBand('rotate')" variant="plain" class="margin-sheet__tool" :icon-size="iconSize" :action="controls.rotate" :deps="deps" data-testid="margin-rotate-frame" data-rotate-from="button" @click="rotateFromBand" />
        <IconButton
          v-if="onBand('edit')"
          variant="plain"
          class="margin-sheet__tool"
          :icon-size="iconSize"
          :action="controls.edit"
          :deps="deps"
          :selected="editing"
          data-testid="frame-edit-toggle"
          @click="actions.toggleEdit()"
        />
        <IconButton
          v-if="onBand('export')"
          variant="plain"
          class="margin-sheet__tool"
          :icon-size="iconSize"
          :action="controls.export"
          :selected="exportOpen"
          :data-frame="own"
          data-testid="margin-export"
          @click="actions.openExport('margin-export')"
        />
        <IconButton
          v-if="onBand('shelf')"
          variant="plain"
          class="margin-sheet__tool"
          :icon-size="iconSize"
          :action="controls.shelf"
          :deps="deps"
          :data-frame="own"
          data-testid="margin-add-to-shelf"
          @click="actions.addToShelf()"
        />
        <IconButton
          v-if="onBand('color')"
          variant="plain"
          class="margin-sheet__tool"
          :icon-size="iconSize"
          :action="controls.color"
          :selected="colorOpen"
          aria-haspopup="dialog"
          :aria-expanded="colorOpen"
          data-testid="margin-color"
          @click="colorOpen = !colorOpen"
        />
        <template v-if="onBand('remove')">
          <span v-if="dividerShown" class="margin-sheet__divider" aria-hidden="true" />
          <IconButton variant="plain" :icon-size="iconSize" :action="controls.remove" :deps="deps" class="margin-sheet__tool margin-sheet__remove" data-testid="frame-chrome-remove" @click="actions.remove()" />
        </template>
        <MarginFrameTools v-bind="popoverBindings" :items="menuItems" :deps="deps" :frame="own" :actions="actions" @opened="emit('popover-opened')" @held="popoverHeld = $event" />
      </div>
    </div>

    <MarginTopFacts
      v-if="lineShown"
      class="margin-sheet__line"
      :class="{ 'margin-sheet__yielding': lineYields }"
      :style="lineStyle"
      :project="project"
      :frame="own"
      :actions="actions"
      :touch="touch"
      :room="lineRoom"
    />

    <div
      v-if="handleShown"
      class="margin-sheet__handle"
      :class="{ 'margin-sheet__yielding': handleYields }"
      :style="handleStyle"
      data-testid="margin-handle"
      @pointerdown.capture="rotateCopy.notePress"
      @keydown.capture="rotateCopy.forgetPress"
    >
      <span class="margin-sheet__handle-expand">
        <IconButton variant="plain" :icon-size="MARGIN_PX.icon.bare" :action="controls.expand" data-testid="margin-handle-expand-frame" @click="actions.toggleExpand()" />
      </span>
      <MarginMoveBar :dragging="dragging" @press="onMovePress" @key="emit('key', $event)" />
      <span ref="handleToolsEl" class="margin-sheet__handle-tools"><MarginFrameTools v-bind="popoverBindings" :items="menuItems" :deps="deps" :frame="own" :actions="actions" @opened="emit('popover-opened')" @held="popoverHeld = $event" /></span>
    </div>

    <MarginFoot
      v-if="form !== 'bare'"
      ref="foot"
      :class="{ 'margin-sheet__yielding': footYields }"
      :style="footStyle"
      data-testid="margin-foot"
      :project="project"
      :frame="own"
      :actions="actions"
      :row-highlight="rowHighlight"
      :row-press="rowPress"
      :room="footRoomAt1"
      :scale="scale"
    />

    <!-- Hidden from Tab and screen readers, so Rotate Frame is there once: the band's own button is the keyboard's. -->
    <div
      v-if="rotateCopy.place.value"
      :ref="rotateCopy.copyEl"
      class="margin-sheet__rotate-copy"
      :class="{ 'margin-sheet__rotate-copy--leaving': rotateCopy.leaving.value }"
      :style="copyStyle"
      data-testid="margin-rotate-copy"
      aria-hidden="true"
      @pointerenter="rotateCopy.enter"
      @pointerleave="rotateCopy.leave"
    >
      <IconButton
        variant="plain"
        class="margin-sheet__tool"
        :icon-size="iconSize"
        :action="controls.rotate"
        :deps="deps"
        tabindex="-1"
        @pointerdown="rotateCopy.noteCopyPress"
        @mousedown.prevent
        @click="rotateFromCopy"
      />
    </div>

    <MarginColorPopover v-if="colorOpen && colorButton" :project="project" :frame="own" :actions="actions" :anchor="colorButton" @close="colorOpen = false" />
  </div>
</template>

<style scoped>
/* Lets every press but the controls' through to the canvas. It is part of the drawing, so it takes no z-index: the
   Tool pill, its color popover and the Selection bar float over it. */
.margin-sheet {
  position: absolute;
  box-sizing: border-box;
  color: var(--ink);
  border-radius: var(--margin-sheet-radius);
  pointer-events: none;
}

.margin-sheet--arriving {
  visibility: hidden;
}

.margin-sheet--editing {
  outline: 1px dashed color-mix(in srgb, var(--accent) 55%, transparent);
  outline-offset: 3px;
}

.margin-sheet__band {
  position: absolute;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(max-content, 1fr);
  align-items: center;
  gap: var(--space-4);
}

.margin-sheet__band > *,
.margin-sheet__foot,
.margin-sheet__handle {
  pointer-events: auto;
}

.margin-sheet__line {
  position: absolute;
}

/* Its words alone: a press between them goes to the canvas. */
.margin-sheet__line :deep(button) {
  pointer-events: auto;
}

.margin-sheet__yielding,
.margin-sheet__band.margin-sheet__yielding > *,
.margin-sheet__line.margin-sheet__yielding :deep(button) {
  pointer-events: none;
}

.margin-sheet__band :deep(.margin-sheet__expand),
.margin-sheet__handle-expand :deep(.icon-btn) {
  width: var(--margin-tool);
  height: var(--margin-tool);
  border-radius: var(--radius-md);
}

.margin-sheet__handle-expand :deep(.icon-btn) {
  width: var(--margin-tool-compact);
  height: var(--margin-tool-compact);
}

.margin-sheet__band :deep(.margin-sheet__expand:hover),
.margin-sheet__handle-expand :deep(.icon-btn:hover) {
  background: color-mix(in srgb, var(--ink) 10%, transparent);
}

.margin-sheet__tools {
  justify-self: end;
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.margin-sheet__tools :deep(.icon-btn),
.margin-sheet__handle-tools :deep(.icon-btn) {
  width: var(--margin-tool);
  height: var(--margin-tool);
  border-radius: var(--radius-md);
}

.margin-sheet__tools :deep(.icon-btn:not(.icon-btn--selected):hover),
.margin-sheet__handle-tools :deep(.icon-btn:hover) {
  background: color-mix(in srgb, var(--ink) 10%, transparent);
}

.margin-sheet__handle-tools :deep(.icon-btn) {
  width: var(--margin-tool-compact);
  height: var(--margin-tool-compact);
}

/* On a coarse pointer the buttons stand apart by what their 44px hit areas reach past their drawn size, and clear of
   the Move bar's, so no two overlap. */
.margin-sheet__band--touch .margin-sheet__tools {
  gap: calc(var(--touch-target) - var(--margin-tool));
  padding-inline-start: calc((var(--touch-target) - var(--margin-tool)) / 2);
}

/* `accent`, not Edit Frame's `ink`: the Mirror is a setting that stays on. */
.margin-sheet__tools :deep(.margin-sheet__mirror--on),
.margin-sheet__tools :deep(.margin-sheet__mirror--on:hover) {
  color: var(--on-accent);
  background: var(--accent);
}

.margin-sheet__tools :deep(.icon-btn.margin-sheet__mirror--on:focus-visible) {
  outline-color: var(--focus-ring-on-accent);
}

.margin-sheet__tools :deep(.margin-sheet__remove:hover) {
  color: var(--danger);
}

/* Down to half way to the line of facts under them, so the two rows' hit areas never overlap. */
@media (pointer: coarse) {
  .margin-sheet__band--over :deep(.ui-control)::before {
    inset: calc((var(--margin-tool) - var(--touch-target)) / 2) auto calc(-0.5 * var(--space-2)) 50%;
    height: auto;
    transform: translateX(-50%);
  }
}

.margin-sheet__divider {
  width: 1px;
  height: var(--space-16);
  margin: 0 var(--space-2);
  background: var(--margin-line);
}

.margin-sheet__handle :deep(.margin-move) {
  height: var(--margin-tab);
}

/* Its bottom on the Frame's line. On a coarse pointer it rises by the part of its 44px hit area below it and 16px
   more, the reach of a browser's touch adjustment, so a finger on the first row reaches the bead. */
.margin-sheet__handle {
  position: absolute;
  display: flex;
  transform: translate(-50%, -100%);
}

@media (pointer: coarse) {
  .margin-sheet__handle {
    transform: translate(-50%, calc(-100% - (var(--touch-target) - var(--margin-tab)) / 2 - var(--space-16)));
  }
}

/* Out to the Move bar's right so the bar stays centred on the Frame; on a coarse pointer by what its 44px hit area
   reaches past its drawn size, so the two hit areas never overlap. */
.margin-sheet__handle-tools {
  position: absolute;
  top: 0;
  left: 100%;
  display: flex;
  align-items: center;
  height: 100%;
  margin-inline-start: var(--space-4);
}

@media (pointer: coarse) {
  .margin-sheet__handle-tools {
    margin-inline-start: calc((var(--touch-target) - var(--margin-tool-compact)) / 2);
  }
}

.margin-sheet__handle-expand {
  position: absolute;
  top: 0;
  right: 100%;
  display: flex;
  align-items: center;
  height: 100%;
  margin-inline-end: var(--space-4);
}

@media (pointer: coarse) {
  .margin-sheet__handle-expand {
    margin-inline-end: calc((var(--touch-target) - var(--margin-tool-compact)) / 2);
  }
}

/* At the scale the band drew it, its button where the band's was. */
.margin-sheet__rotate-copy {
  position: absolute;
  display: flex;
  margin: calc(-1 * (var(--space-4) + 1px));
  padding: var(--space-4);
  background: var(--elevated);
  border: 1px solid var(--overlay-line);
  border-radius: var(--radius-lg);
  box-shadow: var(--elevation-3);
  transform: scale(var(--copy-scale));
  transform-origin: calc(var(--space-4) + 1px) calc(var(--space-4) + 1px);
  pointer-events: auto;
  transition: opacity var(--rotate-copy-fade) var(--ease-in);
}

.margin-sheet__rotate-copy--leaving {
  opacity: 0;
}

.margin-sheet__rotate-copy :deep(.icon-btn) {
  width: var(--margin-tool);
  height: var(--margin-tool);
  border-radius: var(--radius-md);
}

.margin-sheet__rotate-copy :deep(.icon-btn:hover) {
  background: color-mix(in srgb, var(--ink) 10%, transparent);
}

.margin-sheet__foot {
  position: absolute;
}
</style>
