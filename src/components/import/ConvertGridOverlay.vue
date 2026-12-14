<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch, watchPostEffect } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { ARROW_STEPS } from '../../domain/arrowSteps'
import { cornerDragged } from '../../domain/convertGrid'
import { fillBlanks } from '../../domain/fillBlanks'
import { formatMm } from '../../domain/projectSize'
import { beadCell, beadRoundness } from '../../domain/weave'
import { useI18n } from '../../i18n/useI18n'
import { drawConvertGrid } from '../../rendering/convertGrid'
import type { HandleId } from '../../rendering/frameHandles'
import { reachLimit } from '../../rendering/handleSizes'
import { useResolvedTheme } from '../../theme/useResolvedTheme'
import AppHandle from '../ui/AppHandle.vue'
import ConvertGridLoupe from './ConvertGridLoupe.vue'

// The Grid step on the picture (ConvertImage card D2, ticket 1354), lying in the picture's box: first one bead to drag
// and size by its corners, with a loupe, then the whole grid to drag. Nothing converts while it moves.
const props = defineProps<{
  /** The picture as seen, cropped and turned: what the loupe magnifies. */
  picture: HTMLCanvasElement | undefined
  /** Screen px per picture pixel. */
  scale: number
  /** The part of the preview in view, in the picture box's px: where the grid is drawn and the loupe stands. */
  view: { x: number; y: number; width: number; height: number }
  /** Two fingers are zooming: no drag of its own meanwhile. */
  pinching: boolean
}>()

const { t, locale } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard.grid)
const theme = useResolvedTheme()

const grid = computed(() => wizard.grid.value)
const part = computed(() => wizard.part.value)
const whole = computed(() => wizard.wholeGrid.value)
/** "grid width · 12.4 px", or with a free height "grid 12.4 × 10.1 px" (ticket 1380). */
const pill = computed(() => {
  const n = (value: number) => formatMm(value, locale.value)
  return wizard.freeHeight.value ? fillBlanks(words.value.pillFree, { w: n(wizard.gridWidth.value), h: n(wizard.gridHeight.value) }) : fillBlanks(words.value.pill, { n: n(wizard.gridWidth.value) })
})
const roundness = computed(() => beadRoundness(wizard.technique.value, beadCell(wizard.bead.value, wizard.technique.value)))

/** The one bead in the box, in px. */
const bead = computed(() => {
  const { x, y, width, height } = grid.value.oneBead
  const s = props.scale
  return { x: x * s, y: y * s, width: width * s, height: height * s }
})
const beadStyle = computed(() => ({
  left: `${bead.value.x}px`,
  top: `${bead.value.y}px`,
  width: `${bead.value.width}px`,
  height: `${bead.value.height}px`,
  borderRadius: `${roundness.value * Math.min(bead.value.width, bead.value.height)}px`,
}))
const viewStyle = computed(() => ({ left: `${props.view.x}px`, top: `${props.view.y}px`, width: `${props.view.width}px`, height: `${props.view.height}px` }))

const rootEl = ref<HTMLElement>()
const gridEl = ref<HTMLCanvasElement>()

/** A design value read off the overlay, with what stands where no style sheet loads. */
function value(name: string, fallback: string): string {
  const read = rootEl.value && typeof getComputedStyle === 'function' ? getComputedStyle(rootEl.value).getPropertyValue(name).trim() : ''
  return read || fallback
}
const amount = (name: string, fallback: number) => Number.parseFloat(value(name, String(fallback)))

function fitted(canvas: HTMLCanvasElement, width: number, height: number) {
  const ratio = window.devicePixelRatio || 1
  canvas.width = Math.max(1, Math.round(width * ratio))
  canvas.height = Math.max(1, Math.round(height * ratio))
  const context = canvas.getContext('2d')
  context?.setTransform(ratio, 0, 0, ratio, 0, 0)
  return { context, ratio }
}

