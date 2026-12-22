<script setup lang="ts">
import { computed, ref } from 'vue'
import { controlAction } from '../../composables/shell/controlRegistry'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { reachClearOf, type ScreenBox } from '../../composables/canvas/pictureBarPlacement'
import { ownPoint } from '../../composables/ui/cssZoom'
import { CROP_HANDLES, type CropHandle } from '../../domain/convertSize'
import { fillBlanks } from '../../domain/fillBlanks'
import {
  cropPulledBy,
  leastCropPx,
  placeChangedVisibly,
  radians,
  REFERENCE_CORNERS,
  resizedFromCorner,
  sameCrop,
  turnedToward,
  visibleOf,
  type OpacityStep,
  type ReferenceCorner,
  type ReferenceCrop,
  type ReferencePicture,
  type ReferencePlace,
  type WidthLimits,
} from '../../domain/referenceImage'
import { useI18n } from '../../i18n/useI18n'
import { CROP_HANDLE_PLACES, type HandleId } from '../../rendering/frameHandles'
import { reachLimit } from '../../rendering/handleSizes'
import { arrowMove, placeOnScreen, REFERENCE_TURN_CLEAR_PX, REFERENCE_TURN_OFFSET_PX, screenToGrid, type ReferenceView } from '../../rendering/referenceImage'
import AppHandle from '../ui/AppHandle.vue'
import AppIcon from '../ui/AppIcon.vue'

// In screen px, standing on the part of the picture that shows. The picture bar, not a handle, moves the picture.
const props = defineProps<{
  place: ReferencePlace
  /** Its height over its width. */
  aspect: number
  limits: WidthLimits
  /** None for the whole picture. */
  crop?: ReferenceCrop
  cropping: boolean
  /** In pixels: what the crop is pulled in. */
  picture: Pick<ReferencePicture, 'width' | 'height'>
  /** In grid px: what an arrow moves a crop edge. */
  bead: number
  opacity: OpacityStep
  /** The picture's grid px are drawn through it. */
  view: ReferenceView & { viewport: { width: number; height: number } }
  size?: { beads: string; measure: string }
  /** On screen: the Turn handle stands below the Frame's sheet where the picture lies under it. */
  sheet?: ScreenBox
  /** On screen: the Turn handle stands on beyond the picture bar where it would land under it. */
  bar?: ScreenBox
}>()
const emit = defineEmits<{
  /** Drawn but not saved. */
  preview: [place: ReferencePlace]
  commit: [place: ReferencePlace, announcement: string]
  /** Drawn but not saved; none is the whole picture. */
  'preview-crop': [crop: ReferenceCrop | undefined]
  'commit-crop': [crop: ReferenceCrop | undefined, announcement?: string]
  /** From Escape or a press outside. */
  'leave-crop': []
  /** The picture bar hides while a handle is pressed. */
  pressing: [on: boolean]
}>()

const { t } = useI18n()
const words = computed(() => t.value.referenceImage)
const rootEl = ref<HTMLElement>()

/** Below the picture's bottom edge or above its top edge, and how far past it. */
interface TurnStand {
  below: boolean
  reach: number
}

const press = ref<{
  kind: 'turn' | ReferenceCorner | CropHandle
  pointer: number
  at: { x: number; y: number }
  /** In grid px: a crop is pulled by the pointer's travel from where the press began. */
  grid: { x: number; y: number }
  from: ReferencePlace
  place: ReferencePlace
  crop: { from: ReferenceCrop | undefined; now: ReferenceCrop | undefined }
  turn: TurnStand
}>()
const shown = computed(() => press.value?.place ?? props.place)
const kept = computed(() => visibleOf(shown.value, shown.value.width * props.aspect, props.crop))
const onScreen = computed(() => placeOnScreen(props.view, kept.value.place, kept.value.height))
const cropWords = (handle: CropHandle) => controlAction(`crop-${handle}`).name(t.value)

/** From the middle of the picture's bottom edge on screen (`below`) or its top edge's, and the way the Turn handle's
 * stem runs on from it. */
function stemFrom(below: boolean) {
  const { centre, height, angle } = onScreen.value
  const turn = radians(angle)
  const side = below ? 1 : -1
  const way = { x: -Math.sin(turn) * side, y: Math.cos(turn) * side }
  return { from: { x: centre.x + (way.x * height) / 2, y: centre.y + (way.y * height) / 2 }, way }
}

