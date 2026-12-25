<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { controlAction } from '../../composables/shell/controlRegistry'
import { ownLength } from '../../composables/ui/cssZoom'
import { fixedPointIn, scopeRoom, useShellScope } from '../../composables/ui/shellScope'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { fillBlanks } from '../../domain/fillBlanks'
import { RADIAL_DIVIDERS, RADIAL_HOLE, RADIAL_PLACES, RADIAL_REACH, RADIAL_RING, RADIAL_ROOM, radialItemAt, radialItemOff, radialNameCenter, radialSliceOutline, type RadialItemId } from '../../domain/radialToolbox'
import type { Tool } from '../../domain/tool'
import { useI18n } from '../../i18n/useI18n'
import AppIcon from '../ui/AppIcon.vue'
import IconButton from '../ui/IconButton.vue'

// Drawn in the app shell, outside the canvas's zoom (ADR 0034); its hole counts as outside the overlay.
const props = defineProps<{
  open: boolean
  /** In client px. */
  center: { x: number; y: number }
  activeTool?: Tool
  canUndo: boolean
  canRedo: boolean
  /** In the Tool pill's order; a missing one keeps its place and is off. */
  recents: readonly string[]
  picking?: boolean
  /** Of the bead the ring was opened on: Pick color takes it at once and Replace color
   * replaces it. Without it, Pick color arms the pick and Replace color is off. */
  pressedColor?: string
  /** A press that opens the ring where it lands (a right click or a hold on the Canvas) goes through with the ring
   * still open, and the Canvas closes it and opens it again there. */
  movesOn?: (event: PointerEvent) => boolean
}>()

const emit = defineEmits<{
  'select-tool': [tool: Tool]
  'pick-recent': [hex: string]
  'pick-color': []
  'replace-color': []
  undo: []
  redo: []
  shelf: []
  /** Escape or a press outside, the hole included, but for the one `movesOn` says. */
  close: []
}>()

const { t } = useI18n()

const rootEl = ref<HTMLElement>()

const items = computed(() =>
  RADIAL_PLACES.map((place) => {
    if ('recent' in place) {
      const hex = props.recents[place.recent]
      const name = `${t.value.toolPill.recent} ${place.recent + 1}`
      return { place, hex, name, meta: hex, label: hex ? `${name}, ${fillBlanks(t.value.toolPill.useColor, { color: hex })}` : name, off: radialItemOff(place.id, props) }
    }
    const action = controlAction(place.id)
    const off = radialItemOff(place.id, props)
    if (place.id === 'pick-color' && props.pressedColor) {
      const name = t.value.palette.pickThisColorLabel
      return { place, icon: action.icon, name, meta: props.pressedColor, label: `${name}, ${props.pressedColor}`, off, dot: props.pressedColor }
    }
    if (place.id === 'replace-color') {
      const name = action.name(t.value)
      return props.pressedColor
        ? { place, icon: action.icon, name, meta: props.pressedColor, label: `${name}, ${props.pressedColor}`, off }
        : { place, icon: action.icon, name: t.value.tools.replaceColorNone, meta: undefined, label: t.value.tools.replaceColorNoneLabel, off }
    }
    const lit = 'tool' in place ? place.tool === props.activeTool : place.id === 'pick-color' ? !!props.picking : undefined
    const name = action.name(t.value)
    return { place, icon: action.icon, name, meta: undefined, label: name, off, lit }
  }),
)

const viewBox = `${-RADIAL_REACH} ${-RADIAL_REACH} ${2 * RADIAL_REACH} ${2 * RADIAL_REACH}`
const dividerEnds = { from: -(RADIAL_RING.radius - RADIAL_RING.band / 4), to: -(RADIAL_RING.radius + RADIAL_RING.band / 4) }

