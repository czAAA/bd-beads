<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch, watchPostEffect } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { useMediaQuery } from '../../composables/ui/useMediaQuery'
import { clamp } from '../../domain/clamp'
import { loupeCone, loupePlace, loupeZoom, onRim } from '../../domain/convertLoupe'
import { useI18n } from '../../i18n/useI18n'
import { reachLimit } from '../../rendering/handleSizes'
import type { HandleId } from '../../rendering/frameHandles'
import { useResolvedTheme } from '../../theme/useResolvedTheme'
import AppHandle from '../ui/AppHandle.vue'
import IconButton from '../ui/IconButton.vue'
import { rotateBeadIcon } from '../ui/icons'

// The Grid step's loupe (ConvertImage card, 1A · Lens and cone; ticket 1360): a lens beside the one bead, a cone from
// the bead to it, a grip to move it, Turn the grid 90° on its rim, and the bead inside it, dragged and sized as on the
// picture (the overlay's drags, at the lens's zoom).
const props = defineProps<{
  picture: HTMLCanvasElement | undefined
  /** Screen px per picture pixel. */
  scale: number
  /** The part of the preview in view and the one bead, both in the picture box's px. */
  view: { x: number; y: number; width: number; height: number }
  bead: { x: number; y: number; width: number; height: number }
  roundness: number
  /** The bead's name, as on the picture. */
  label: string
  /** A drag in the lens: its picture stays still. */
  held: boolean
  /** The corner dragged in the lens. */
  hot: Corner | undefined
}>()
const emit = defineEmits<{
  /** A press on the bead in the lens or a corner of it, with the screen px per picture pixel there. */
  press: [event: PointerEvent, corner: Corner | undefined, scale: number]
  key: [event: KeyboardEvent, corner: Corner]
}>()
/** Where the grip has put the lens's centre, from the view's corner. */
const moved = defineModel<{ x: number; y: number } | undefined>('moved')

type Corner = Extract<HandleId, `${'top' | 'bottom'}-${'left' | 'right'}`>
const CORNERS: readonly Corner[] = ['top-left', 'top-right', 'bottom-right', 'bottom-left']

const { t } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard.grid)
const theme = useResolvedTheme()

const rootEl = ref<HTMLElement>()
const canvasEl = ref<HTMLCanvasElement>()

/** A design value read off the loupe, with what stands where no style sheet loads. */
function value(name: string, fallback: string): string {
  const read = rootEl.value && typeof getComputedStyle === 'function' ? getComputedStyle(rootEl.value).getPropertyValue(name).trim() : ''
  return read || fallback
}
const amount = (name: string, fallback: number) => Number.parseFloat(value(name, String(fallback)))

const metrics = computed(() => {
  const size = amount('--convert-loupe-size', 176)
  return {
    size,
    inner: size - 2 * amount('--space-4', 4),
    gap: amount('--convert-loupe-gap', 24),
    margin: amount('--space-8', 8),
    fill: amount('--convert-loupe-fill', 45) / 100,
    min: amount('--convert-loupe-zoom-min', 2),
    max: amount('--convert-loupe-zoom-max', 8),
  }
})

/** The lens's centre kept inside the view. */
function inside(at: { x: number; y: number }) {
  const { size, margin } = metrics.value
  const least = margin + size / 2
  return { x: clamp(at.x, least, Math.max(least, props.view.width - least)), y: clamp(at.y, least, Math.max(least, props.view.height - least)) }
}

/** How the lens stands for the bead as it is now: its centre, its side, its zoom and the picture pixel in its middle. */
const beside = computed(() => {
  const { x, y, width, height } = wizard.grid.value.oneBead
  const place = loupePlace(props.bead, props.view, metrics.value)
  // Moved, its grip stands at 12 o'clock.
  const at = moved.value ? { ...inside(moved.value), above: true } : undefined
  return {
    x: at ? props.view.x + at.x : place.x,
    y: at ? props.view.y + at.y : place.y,
    above: at ? true : place.above,
    zoom: loupeZoom({ width: props.bead.width, height: props.bead.height }, metrics.value),
    ax: x + width / 2,
    ay: y + height / 2,
  }
})

// --- Still during a drag in the lens, then re-centred -----------------------------------------------------------------

const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
const shown = ref(beside.value)
let frame: number | undefined

function stop() {
  if (frame !== undefined) cancelAnimationFrame(frame)
  frame = undefined
}

function recentre() {
  const from = shown.value
  const to = beside.value
  const duration = amount('--duration-base', 200)
  let began: number | undefined
  const step = (now: number) => {
    began ??= now
    const passed = Math.min(1, (now - began) / duration)
    // Near --ease-out: quick away, slow to arrive.
    const eased = 1 - (1 - passed) ** 3
    const between = (a: number, b: number) => a + (b - a) * eased
    shown.value = { ...to, x: between(from.x, to.x), y: between(from.y, to.y), zoom: between(from.zoom, to.zoom), ax: between(from.ax, to.ax), ay: between(from.ay, to.ay) }
    frame = passed < 1 ? requestAnimationFrame(step) : undefined
  }
  frame = requestAnimationFrame(step)
}