/** How far past the edge and the spot on screen: below, on beyond the Frame's margin sheet where the handle would
 * land on it; and on beyond the picture bar where it would land under it, as on a picture turned bottom edge up. */
function standOn(below: boolean) {
  const { from, way } = stemFrom(below)
  const spot = (reach: number) => ({ x: from.x + way.x * reach, y: from.y + way.y * reach })
  let reach = REFERENCE_TURN_OFFSET_PX
  const sheet = props.sheet
  const at = spot(reach)
  if (below && sheet && way.y >= 0.7 && at.x >= sheet.left && at.x <= sheet.left + sheet.width && at.y >= sheet.top && at.y <= sheet.top + sheet.height) {
    reach += (sheet.top + sheet.height - at.y) / way.y + REFERENCE_TURN_OFFSET_PX / 2
  }
  reach = reachClearOf(from, way, reach, props.bar, REFERENCE_TURN_CLEAR_PX)
  return { reach, spot: spot(reach) }
}

/** Above the top edge where there is no room below. A press holds it where it stood: the bar is away meanwhile, and
 * a handle that changed sides under the pointer would turn the picture half round at every move. */
const turnStand = computed<TurnStand>(() => {
  if (press.value) return press.value.turn
  const { reach, spot } = standOn(true)
  const { width, height } = props.view.viewport
  const below = spot.x >= 0 && spot.y >= 0 && spot.x <= width && spot.y <= height
  return { below, reach: below ? reach : standOn(false).reach }
})
const stemStyle = computed(() => ({ height: `calc(${turnStand.value.reach}px - var(--reference-turn) / 2)` }))

const sizeChipStyle = computed(() => {
  const at = press.value?.at
  return at && { left: `${at.x + 16}px`, top: `${at.y + 16}px` }
})
const resizing = computed(() => !!press.value && press.value.kind !== 'turn')

const pictureStyle = computed(() => {
  const { centre, width, height, angle } = onScreen.value
  return { left: `${centre.x}px`, top: `${centre.y}px`, width: `${width}px`, height: `${height}px`, transform: `translate(-50%, -50%) rotate(${angle}deg)` }
})

/** As the corner points on screen once the picture is turned. */
const HANDLE_DEGREES: Record<HandleId, number> = { 'top-left': 225, top: 270, 'top-right': 315, right: 0, 'bottom-right': 45, bottom: 90, 'bottom-left': 135, left: 180 }
const CURSORS = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize']
const cursorOf = (place: HandleId) => CURSORS[Math.round((((HANDLE_DEGREES[place] + onScreen.value.angle) % 180) + 180) / 45) % 4]

const handleLimit = computed(() => reachLimit(onScreen.value))

const angleText = computed(() => `${Math.round(shown.value.angle)}°`)
const groupName = computed(() => fillBlanks(words.value.groupName, { opacity: props.opacity, angle: Math.round(props.place.angle) }))

/** In the drawing area's own px. */
function local(event: PointerEvent): { x: number; y: number } {
  return ownPoint(rootEl.value, event)
}

/** In the stored picture's pixels, at the scale it lies. */
const leastCrop = computed(() => leastCropPx(props.limits, shown.value, props.picture))

function begin(event: PointerEvent, kind: 'turn' | ReferenceCorner | CropHandle) {
  if (event.button !== 0) return
  // A second finger is a pinch, which moves the view: the drag gives way and the picture goes back.
  if (press.value) {
    if (event.pointerId !== press.value.pointer) cancel()
    return
  }
  event.stopPropagation()
  ;(event.currentTarget as Element).setPointerCapture?.(event.pointerId)
  const at = local(event)
  press.value = { kind, pointer: event.pointerId, at, grid: screenToGrid(props.view, at), from: props.place, place: props.place, crop: { from: props.crop, now: props.crop }, turn: turnStand.value }
  emit('pressing', true)
}