watchPostEffect(() => {
  const canvas = gridEl.value
  const { own } = grid.value
  const s = props.scale
  const { x, y, width, height } = props.view
  // Read so a change of theme draws the grid again in its colors.
  void theme.value
  if (!canvas || !whole.value) return
  const { context, ratio } = fitted(canvas, width, height)
  if (!context || typeof DOMMatrix === 'undefined') return
  context.translate(-x, -y)
  // A turned grid is drawn in the Frame's own rows, a quarter turn clockwise on the picture.
  if (wizard.turned.value) context.transform(0, 1, -1, 0, part.value.width * s, 0)
  drawConvertGrid(context, {
    weave: { technique: wizard.technique.value, techniqueSettings: wizard.techniqueSettings.value },
    cell: { width: own.cell.width * s, height: own.cell.height * s },
    offset: { x: own.offset.x * s, y: own.offset.y * s },
    columns: own.columns,
    rows: own.rows,
    roundness: roundness.value,
    pixelRatio: ratio,
    colors: {
      canvas: value('--canvas', '#ffffff'),
      ink: value('--ink', '#000000'),
      gapAlpha: amount('--convert-grid-gap-alpha', 90) / 100,
      edgeAlpha: amount('--convert-grid-edge-alpha', 70) / 100,
    },
    edge: amount('--convert-grid-edge', 1.5),
  })
})

// --- The loupe's place: where it opened or its grip put it, until the picture changes (tickets 1360, 1380) ------------

/** Where the loupe's centre stands, from the view's corner; none: it opens anew beside the picture. */
const loupeMoved = ref<{ x: number; y: number }>()
// A new picture, a new part or a resized stage opens it anew beside the picture.
watch(
  () => [wizard.image.value, ...Object.values(part.value), props.view.width, props.view.height],
  () => (loupeMoved.value = undefined),
)

// --- Dragging: the one bead, one of its corners, or the whole grid ---------------------------------------------------

type Corner = Extract<HandleId, `${'top' | 'bottom'}-${'left' | 'right'}`>
const CORNERS: readonly Corner[] = ['top-left', 'top-right', 'bottom-right', 'bottom-left']
const cornerName = (corner: Corner) => words.value.corners[corner]
const side = (corner: Corner) => ({ left: corner.endsWith('left'), top: corner.startsWith('top') })

function cornerStyle(corner: Corner) {
  const { x, y, width, height } = bead.value
  const at = side(corner)
  return { left: `${at.left ? x : x + width}px`, top: `${at.top ? y : y + height}px` }
}

interface Drag {
  pointerId: number
  corner?: Corner
  /** Screen px per picture pixel where it was pressed: the picture's, or the loupe's. */
  scale: number
  /** Pressed in the loupe, where a corner sizes the bead about its centre. */
  inLoupe: boolean
  /** Where the pointer last was, and the one bead as the drag began. */
  x: number
  y: number
  from: { x: number; y: number }
  start: { x: number; y: number; width: number; height: number }
}
const drag = ref<Drag>()

function startDrag(event: PointerEvent, corner?: Corner, loupeScale?: number) {
  if (drag.value || props.pinching || (event.pointerType === 'mouse' && event.button !== 0)) return
  event.preventDefault()
  event.stopPropagation()
  ;(event.currentTarget as HTMLElement).focus({ preventScroll: true })
  drag.value = { pointerId: event.pointerId, corner, scale: loupeScale ?? props.scale, inLoupe: loupeScale !== undefined, x: event.clientX, y: event.clientY, from: { x: event.clientX, y: event.clientY }, start: grid.value.oneBead }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', endDrag)
  window.addEventListener('pointercancel', endDrag)
}

function onMove(event: PointerEvent) {
  const at = drag.value
  if (!at || event.pointerId !== at.pointerId || props.pinching) return
  const { start, corner, scale: s } = at
  const travel = { x: (event.clientX - at.from.x) / s, y: (event.clientY - at.from.y) / s }
  if (whole.value) {
    wizard.moveGrid((event.clientX - at.x) / s, (event.clientY - at.y) / s)
  } else if (corner) {
    const sides = side(corner)
    const to = { x: (sides.left ? start.x : start.x + start.width) + travel.x, y: (sides.top ? start.y : start.y + start.height) + travel.y }
    const free = wizard.freeHeight.value
    const sized = cornerDragged(start, sides, to, { width: wizard.gridWidthRange.value, height: free ? wizard.gridHeightRange.value : undefined }, { centred: at.inLoupe })
    wizard.setGridWidth(sized.width)
    if (free) wizard.setGridHeight(sized.height)
    wizard.placeBead(sized.centre)
  } else {
    wizard.placeBead({ x: start.x + start.width / 2 + travel.x, y: start.y + start.height / 2 + travel.y })
  }
  drag.value = { ...at, x: event.clientX, y: event.clientY }
}

function endDrag(event?: PointerEvent) {
  if (event && event.pointerId !== drag.value?.pointerId) return
  drag.value = undefined
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', endDrag)
  window.removeEventListener('pointercancel', endDrag)
}
onBeforeUnmount(() => endDrag())

/** Arrows move by one picture pixel, Shift by ten: the grid, or the one bead; on a corner they size it by tenths, with a
 * free height the up and down arrows its height. */