/** Its slice of the band, cut out of a pad the ring's size, in percent of that pad. */
function sliceShape(id: RadialItemId): string {
  const half = 50
  const points = radialSliceOutline(id, (half * RADIAL_HOLE) / RADIAL_REACH, half)
  return `polygon(${points.map((point) => `${(half + point.x).toFixed(3)}% ${(half + point.y).toFixed(3)}%`).join(', ')})`
}
const sliceShapes = Object.fromEntries(RADIAL_PLACES.map((place) => [place.id, sliceShape(place.id)])) as Record<RadialItemId, string>

const scope = useShellScope()
const placeStyle = computed(() => {
  const at = fixedPointIn(scope, props.center)
  return { left: `${at.x}px`, top: `${at.y}px` }
})

/** Mouse or hovering pen only: a finger has no hover. */
const hovered = ref<RadialItemId>()
const named = computed(() => items.value.find((item) => item.place.id === hovered.value))

const nameEl = ref<HTMLElement>()
/** In the ring's own px: the least that keeps the name `float-edge` inside its shell's room at each side, however
 * long its language makes it. */
const nameShift = ref(0)
function placeName() {
  const root = rootEl.value
  if (!root || !nameEl.value) return
  const room = scopeRoom(scope)
  const center = ownLength(root, props.center.x - room.left)
  // `float-edge` in the ring's own px: its share of the ring's measured reach.
  const edge = (root.offsetWidth / 2) * (RADIAL_ROOM.edge / RADIAL_REACH)
  nameShift.value = radialNameCenter(center, nameEl.value.offsetWidth, ownLength(root, room.right - room.left), edge) - center
}
watch([named, () => props.center, () => props.open], placeName, { flush: 'post' })
onMounted(placeName)

function onPointerMove(event: PointerEvent) {
  if (event.pointerType === 'touch') return
  // On screen: the ring's own share of its measured box.
  const hole = ((rootEl.value?.getBoundingClientRect().width ?? 0) / 2) * (RADIAL_HOLE / RADIAL_REACH)
  hovered.value = radialItemAt({ x: event.clientX - props.center.x, y: event.clientY - props.center.y }, hole)
}

/** Stays pressed while the ring leaves, the one thing that confirms the pick. */
const picked = ref<RadialItemId>()

watch(() => props.open, (open) => {
  if (!open) return
  hovered.value = undefined
  picked.value = undefined
})

async function onClick(event: MouseEvent) {
  const id = (event.target as Element | null)?.closest<HTMLElement>('[data-radial-item]')?.dataset.radialItem
  const item = items.value.find((each) => each.place.id === id)
  if (!props.open || !item || item.off) return
  const { place } = item
  picked.value = place.id
  if ('tool' in place) emit('select-tool', place.tool)
  else if ('recent' in place) emit('pick-recent', item.hex!)
  else if (place.id === 'pick-color') emit('pick-color')
  else if (place.id === 'replace-color') emit('replace-color')
  else if (place.id === 'shelf') emit('shelf')
  else if (place.id === 'undo') emit('undo')
  else emit('redo')
  // Undo and Redo keep the ring open: nothing is left pressed for when it closes later.
  await nextTick()
  if (props.open) picked.value = undefined
}

useOverlayLayer({ isOpen: () => props.open, root: () => rootEl.value, close: () => emit('close'), keepsPress: (event) => !!props.movesOn?.(event) })
</script>