function drag(event: PointerEvent) {
  const pressed = press.value
  if (!pressed || event.pointerId !== pressed.pointer) return
  const point = screenToGrid(props.view, local(event))
  if (isCropHandle(pressed.kind)) {
    const crop = cropPulledBy(pressed.crop.from, pressed.kind, { x: point.x - pressed.grid.x, y: point.y - pressed.grid.y }, pressed.from, props.picture, leastCrop.value)
    press.value = { ...pressed, crop: { ...pressed.crop, now: crop }, at: local(event) }
    emit('preview-crop', crop)
    return
  }
  const kind = pressed.kind
  const place = placeChangedVisibly(pressed.from, props.aspect, props.crop, (visible, aspect) =>
    kind === 'turn' ? turnedToward(visible, point, { below: pressed.turn.below, fine: event.shiftKey }) : resizedFromCorner(visible, aspect, kind, point, props.limits),
  )
  press.value = { ...pressed, place, at: local(event) }
  emit('preview', place)
}

function end(event: PointerEvent) {
  const pressed = press.value
  if (!pressed || event.pointerId !== pressed.pointer) return
  press.value = undefined
  emit('pressing', false)
  if (isCropHandle(pressed.kind)) return emit('commit-crop', pressed.crop.now, sameCrop(pressed.crop.from, pressed.crop.now) ? undefined : words.value.cropped)
  if (pressed.place === pressed.from) return
  emit('commit', pressed.place, pressed.kind === 'turn' ? fillBlanks(words.value.turned, { angle: Math.round(pressed.place.angle) }) : words.value.resized)
}

function cancel() {
  const pressed = press.value
  press.value = undefined
  if (!pressed) return
  emit('pressing', false)
  if (isCropHandle(pressed.kind)) emit('commit-crop', pressed.crop.from)
  else emit('preview', pressed.from)
}

const isCropHandle = (kind: string): kind is CropHandle => (CROP_HANDLES as readonly string[]).includes(kind)

/** One bead the way the arrow points on screen, ten with Shift. */
function onCropKey(event: KeyboardEvent, handle: CropHandle) {
  const by = arrowMove(props.view, props.bead, event)
  if (!by) return
  event.preventDefault()
  event.stopPropagation()
  const crop = cropPulledBy(props.crop, handle, by, props.place, props.picture, leastCrop.value)
  if (!sameCrop(props.crop, crop)) emit('commit-crop', crop, words.value.cropped)
}

// A press on the picture bar or in Convert to beads' popover goes on to its own control and leaves crop mode on.
useOverlayLayer({
  isOpen: () => props.cropping,
  root: () => rootEl.value,
  close: () => emit('leave-crop'),
  keepsPress: (event) => event.target instanceof Element && event.target.closest('[data-testid="picture-bar"], [data-testid="convert-to-beads"]') !== null,
})
</script>

<template>
  <div ref="rootEl" class="reference-adjust" data-testid="reference-adjust">
    <div
      class="reference-adjust__picture"
      :style="pictureStyle"
      role="group"
      :aria-label="groupName"
      data-testid="reference-adjust-picture"
      @pointermove="drag"
      @pointerup="end"
      @pointercancel="cancel"
    >
      <template v-if="cropping">
        <AppHandle
          v-for="handle in CROP_HANDLES"
          :key="handle"
          :place="CROP_HANDLE_PLACES[handle]"
          :hot="press?.kind === handle"
          :limit="handleLimit"
          class="reference-adjust__corner reference-adjust__crop"
          :class="`reference-adjust__corner--${CROP_HANDLE_PLACES[handle]}`"
          :aria-label="cropWords(handle)"
          :style="{ cursor: cursorOf(CROP_HANDLE_PLACES[handle]) }"
          :data-testid="`reference-adjust-crop-${handle}`"
          @pointerdown="begin($event, handle)"
          @keydown="onCropKey($event, handle)"
        />
      </template>
      <template v-else>
        <AppHandle
          v-for="corner in REFERENCE_CORNERS"
          :key="corner"
          :place="corner"
          :hot="press?.kind === corner"
          :limit="handleLimit"
          class="reference-adjust__corner"
          :class="`reference-adjust__corner--${corner}`"
          tabindex="-1"
          :aria-label="words.corners[corner]"
          :style="{ cursor: cursorOf(corner) }"
          :data-testid="`reference-adjust-${corner}`"
          @pointerdown="begin($event, corner)"
        />
      </template>
      <span v-if="!cropping" class="reference-adjust__turn" :class="{ 'reference-adjust__turn--below': turnStand.below }">
        <span class="reference-adjust__stem" :style="stemStyle" aria-hidden="true" />
        <button
          class="reference-adjust__turn-handle"
          :class="{ 'reference-adjust__turn-handle--active': press?.kind === 'turn' }"
          type="button"
          tabindex="-1"
          :aria-label="words.turn"
          data-testid="reference-adjust-turn"
          @pointerdown="begin($event, 'turn')"
        >
          <AppIcon name="rotate" :size="12" />
        </button>
        <span v-if="press?.kind === 'turn'" class="reference-adjust__angle" data-testid="reference-adjust-angle">{{ angleText }}</span>
      </span>
    </div>
    <div v-if="resizing && size && sizeChipStyle" class="reference-adjust__size" :style="sizeChipStyle" data-testid="reference-adjust-size">
      <span class="reference-adjust__size-beads">{{ size.beads }}</span>
      <span class="reference-adjust__size-measure">{{ size.measure }}</span>
    </div>
  </div>
