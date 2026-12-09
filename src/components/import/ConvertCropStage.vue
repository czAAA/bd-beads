<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watchPostEffect } from 'vue'
import { useConvertImageWizardState } from '../../composables/import/useConvertImageWizard'
import { controlAction } from '../../composables/shell/controlRegistry'
import { useElementSize } from '../../composables/ui/useElementSize'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { CROP_HANDLES, type CropHandle } from '../../domain/convertSize'
import { useI18n } from '../../i18n/useI18n'
import type { HandleId } from '../../rendering/frameHandles'
import { reachLimit } from '../../rendering/handleSizes'
import AppButton from '../ui/AppButton.vue'
import AppHandle from '../ui/AppHandle.vue'

// Crop mode on the picture (ConvertImage card, tickets 1340, 1341): the picture whole, fitted to the preview, with the
// crop's eight handles in `accent-2` moving its edges freely in picture pixels. Nothing converts while a handle moves;
// Done, Crop again or Escape leaves, and the wizard converts the part.
const props = defineProps<{
  /** The picture as the beads are sampled from it, drawn whole. */
  picture: HTMLCanvasElement | undefined
}>()

const { t } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
const cropName = (handle: CropHandle) => controlAction(`crop-${handle}`).name(t.value)

/** Each crop handle as the shared handle's corner or edge (Handle card, ticket 0867). */
const HANDLE_PLACES: Record<CropHandle, HandleId> = {
  topLeft: 'top-left',
  top: 'top',
  topRight: 'top-right',
  right: 'right',
  bottomRight: 'bottom-right',
  bottom: 'bottom',
  bottomLeft: 'bottom-left',
  left: 'left',
}

const stageEl = ref<HTMLElement>()
const boxEl = ref<HTMLElement>()
const canvasEl = ref<HTMLCanvasElement>()
const { width: stageWidth, height: stageHeight } = useElementSize(stageEl)

const image = computed(() => wizard.image.value)
/** The picture's size in the box's own px per picture pixel: the whole picture fits the room the stage leaves. */
const scale = computed(() => {
  const picture = image.value
  if (!picture) return 1
  const style = stageEl.value && typeof getComputedStyle === 'function' ? getComputedStyle(stageEl.value) : undefined
  const px = (name: string, fallback: number) => {
    const read = Number.parseFloat(style?.getPropertyValue(name) ?? '')
    return Number.isFinite(read) ? read : fallback
  }
  const across = Math.max(1, stageWidth.value - px('--convert-fit-side', 40) * 2)
  const down = Math.max(1, stageHeight.value - px('--convert-fit-top', 72) - px('--convert-fit-bottom', 90))
  return Math.min(across / picture.width, down / picture.height)
})
const boxStyle = computed(() => ({ width: `${(image.value?.width ?? 0) * scale.value}px`, height: `${(image.value?.height ?? 0) * scale.value}px` }))

const crop = computed(() => wizard.cropShown.value)
/** The crop in the box, in px. */
const cropBox = computed(() => {
  const at = crop.value
  const s = scale.value
  return at && { x: at.x * s, y: at.y * s, width: at.width * s, height: at.height * s }
})
const cropStyle = computed(() => cropBox.value && { left: `${cropBox.value.x}px`, top: `${cropBox.value.y}px`, width: `${cropBox.value.width}px`, height: `${cropBox.value.height}px` })
/** A handle's reach on the crop as it is on screen (Handle card). */
const handleLimit = computed(() => (cropBox.value ? reachLimit(cropBox.value) : undefined))

/** Where a handle stands on the crop's box: its corner or the middle of its edge. */
function handleStyle(handle: CropHandle) {
  const box = cropBox.value
  if (!box) return undefined
  const lower = handle.toLowerCase()
  const x = lower.includes('left') ? box.x : lower.includes('right') ? box.x + box.width : box.x + box.width / 2
  const y = handle.startsWith('top') ? box.y : handle.startsWith('bottom') ? box.y + box.height : box.y + box.height / 2
  return { left: `${x}px`, top: `${y}px` }
}

watchPostEffect(() => {
  const canvas = canvasEl.value
  const picture = props.picture
  const context = canvas?.getContext('2d')
  const { width, height } = boxStyle.value
  if (!canvas || !picture || !context) return
  const ratio = window.devicePixelRatio || 1
  canvas.width = Math.max(1, Math.round(Number.parseFloat(width) * ratio))
  canvas.height = Math.max(1, Math.round(Number.parseFloat(height) * ratio))
  context.imageSmoothingEnabled = true
  context.drawImage(picture, 0, 0, canvas.width, canvas.height)
})

/** The handle being dragged, with where the press began, so the pull is the pointer's travel in picture pixels. */
const drag = ref<{ pointerId: number; handle: CropHandle; x: number; y: number } | null>(null)

/** Screen px of the box per picture pixel: the pointer's travel is in on-screen px, which include any CSS zoom. */
function screenScale() {
  const box = boxEl.value?.getBoundingClientRect()
  return box && image.value ? box.width / image.value.width : 1
}

function onDragMove(event: PointerEvent) {
  const held = drag.value
  if (!held || event.pointerId !== held.pointerId) return
  const per = screenScale()
  wizard.pullCrop(held.handle, (event.clientX - held.x) / per, (event.clientY - held.y) / per)
}