<template>
  <Transition name="radial-toolbox">
    <!-- A press on the ring must not take focus from where it was, and the browser's menu stays shut. -->
    <div
      v-show="open"
      ref="rootEl"
      class="radial-toolbox"
      :style="placeStyle"
      role="toolbar"
      :aria-label="t.a11y.toolsLandmark"
      data-testid="radial-toolbox"
      @click="onClick"
      @mousedown.prevent
      @contextmenu.prevent
      @pointermove="onPointerMove"
      @pointerleave="hovered = undefined"
    >
      <svg class="radial-toolbox__band" :viewBox="viewBox" aria-hidden="true" focusable="false">
        <circle class="radial-toolbox__fill" :r="RADIAL_RING.radius" :stroke-width="RADIAL_RING.band" />
        <circle class="radial-toolbox__rim" :r="RADIAL_REACH - 0.5" />
        <circle class="radial-toolbox__rim" :r="RADIAL_HOLE + 0.5" />
        <line v-for="angle in RADIAL_DIVIDERS" :key="angle" class="radial-toolbox__divider" :y1="dividerEnds.from" :y2="dividerEnds.to" :transform="`rotate(${angle})`" />
      </svg>

      <span
        v-for="item in items"
        :key="item.place.id"
        class="radial-toolbox__place"
        :class="{
          'radial-toolbox__place--under': !item.off && hovered === item.place.id,
          'radial-toolbox__place--picked': picked === item.place.id,
        }"
        :style="{ '--radial-angle': `${item.place.angle}deg` }"
      >
        <button
          v-if="'hex' in item"
          type="button"
          class="ui-control radial-toolbox__recent"
          :aria-label="item.label"
          :aria-disabled="item.off ? 'true' : undefined"
          :tabindex="-1"
          :data-radial-item="item.place.id"
          :data-testid="`radial-${item.place.id}`"
        >
          <span class="radial-toolbox__swatch" :class="{ 'radial-toolbox__swatch--missing': item.off }" :style="{ backgroundColor: item.hex }" />
          <span class="radial-toolbox__slice" :style="{ clipPath: sliceShapes[item.place.id] }" />
        </button>
        <IconButton
          v-else
          variant="pill"
          :label="item.label"
          :disabled="item.off"
          :selected="item.lit"
          :accent="!!item.lit"
          :tabindex="-1"
          :data-radial-item="item.place.id"
          :data-testid="`radial-${item.place.id}`"
        >
          <AppIcon v-if="item.icon" :name="item.icon" :size="22" />
          <span v-if="item.dot" class="radial-toolbox__pick-dot" :style="{ backgroundColor: item.dot }" />
          <span class="radial-toolbox__slice" :style="{ clipPath: sliceShapes[item.place.id] }" />
        </IconButton>
      </span>

      <span v-if="named" ref="nameEl" class="radial-toolbox__name" :style="{ '--radial-name-shift': `${nameShift}px` }" aria-hidden="true" data-testid="radial-name">
        <strong class="radial-toolbox__name-text">{{ named.name }}</strong>
        <span v-if="named.meta" class="radial-toolbox__name-meta">{{ named.meta }}</span>
      </span>
    </div>
  </Transition>
</template>

<style scoped>
/* Only the band takes the pointer, so the Canvas shows and is pressed through the hole. */
.radial-toolbox {
  --pill-tile: calc(var(--pill-thickness) - 2 * var(--space-4));
  --radial-reach: calc(var(--radial-radius) + var(--pill-thickness) / 2);
  position: fixed;
  z-index: var(--z-popover);
  width: calc(2 * var(--radial-reach));
  height: calc(2 * var(--radial-reach));
  margin: calc(-1 * var(--radial-reach)) 0 0 calc(-1 * var(--radial-reach));
  pointer-events: none;
}

/* One shape with a hole, so its shadow is a filter, not a box's. */
.radial-toolbox__band {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  filter: var(--elevation-float-filter);
}

.radial-toolbox__fill {
  fill: none;
  stroke: var(--elevated);
}

.radial-toolbox__rim,
.radial-toolbox__divider {
  fill: none;
  stroke: var(--line);
  stroke-width: 1px;
  vector-effect: non-scaling-stroke;
}

.radial-toolbox__divider {
  stroke: var(--line-soft);
}

:root[data-theme='contrast'] .radial-toolbox__rim {
  stroke: var(--line-strong);
}

.radial-toolbox__place {
  position: absolute;
  top: 50%;
  left: 50%;
  display: flex;
  transform: translate(-50%, -50%) rotate(var(--radial-angle)) translateY(calc(-1 * var(--radial-radius))) rotate(calc(-1 * var(--radial-angle)));
}