</template>

<style scoped>
/* Only the picture and its handles take a press. */
.reference-adjust {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.reference-adjust__picture {
  position: absolute;
  box-sizing: border-box;
  /* No outline over the beads, and a press on the picture is the tool's. The border keeps the handles' place on its
     edge. */
  border: var(--reference-outline) solid transparent;
  pointer-events: none;
  touch-action: none;
}

.reference-adjust__corner,
.reference-adjust__turn-handle {
  pointer-events: auto;
}

.reference-adjust__corner {
  --handle-color: var(--ink);
}

.reference-adjust__corner--top-left {
  top: calc(-1 * var(--reference-outline));
  left: calc(-1 * var(--reference-outline));
}

.reference-adjust__corner--top-right {
  top: calc(-1 * var(--reference-outline));
  left: calc(100% + var(--reference-outline));
}

.reference-adjust__corner--bottom-right {
  top: calc(100% + var(--reference-outline));
  left: calc(100% + var(--reference-outline));
}

.reference-adjust__corner--bottom-left {
  top: calc(100% + var(--reference-outline));
  left: calc(-1 * var(--reference-outline));
}

.reference-adjust__corner--top,
.reference-adjust__corner--bottom {
  left: 50%;
}

.reference-adjust__corner--top {
  top: calc(-1 * var(--reference-outline));
}

.reference-adjust__corner--bottom {
  top: calc(100% + var(--reference-outline));
}

.reference-adjust__corner--left,
.reference-adjust__corner--right {
  top: 50%;
}

.reference-adjust__corner--left {
  left: calc(-1 * var(--reference-outline));
}

.reference-adjust__corner--right {
  left: calc(100% + var(--reference-outline));
}

.reference-adjust__crop {
  --handle-color: var(--accent-2);
}

.reference-adjust__turn {
  position: absolute;
  bottom: 100%;
  left: 50%;
  display: flex;
  flex-direction: column-reverse;
  align-items: center;
  transform: translateX(-50%);
}

.reference-adjust__turn--below {
  top: 100%;
  bottom: auto;
  flex-direction: column;
}

.reference-adjust__size {
  position: absolute;
  display: flex;
  flex-direction: column;
  padding: var(--space-4) var(--space-8);
  white-space: nowrap;
  background: var(--tooltip-fill);
  border-radius: var(--radius-sm);
  box-shadow: var(--elevation-3);
}

.reference-adjust__size-beads {
  font: var(--type-small);
  color: var(--ink);
}

.reference-adjust__size-measure {
  font: var(--type-meta-small);
  color: var(--muted);
}

.reference-adjust__stem {
  width: 0;
  border-left: var(--reference-outline) dashed var(--ink);
}

.reference-adjust__turn-handle {
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: var(--reference-turn);
  height: var(--reference-turn);
  padding: 0;
  color: var(--ink);
  background: var(--canvas);
  border: var(--reference-outline) solid var(--ink);
  border-radius: var(--radius-full);
  cursor: grab;
  touch-action: none;
}

.reference-adjust__turn-handle--active {
  color: var(--on-accent);
  background: var(--accent);
  cursor: grabbing;
}

@media (pointer: coarse) {
  .reference-adjust__turn-handle {
    box-shadow: 0 0 0 calc((var(--touch-target) - var(--reference-turn)) / 2) transparent;
  }
}

.reference-adjust__angle {
  position: absolute;
  left: calc(100% + var(--space-8));
  padding: var(--space-2) var(--space-6);
  font: var(--type-meta-small);
  color: var(--ink);
  white-space: nowrap;
  background: var(--tooltip-fill);
  border-radius: var(--radius-sm);
  box-shadow: var(--elevation-3);
}
</style>