function endDrag(event?: PointerEvent) {
  if (event && drag.value && event.pointerId !== drag.value.pointerId) return
  const was = drag.value
  drag.value = null
  window.removeEventListener('pointermove', onDragMove)
  window.removeEventListener('pointerup', endDrag)
  window.removeEventListener('pointercancel', endDrag)
  if (was) wizard.endCrop()
}

function beginDrag(event: PointerEvent, handle: CropHandle) {
  if (drag.value || (event.pointerType === 'mouse' && event.button !== 0)) return
  event.preventDefault()
  event.stopPropagation()
  ;(event.currentTarget as Element | null)?.setPointerCapture?.(event.pointerId)
  drag.value = { pointerId: event.pointerId, handle, x: event.clientX, y: event.clientY }
  wizard.beginCrop()
  window.addEventListener('pointermove', onDragMove)
  window.addEventListener('pointerup', endDrag)
  window.addEventListener('pointercancel', endDrag)
}

/** A focused handle moves one bead at the size on show per arrow, ten with Shift (ConvertImage card). */
function onHandleKey(event: KeyboardEvent, handle: CropHandle) {
  const by = event.shiftKey ? 10 : 1
  const columns = event.key === 'ArrowLeft' ? -by : event.key === 'ArrowRight' ? by : 0
  const rows = event.key === 'ArrowUp' ? -by : event.key === 'ArrowDown' ? by : 0
  if (columns === 0 && rows === 0) return
  event.preventDefault()
  wizard.nudgeCrop(handle, columns, rows)
}

// Escape leaves crop mode and converts the part; a press elsewhere (Crop, Done) goes through to its own control.
useOverlayLayer({ isOpen: () => wizard.cropping.value, root: () => stageEl.value, close: wizard.doneCrop, keepsPress: () => true })
onBeforeUnmount(() => endDrag())
</script>

<template>
  <div ref="stageEl" class="convert-crop" data-testid="convert-crop-stage">
    <div ref="boxEl" class="convert-crop__box" :style="boxStyle">
      <div class="convert-crop__clip">
        <canvas ref="canvasEl" class="convert-crop__canvas" aria-hidden="true" data-testid="convert-crop-canvas" />
        <div class="convert-crop__line" :style="cropStyle" data-testid="convert-crop-line" />
      </div>
      <AppHandle
        v-for="handle in CROP_HANDLES"
        :key="handle"
        :place="HANDLE_PLACES[handle]"
        :hot="drag?.handle === handle"
        :limit="handleLimit"
        class="convert-crop__handle"
        :class="{ 'convert-crop__handle--corner': HANDLE_PLACES[handle].includes('-') }"
        :style="handleStyle(handle)"
        :aria-label="cropName(handle)"
        :data-testid="`convert-crop-${handle}`"
        @pointerdown="beginDrag($event, handle)"
        @keydown="onHandleKey($event, handle)"
      />
    </div>
    <div class="convert-crop__chip">
      <AppButton size="sm" class="convert-crop__done" data-testid="convert-crop-done" @click="wizard.doneCrop">{{ words.cropDone }}</AppButton>
    </div>
  </div>
</template>

<style scoped>
/* The picture whole in the preview's place, with the room the beads have at Fit round it. */
.convert-crop {
  --handle-color: var(--accent-2);
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  overflow: hidden;
}

.convert-crop__box {
  position: relative;
}

.convert-crop__clip {
  position: absolute;
  inset: 0;
  overflow: hidden;
}

.convert-crop__canvas {
  display: block;
  width: 100%;
  height: 100%;
}

/* The crop (ConvertImage card): a 1.5px ink line with a 4px canvas halo at 75%, the picture outside it dimmed as
   `--found-dim`. */
.convert-crop__line {
  position: absolute;
  pointer-events: none;
  outline: var(--convert-crop-line) solid var(--ink);
  box-shadow:
    0 0 0 calc(var(--convert-crop-line) + var(--convert-crop-halo)) var(--convert-crop-halo-color),
    0 0 0 9999px var(--found-dim);
}

.convert-crop__handle {
  z-index: var(--convert-layer-handle);
}

.convert-crop__handle--corner {
  z-index: calc(var(--convert-layer-handle) + 1);
}

/* Under a finger the held corner's disc is 44 across. */
@media (pointer: coarse) {
  .convert-crop__handle {
    --handle-hot-disc: var(--handle-reach-touch);
  }
}

/* Done, a chip over the picture's top, in the Keep all chip's look. */
.convert-crop__chip {
  position: absolute;
  top: var(--space-14);
  left: 50%;
  z-index: var(--convert-layer-chip);
  display: flex;
  align-items: center;
  box-sizing: border-box;
  height: var(--convert-kept-chip-height);
  padding: 0 var(--space-4);
  background: var(--canvas);
  border: 1px solid var(--line);
  border-radius: var(--radius-full);
  box-shadow: var(--elevation-3);
  transform: translateX(-50%);
}

:root[data-theme='dark'] .convert-crop__chip {
  border-color: var(--line-strong);
}

@media (pointer: coarse) {
  .convert-crop__chip {
    height: var(--convert-kept-chip-height-touch);
  }
}

.convert-crop__done {
  height: var(--convert-keep-all-height);
  min-height: 0;
  font: var(--type-tab);
  border-radius: var(--radius-full);
}
</style>