watch([beside, () => props.held], ([to, held], [, wasHeld]) => {
  if (held) return stop()
  stop()
  if (wasHeld && !reducedMotion.value && typeof requestAnimationFrame === 'function') recentre()
  else shown.value = to
})
onBeforeUnmount(stop)

// --- What the lens shows ----------------------------------------------------------------------------------------------

/** Screen px per picture pixel in the lens. */
const zoomed = computed(() => props.scale * shown.value.zoom)

/** The one bead as it lies in the lens, from the lens's own corner. */
const inLens = computed(() => {
  const { x, y, width, height } = wizard.grid.value.oneBead
  const z = zoomed.value
  const half = metrics.value.size / 2
  return { x: half + (x - shown.value.ax) * z, y: half + (y - shown.value.ay) * z, width: width * z, height: height * z }
})
const beadStyle = computed(() => {
  const { x, y, width, height } = inLens.value
  return { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`, borderRadius: `${props.roundness * Math.min(width, height)}px` }
})
function cornerStyle(corner: Corner) {
  const { x, y, width, height } = inLens.value
  return { left: `${corner.endsWith('left') ? x : x + width}px`, top: `${corner.startsWith('top') ? y : y + height}px` }
}

const lensStyle = computed(() => {
  const half = metrics.value.size / 2
  return { left: `${shown.value.x - half}px`, top: `${shown.value.y - half}px` }
})
const cone = computed(() => loupeCone(shown.value, metrics.value.size / 2, props.bead))
const conePoints = (points: { x: number; y: number }[]) => points.map((point) => `${point.x},${point.y}`).join(' ')

watchPostEffect(() => {
  const canvas = canvasEl.value
  const picture = props.picture
  const part = wizard.part.value
  const { inner } = metrics.value
  const { ax, ay } = shown.value
  const z = zoomed.value
  void theme.value
  if (!canvas || !picture) return
  const ratio = window.devicePixelRatio || 1
  canvas.width = Math.round(inner * ratio)
  canvas.height = Math.round(inner * ratio)
  const context = canvas.getContext('2d')
  if (!context) return
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.drawImage(picture, part.x, part.y, part.width, part.height, inner / 2 - ax * z, inner / 2 - ay * z, part.width * z, part.height * z)
})

// --- The rim: the grip on the side away from the bead, and Turn the grid 90° 62° round from it --------------------------

const gripDegrees = computed(() => (shown.value.above ? 0 : 180))
function rimStyle(degrees: number) {
  const { x, y } = onRim(metrics.value.size / 2, degrees)
  return { left: `${x}px`, top: `${y}px` }
}
const turnIcon = computed(() => rotateBeadIcon(wizard.bead.value.formFactor.id))

let grip: { pointerId: number; x: number; y: number; from: { x: number; y: number } } | undefined
const gripping = ref(false)

const centreInView = () => ({ x: beside.value.x - props.view.x, y: beside.value.y - props.view.y })

function startGrip(event: PointerEvent) {
  if (grip || (event.pointerType === 'mouse' && event.button !== 0)) return
  event.preventDefault()
  ;(event.currentTarget as HTMLElement).focus({ preventScroll: true })
  grip = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, from: centreInView() }
  gripping.value = true
  window.addEventListener('pointermove', onGripMove)
  window.addEventListener('pointerup', endGrip)
  window.addEventListener('pointercancel', endGrip)
}

function onGripMove(event: PointerEvent) {
  if (!grip || event.pointerId !== grip.pointerId) return
  const travel = { x: event.clientX - grip.x, y: event.clientY - grip.y }
  // A press that does not travel leaves the lens beside the bead.
  if (!moved.value && !travel.x && !travel.y) return
  moved.value = inside({ x: grip.from.x + travel.x, y: grip.from.y + travel.y })
}

function endGrip(event?: PointerEvent) {
  if (event && event.pointerId !== grip?.pointerId) return
  grip = undefined
  gripping.value = false
  window.removeEventListener('pointermove', onGripMove)
  window.removeEventListener('pointerup', endGrip)
  window.removeEventListener('pointercancel', endGrip)
}
onBeforeUnmount(() => endGrip())

/** Arrows on the grip move the lens a bead at a time, as the Frame's Move handle moves the Frame. */
function onGripKey(event: KeyboardEvent) {
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
  if (!step) return
  event.preventDefault()
  event.stopPropagation()
  const [dx, dy] = step as [number, number]
  const least = amount('--space-8', 8)
  const at = centreInView()
  moved.value = inside({ x: at.x + dx * Math.max(least, props.bead.width), y: at.y + dy * Math.max(least, props.bead.height) })
}
</script>

<template>
  <div ref="rootEl" class="convert-loupe">
    <svg v-if="cone" class="convert-loupe__cone" aria-hidden="true" data-testid="convert-grid-cone">
      <polygon :points="conePoints(cone)" />
      <line :x1="cone[0]!.x" :y1="cone[0]!.y" :x2="cone[1]!.x" :y2="cone[1]!.y" />
      <line :x1="cone.at(-1)!.x" :y1="cone.at(-1)!.y" :x2="cone.at(-2)!.x" :y2="cone.at(-2)!.y" />
    </svg>

    <!-- A press on the rim's controls never pans the view under them. -->
    <div class="convert-loupe__lens" :style="lensStyle" :data-side="shown.above ? 'above' : 'below'" data-testid="convert-loupe" @pointerdown.stop>
      <div class="convert-loupe__glass">
        <canvas ref="canvasEl" class="convert-loupe__picture" aria-hidden="true" data-testid="convert-grid-loupe" />
      </div>

      <div class="convert-loupe__rim convert-loupe__rim--grip" :style="rimStyle(gripDegrees)">
        <IconButton
          icon="move-frame"
          :icon-size="14"
          :label="words.moveLoupe"
          :tooltip="{ suppressed: gripping }"
          class="convert-loupe__grip"
          data-testid="convert-loupe-grip"
          @pointerdown="startGrip"
          @keydown="onGripKey"
        />
      </div>
      <div class="convert-loupe__rim" :style="rimStyle(gripDegrees + (shown.above ? 62 : -62))">
        <IconButton
          :icon="turnIcon"
          :icon-size="16"
          shape="round"
          :label="words.turn"
          tooltip
          class="convert-loupe__turn"
          data-testid="convert-loupe-turn"
          @click="wizard.turnGrid"
        />
      </div>

      <!-- Pointer only: the bead's keys are the picture's. -->
      <button type="button" tabindex="-1" class="convert-loupe__bead" :style="beadStyle" :aria-label="label" data-testid="convert-loupe-bead" @pointerdown="emit('press', $event, undefined, zoomed)" />
      <AppHandle
        v-for="corner in CORNERS"
        :key="corner"
        class="convert-loupe__corner"
        :place="corner"
        :hot="hot === corner"
        :limit="reachLimit(inLens)"
        :style="cornerStyle(corner)"
        :aria-label="words.corners[corner]"
        :data-testid="`convert-loupe-corner-${corner}`"
        @pointerdown="emit('press', $event, corner, zoomed)"
        @keydown="emit('key', $event, corner)"
      />
    </div>
  </div>
</template>

<style scoped>
.convert-loupe {
  display: contents;
}

.convert-loupe__cone {
  position: absolute;
  inset: 0;
  z-index: var(--convert-layer-handle);
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

.convert-loupe__cone polygon {
  fill: color-mix(in srgb, var(--ink) var(--convert-loupe-cone-alpha), transparent);
}

.convert-loupe__cone line {
  stroke: var(--line-strong);
  stroke-width: 1px;
}

.convert-loupe__lens {
  position: absolute;
  z-index: var(--convert-layer-tools);
  width: var(--convert-loupe-size);
  height: var(--convert-loupe-size);
  pointer-events: none;
}

.convert-loupe__glass {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  overflow: hidden;
  background: var(--box);
  border: var(--space-4) solid var(--canvas);
  border-radius: var(--radius-full);
  outline: 1px solid var(--line-strong);
  box-shadow: var(--elevation-3);
}

.convert-loupe__picture {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: var(--radius-full);
}

.convert-loupe__rim {
  position: absolute;
  z-index: calc(var(--convert-layer-handle) + 1);
  pointer-events: auto;
  transform: translate(-50%, -50%);
}

.convert-loupe__rim :deep(.icon-btn) {
  background: var(--elevated);
  border: 1px solid var(--line);
  box-shadow: var(--elevation-2);
  touch-action: none;
}

:root[data-theme='dark'] .convert-loupe__rim :deep(.icon-btn) {
  border-color: var(--line-strong);
}

.convert-loupe__rim :deep(.convert-loupe__grip) {
  width: var(--convert-loupe-grip-width);
  height: var(--convert-loupe-grip-height);
  border-radius: var(--radius-full);
  cursor: grab;
}

.convert-loupe__rim :deep(.convert-loupe__grip:active) {
  cursor: grabbing;
  transform: none;
}

.convert-loupe__rim :deep(.convert-loupe__turn) {
  width: var(--convert-loupe-button);
  height: var(--convert-loupe-button);
}

.convert-loupe__bead {
  position: absolute;
  box-sizing: content-box;
  padding: 0;
  pointer-events: auto;
  background: none;
  border: 0;
  outline: var(--convert-grid-cell-line) solid var(--accent-2);
  outline-offset: calc(var(--convert-grid-cell-line) / -2);
  cursor: move;
  touch-action: none;
}

.convert-loupe__corner {
  --handle-color: var(--accent-2);
  pointer-events: auto;
}

@media (pointer: coarse) {
  .convert-loupe__rim :deep(.convert-loupe__grip) {
    width: calc(var(--convert-loupe-grip-width) + var(--space-16));
    height: var(--touch-target);
  }

  .convert-loupe__rim :deep(.convert-loupe__turn) {
    width: var(--touch-target);
    height: var(--touch-target);
  }
}
</style>