function onKey(event: KeyboardEvent, corner?: Corner) {
  const step = ARROW_STEPS[event.key]
  if (!step) return
  event.preventDefault()
  event.stopPropagation()
  const [dx, dy] = step
  const by = event.shiftKey ? 10 : 1
  if (corner) {
    const at = side(corner)
    const across = dx * (at.left ? -1 : 1)
    const down = dy * (at.top ? -1 : 1)
    if (wizard.freeHeight.value) {
      if (across) wizard.setGridWidth(wizard.gridWidth.value + (across * by) / 10)
      if (down) wizard.setGridHeight(wizard.gridHeight.value + (down * by) / 10)
    } else {
      wizard.setGridWidth(wizard.gridWidth.value + ((across + down) * by) / 10)
    }
  } else if (whole.value) {
    wizard.moveGrid(dx * by, dy * by)
  } else {
    const { x, y, width, height } = grid.value.oneBead
    wizard.placeBead({ x: x + width / 2 + dx * by, y: y + height / 2 + dy * by })
  }
}
</script>

<template>
  <div ref="rootEl" class="convert-grid" data-testid="convert-grid" :data-phase="whole ? 'whole' : 'one'">
    <canvas v-if="whole" ref="gridEl" class="convert-grid__tiles" :style="viewStyle" aria-hidden="true" data-testid="convert-grid-tiles" />

    <!-- From a reference image the grid is the Canvas's: nothing to drag. -->
    <button
      v-if="whole && !wizard.onCanvasGrid.value"
      type="button"
      class="convert-grid__grab"
      :aria-label="pill"
      data-testid="convert-grid-grab"
      @pointerdown="startDrag($event)"
      @keydown="onKey($event)"
    />
    <template v-else-if="!whole">
      <button type="button" class="convert-grid__bead" :style="beadStyle" :aria-label="pill" data-testid="convert-grid-bead" @pointerdown="startDrag($event)" @keydown="onKey($event)" />
      <AppHandle
        v-for="corner in CORNERS"
        :key="corner"
        class="convert-grid__corner"
        :place="corner"
        :hot="drag?.corner === corner && !drag.inLoupe"
        :limit="reachLimit(bead)"
        :style="cornerStyle(corner)"
        :aria-label="cornerName(corner)"
        :data-testid="`convert-grid-corner-${corner}`"
        @pointerdown="startDrag($event, corner)"
        @keydown="onKey($event, corner)"
      />
    </template>

    <ConvertGridLoupe
      v-if="!whole"
      v-model:moved="loupeMoved"
      :picture="picture"
      :scale="scale"
      :view="view"
      :bead="bead"
      :roundness="roundness"
      :label="pill"
      :held="!!drag?.inLoupe && !!drag.corner"
      :hot="drag?.inLoupe ? drag.corner : undefined"
      @press="startDrag"
      @key="onKey"
    />
    <span class="convert-grid__pill" data-testid="convert-grid-pill">{{ pill }}</span>
  </div>
</template>

<style scoped>
.convert-grid {
  position: absolute;
  inset: 0;
}

.convert-grid__tiles {
  position: absolute;
  pointer-events: none;
}

.convert-grid__grab {
  position: absolute;
  inset: 0;
  padding: 0;
  background: none;
  border: 0;
  cursor: grab;
  touch-action: none;
}

.convert-grid__grab:active {
  cursor: grabbing;
}

.convert-grid__bead {
  position: absolute;
  box-sizing: content-box;
  padding: 0;
  background: none;
  border: 0;
  outline: var(--convert-grid-cell-line) solid var(--accent-2);
  outline-offset: calc(var(--convert-grid-cell-line) / -2);
  cursor: move;
  touch-action: none;
}

.convert-grid__bead:focus-visible,
.convert-grid__grab:focus-visible {
  box-shadow: 0 0 0 var(--focus-width) var(--focus-ring);
}

/* Over the loupe's cone, which starts at the bead's outline. */
.convert-grid__bead,
.convert-grid__corner {
  z-index: calc(var(--convert-layer-handle) + 1);
}

.convert-grid__corner {
  --handle-color: var(--accent-2);
}

.convert-grid__pill {
  position: absolute;
  bottom: var(--space-8);
  left: var(--space-8);
  padding: var(--space-2) var(--space-8);
  font: var(--type-meta-small);
  color: var(--muted);
  white-space: nowrap;
  pointer-events: none;
  background: var(--canvas);
  border-radius: var(--radius-full);
}
</style>