.radial-toolbox__place :deep(.icon-btn),
.radial-toolbox__recent {
  pointer-events: auto;
}

/* Cut to the item's slice. It replaces the square touch pad, which would reach into the neighbours' slices. */
.radial-toolbox__slice {
  position: absolute;
  top: 50%;
  left: 50%;
  width: calc(2 * var(--radial-reach));
  height: calc(2 * var(--radial-reach));
  transform: translate(-50%, -50%) rotate(var(--radial-angle)) translateY(var(--radial-radius)) rotate(calc(-1 * var(--radial-angle)));
}

.radial-toolbox :deep(.ui-control::before) {
  content: none;
}

.radial-toolbox__recent {
  position: relative;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--pill-tile);
  height: var(--pill-tile);
  padding: 0;
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: var(--radius-lg);
  transition: background-color var(--duration-fast) var(--ease-standard);
}

.radial-toolbox__recent[aria-disabled='true'] {
  cursor: not-allowed;
}

.radial-toolbox__swatch {
  box-sizing: border-box;
  width: var(--radial-swatch);
  height: var(--radial-swatch);
  border-radius: var(--radius-full);
  box-shadow: inset 0 0 0 1px var(--field-line);
}

.radial-toolbox__swatch--missing {
  border: 1px dashed var(--line-strong);
  box-shadow: none;
}

/* In the tile's lower right corner, clear of the eyedropper's tip. */
.radial-toolbox__pick-dot {
  position: absolute;
  right: var(--space-4);
  bottom: var(--space-4);
  box-sizing: border-box;
  width: var(--radial-pick-dot);
  height: var(--radial-pick-dot);
  border-radius: var(--radius-full);
  box-shadow: inset 0 0 0 1px var(--field-line);
}

.radial-toolbox__place--under :deep(.icon-btn:not(.icon-btn--selected)),
.radial-toolbox__place--under .radial-toolbox__recent {
  color: var(--ink);
  background: var(--hover-fill);
}

.radial-toolbox__recent:active:not([aria-disabled='true']),
.radial-toolbox-leave-active .radial-toolbox__place--picked :deep(.icon-btn),
.radial-toolbox-leave-active .radial-toolbox__place--picked .radial-toolbox__recent {
  color: var(--ink);
  background: var(--press-fill);
}

.radial-toolbox__name {
  position: absolute;
  bottom: calc(100% + var(--space-8));
  left: 50%;
  display: flex;
  gap: var(--space-8);
  align-items: baseline;
  box-sizing: border-box;
  width: max-content;
  max-width: min(var(--tooltip-max-width), calc(100vw - 2 * var(--float-edge)));
  padding: var(--space-6) var(--space-8);
  font: var(--type-small);
  line-height: var(--tooltip-line);
  color: var(--ink);
  background: var(--tooltip-fill);
  border: 1px solid var(--line-soft);
  border-radius: var(--radius-sm);
  box-shadow: var(--elevation-3);
  transform: translateX(calc(-50% + var(--radial-name-shift, 0px)));
}

.radial-toolbox__name-text {
  font-weight: 700;
}

.radial-toolbox__name-meta {
  font: var(--type-meta-tiny);
  line-height: var(--tooltip-line);
  color: var(--tooltip-muted);
}

.radial-toolbox-enter-active {
  transition:
    opacity var(--duration-base) var(--ease-out),
    transform var(--duration-base) var(--ease-out);
}

.radial-toolbox-enter-from {
  opacity: 0;
  transform: scale(0.94);
}

.radial-toolbox-leave-active {
  transition: opacity var(--radial-out) var(--ease-in);
}

.radial-toolbox-leave-active :deep(.icon-btn),
.radial-toolbox-leave-active .radial-toolbox__recent {
  pointer-events: none;
}

.radial-toolbox-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .radial-toolbox-enter-from {
    transform: none;
  }

  .radial-toolbox-leave-active {
    transition-duration: var(--duration-fast);
  }
}
</style>
