<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ownLength, ownPoint } from '../../composables/ui/cssZoom'
import { controlAction } from '../../composables/shell/controlRegistry'
import { useElementSize } from '../../composables/ui/useElementSize'
import { useRovingFocus } from '../../composables/ui/useRovingFocus'
import { useScrollCut } from '../../composables/ui/useScrollCut'
import { useToolPillDrag } from '../../composables/tools/useToolPillDrag'
import { PALETTE_SHORTCUTS } from '../../domain/palette'
import { PILL_POSITIONS, PILL_TOOLS, isVerticalPill, litPillTool, pillBeside, pillPositionForKey, pillTileKey, type PillPosition, type PillRect, type PillTile } from '../../domain/toolPill'
import type { Tool } from '../../domain/tool'
import { useI18n } from '../../i18n/useI18n'
import { MARGIN_PX } from '../../rendering/marginSizes'
import AppIcon from '../ui/AppIcon.vue'
import AppTooltip from '../ui/AppTooltip.vue'
import IconButton from '../ui/IconButton.vue'
import { markOn } from '../ui/swatchMark'
import ColorPopover from './ColorPopover.vue'
import { fillBlanks } from '../../domain/fillBlanks'
import { useShellScope } from '../../composables/ui/shellScope'

const teleportTo = useShellScope().teleportTo

// Outside the canvas's zoom transform (ADR 0034). On a phone the tiles between Paint and the colour control scroll.
const props = withDefaults(defineProps<{
  activeTool: Tool
  hasClipboard?: boolean
  pasteArmed?: boolean
  mirrorOn?: boolean
  /** Its tile is lit, and the Select tile it runs under is not. */
  mirrorMarking?: boolean
  /** No tool tile is lit while Pick color from canvas waits for a bead. */
  picking?: boolean
  position: PillPosition
  /** The expanded Frame and its numbers, in the layer's px: the pill stands against it, and its places while dragged
   * stand round it. */
  beside?: PillRect
  /** Controls stand in the layer's top-left corner: the pill keeps clear of them, shorter where it must. */
  corner?: { width: number; height: number }
  colorHex?: string
  colorName?: string
  /** Newest first, the chosen one left out. */
  recentsInPill: readonly string[]
  popoverOpen: boolean
  /** The Replace color strip lies over its place along the bottom. */
  away?: boolean
  selectedColorId?: string
  customColor?: string
  /** A phone's expanded Frame: the pill fills its place and is not moved. */
  pinned?: 'center' | 'start'
  /** Why every tile is off while the Canvas is read-only; none while it draws. */
  offBody?: string
}>(), { mirrorOn: false, mirrorMarking: false, pinned: undefined })

const emit = defineEmits<{
  'select-tool': [tool: Tool]
  'paste-mode': []
  'turn-paste': []
  'update:position': [position: PillPosition]
  'update:popoverOpen': [open: boolean]
  'mirror-tile': []
  /** A tile was tapped or clicked, not keyed, before its own event: on touch its first tap says its name. */
  'tile-tap': [tile: PillTile]
  'pick-recent': [hex: string]
  'select-color': [colorId: string]
  'select-custom-color': [hex: string]
  /** In the drawing area's pixels; undefined when it cannot be measured. */
  rect: [rect: PillRect | undefined]
}>()

const { t } = useI18n()

const layerEl = ref<HTMLElement>()
const pillEl = ref<HTMLElement>()
const gripEl = ref<HTMLElement>()
const toolsEl = ref<HTMLElement>()
const colorTileEl = ref<HTMLElement>()

const vertical = computed(() => isVerticalPill(props.position))
const tiles = PILL_TOOLS.map((tool) => ({ tool, action: controlAction(`tool-${tool}`), key: pillTileKey(tool) }))
const pinnedTile = tiles.find((tile) => tile.tool === 'paint')!
const scrollingTiles = tiles.filter((tile) => tile !== pinnedTile)
/** As `placesBox` reads them. */
const PILL_POSITIONS_BY_SIDE = ['left', 'right', 'top', 'bottom'] as const
const tooltipPlacement = computed(() => ({ placement: vertical.value ? undefined : props.position === 'top' ? ('bottom' as const) : ('top' as const) }))
const pasteAction = controlAction('tool-paste')
const turnPasteAction = controlAction('turn-paste')
const mirrorAction = controlAction('mirror')
const mirrorLit = computed(() => props.mirrorOn || props.mirrorMarking)
const isActive = (tool: Tool) => litPillTool(props) === tool
const off = computed(() => (props.offBody === undefined ? {} : { disabled: true, disabledBody: props.offBody }))
const toolTile = (tile: (typeof tiles)[number]) => ({
  ...off.value,
  class: 'tool-pill__stop',
  variant: 'pill' as const,
  action: tile.action,
  tooltip: tooltipPlacement.value,
  hotkey: tile.key,
  showHotkey: true,
  selected: isActive(tile.tool),
  accent: isActive(tile.tool),
  tabindex: roving.tabIndexFor(isActive(tile.tool)),
  'data-testid': `pill-tool-${tile.tool}`,
})
const colorAction = controlAction('pill-colors')
const colorLabel = computed(() => fillBlanks(t.value.toolPill.color, { name: props.colorName ?? '' }))

const roving = useRovingFocus(pillEl, { selector: '.tool-pill__grip, .tool-pill__stop', axis: () => (vertical.value ? 'vertical' : 'horizontal') })

const buttonOf = (component: unknown) => (component as { $el?: HTMLElement } | null)?.$el?.querySelector('button') ?? undefined

const zonesEl = ref<HTMLElement>()
/** On screen: the box the four places span, so the pill snaps to the place it is dragged to. */
function placesBox(layer: DOMRect): PillRect {
  const [left, right, top, bottom] = PILL_POSITIONS_BY_SIDE.map((edge) => zonesEl.value?.querySelector(`.tool-pill-zone--${edge}`)?.getBoundingClientRect())
  if (!props.beside || !left?.width || !right?.width || !top?.height || !bottom?.height) return layer
  return { left: left.left, top: top.top, width: right.right - left.left, height: bottom.bottom - top.top }
}

const drag = useToolPillDrag(pillEl, layerEl, gripEl, {
  area: placesBox,
  fixed: () => !!props.pinned,
  onStart: () => emit('update:popoverOpen', false),
  onDrop: (position) => emit('update:position', position),
})

const toolsCut = useScrollCut(toolsEl, () => (vertical.value ? 'vertical' : 'horizontal'))


/** A key's click has no `detail`, and the keyboard has the Tooltip on focus. */
function tapped(event: MouseEvent, tile: PillTile) {
  if (event.detail !== 0) emit('tile-tap', tile)
}

function onGripKeydown(event: KeyboardEvent) {
  const next = pillPositionForKey(event.key)
  if (!next || props.pinned) return
  event.preventDefault()
  event.stopPropagation()
  emit('update:position', next)
}

/** From a click with no pointer detail: focus then goes into the popover. */
const colorByKey = ref(false)

function toggleColor(event: MouseEvent) {
  colorByKey.value = !props.popoverOpen && event.detail === 0
  emit('update:popoverOpen', !props.popoverOpen)
}

/** In the layer's own pixels, not the screen's, which the Homepage's zoom enlarges. */
function measure(): PillRect | undefined {
  const pill = pillEl.value?.getBoundingClientRect()
  const layer = layerEl.value
  if (!pill || !layer || pill.width === 0) return undefined
  const corner = ownPoint(layer, { clientX: pill.left, clientY: pill.top })
  return { left: corner.x, top: corner.y, width: ownLength(layer, pill.width), height: ownLength(layer, pill.height) }
}

// Shown only while the whole pill fits along its edge. Probed by drawing the recents and measuring, before the browser
// paints.
const recentsRoom = ref(true)
const probing = ref(false)
const showRecents = computed(() => recentsRoom.value || probing.value)
let latestProbe = 0
/** Not the scroll length, which the last tile's invisible touch pad (`.ui-control::before` on a coarse pointer)
 * grows by a few pixels. One pixel of slack for sub-pixel rounding. */
function tilesFit(tools: HTMLElement, isVertical: boolean): boolean {
  const tiles = tools.querySelectorAll('.ui-control')
  const first = tiles[0]?.getBoundingClientRect()
  const last = tiles[tiles.length - 1]?.getBoundingClientRect()
  if (!first || !last) return true
  return isVertical ? last.bottom - first.top <= tools.clientHeight + 1 : last.right - first.left <= tools.clientWidth + 1
}
async function probeRoom() {
  if (drag.dragging.value) return
  const probe = ++latestProbe
  probing.value = true
  await nextTick()
  if (probe !== latestProbe) return
  const tools = toolsEl.value
  if (tools && tools.clientWidth > 0) recentsRoom.value = tilesFit(tools, vertical.value)
  probing.value = false
}
const pillSize = useElementSize(pillEl, { box: 'border-box' })
const layerSize = useElementSize(layerEl)
/** A place five pill thicknesses long, round the expanded Frame where the pill would stand. */
function zoneStyle(edge: PillPosition) {
  const thickness = Math.min(pillSize.width.value, pillSize.height.value)
  if (!props.beside || !thickness) return undefined
  const { pillGap, pillEdge } = MARGIN_PX.expanded
  const long = (room: number) => Math.min(5 * thickness, room - 2 * pillGap)
  const size = isVerticalPill(edge) ? { width: thickness, height: long(layerSize.height.value) } : { width: long(layerSize.width.value), height: thickness }
  const { left, top } = pillBeside(edge, props.beside, size, { width: layerSize.width.value, height: layerSize.height.value }, pillGap, pillEdge, props.corner)
  return { left: `${left}px`, top: `${top}px`, width: `${size.width}px`, height: `${size.height}px`, right: 'auto', bottom: 'auto', transform: 'none' }
}
const cornerRoom = computed(() => {
  const { corner, position } = props
  if (!corner || (position !== 'left' && position !== 'top')) return undefined
  const around = 2 * MARGIN_PX.expanded.pillGap
  return position === 'left' ? { maxHeight: `calc(100% - ${corner.height + around}px)` } : { maxWidth: `calc(100% - ${corner.width + around}px)` }
})
const pillStyle = computed(() => {
  if (drag.dragging.value) return { left: `${drag.corner.value.left}px`, top: `${drag.corner.value.top}px` }
  if (!props.beside || !pillSize.width.value) return undefined
  const { pillGap, pillEdge } = MARGIN_PX.expanded
  const { left, top } = pillBeside(props.position, props.beside, { width: pillSize.width.value, height: pillSize.height.value }, { width: layerSize.width.value, height: layerSize.height.value }, pillGap, pillEdge, props.corner)
  return { ...cornerRoom.value, left: `${left}px`, top: `${top}px`, right: 'auto', bottom: 'auto', transform: 'none' }
})
watch(
  [layerSize.width, layerSize.height, () => props.position, () => props.recentsInPill.length, () => props.hasClipboard, () => props.pasteArmed, () => props.colorHex === undefined, () => props.corner, drag.dragging],
  () => void probeRoom(),
  { immediate: true, flush: 'post' },
)
// Not while dragged: the lifted pill is nowhere yet, and a Fit would count all under it as covered.
watch(
  [pillSize.width, pillSize.height, layerSize.width, layerSize.height, () => props.position, () => pillStyle.value?.left, () => pillStyle.value?.top, drag.dragging],
  () =>
    void nextTick(() => {
      if (!drag.dragging.value) emit('rect', measure())
    }),
  { immediate: true },
)
</script>

<template>
  <div
    ref="layerEl"
    class="tool-pill-layer"
    :class="{ 'tool-pill-layer--away': away }"
    data-testid="tool-pill-layer"
  >
    <div v-if="drag.showsZones.value" ref="zonesEl" class="tool-pill-zones" aria-hidden="true" data-testid="tool-pill-zones">
      <span
        v-for="edge in PILL_POSITIONS"
        :key="edge"
        class="tool-pill-zone"
        :class="[`tool-pill-zone--${edge}`, { 'tool-pill-zone--near': drag.dragging.value && drag.nearest.value === edge }]"
        :style="zoneStyle(edge)"
        :data-testid="`tool-pill-zone-${edge}`"
      />
    </div>

    <div
      ref="pillEl"
      class="tool-pill"
      :class="[`tool-pill--${position}`, pinned && `tool-pill--pinned-${pinned}`, { 'tool-pill--vertical': vertical, 'tool-pill--lifted': drag.dragging.value }]"
      :style="pillStyle"
      role="toolbar"
      :aria-label="t.a11y.toolsLandmark"
      :aria-orientation="vertical ? 'vertical' : 'horizontal'"
      data-tool-pill
      data-testid="tool-pill"
      :data-position="position"
      @pointerdown="drag.onPointerDown"
      @keydown="roving.onKeydown"
    >
      <button
        ref="gripEl"
        type="button"
        class="ui-control tool-pill__grip"
        :aria-label="t.toolPill.move"
        :aria-disabled="pinned ? true : undefined"
        tabindex="-1"
        data-testid="tool-pill-grip"
        @keydown="onGripKeydown"
        @pointerenter="drag.onGripPointerEnter"
        @pointerleave="drag.onGripPointerLeave"
      >
        <span class="tool-pill__grip-bar" />
      </button>

      <IconButton v-bind="toolTile(pinnedTile)" @click="tapped($event, pinnedTile.tool); emit('select-tool', pinnedTile.tool)" />

      <div
        ref="toolsEl"
        class="tool-pill__tools"
        :class="{ 'tool-pill__tools--cut-start': toolsCut === 'start' || toolsCut === 'both', 'tool-pill__tools--cut-end': toolsCut === 'end' || toolsCut === 'both' }"
        data-testid="tool-pill-tools"
      >
        <IconButton v-for="tile in scrollingTiles" :key="tile.tool" v-bind="toolTile(tile)" @click="tapped($event, tile.tool); emit('select-tool', tile.tool)" />

        <IconButton
          class="tool-pill__stop"
          variant="pill"
          :action="mirrorAction"
          :tooltip="tooltipPlacement"
          :hotkey="pillTileKey('mirror')"
          show-hotkey
          :selected="mirrorLit"
          :accent="mirrorLit"
          :pressed="mirrorLit"
          :tabindex="-1"
          v-bind="off"
          data-testid="pill-tool-mirror"
          @click="tapped($event, 'mirror'); emit('mirror-tile')"
        />

        <IconButton
          v-if="hasClipboard"
          class="tool-pill__stop"
          variant="pill"
          :action="pasteAction"
          :tooltip="tooltipPlacement"
          :hotkey="pillTileKey('paste')"
          show-hotkey
          :selected="!!pasteArmed"
          :accent="!!pasteArmed"
          :tabindex="roving.tabIndexFor(!!pasteArmed)"
          v-bind="off"
          data-testid="pill-tool-paste"
          @click="tapped($event, 'paste'); emit('paste-mode')"
        />

        <IconButton
          v-if="hasClipboard && pasteArmed"
          class="tool-pill__stop"
          variant="pill"
          :action="turnPasteAction"
          :tooltip="tooltipPlacement"
          :aria-pressed="undefined"
          :tabindex="-1"
          v-bind="off"
          data-testid="pill-turn-paste"
          @click="emit('turn-paste')"
        />
      </div>

      <span class="tool-pill__divider" role="presentation" />

      <IconButton
        :ref="(component) => (colorTileEl = buttonOf(component))"
        class="tool-pill__stop"
        variant="pill"
        :action="colorAction"
        :label="colorLabel"
        icon="palette"
        :tooltip="{ ...tooltipPlacement, suppressed: popoverOpen }"
        :selected="popoverOpen"
        :aria-pressed="undefined"
        :aria-expanded="popoverOpen"
        :tabindex="-1"
        v-bind="off"
        data-testid="pill-color"
        @click="toggleColor"
      >
        <AppIcon
          name="palette"
          :size="28"
          :class="['tool-pill__swatch', colorHex && `tool-pill__swatch--${markOn(colorHex)}`]"
          :style="{ '--pill-swatch': colorHex }"
        />
      </IconButton>

      <template v-if="showRecents">
        <AppTooltip
          v-for="(hex, index) in recentsInPill"
          :key="hex"
          :name="`${t.toolPill.recent} ${index + 1}`"
          :body="hex"
          :hotkey="`Shift+${PALETTE_SHORTCUTS[index]?.keyLabel}`"
          :announce="false"
        >
          <template #default="{ describedby }">
            <button
              type="button"
              class="ui-control tool-pill__stop tool-pill__recent"
              :aria-label="`${t.toolPill.recent} ${index + 1}, ${fillBlanks(t.toolPill.useColor, { color: hex })}`"
              :aria-describedby="describedby"
              :tabindex="-1"
              data-testid="pill-recent"
              @click="emit('pick-recent', hex)"
            >
              <span class="tool-pill__recent-swatch" :style="{ backgroundColor: hex }" />
            </button>
          </template>
        </AppTooltip>
      </template>

    </div>

    <!-- In the app shell, not the canvas box, which clips what it holds and stacks it under its bars: an iPad held
         sideways would hide the Custom color picker under the Progress bar. -->
    <Teleport defer :to="teleportTo">
      <ColorPopover
        v-if="popoverOpen"
        :tile="colorTileEl"
        :pill="pillEl"
        :position="position"
        :color-hex="colorHex"
        :color-name="colorName"
        :selected-color-id="selectedColorId"
        :custom-color="customColor"
        :focus-swatch="colorByKey"
        @close="emit('update:popoverOpen', false)"
        @select-color="emit('select-color', $event)"
        @select-custom-color="emit('select-custom-color', $event)"
      />
    </Teleport>
  </div>
</template>

<style scoped>
.tool-pill-layer--away {
  visibility: hidden;
}

/* Transparent to pointers; only the pill takes them. */
.tool-pill-layer {
  --pill-tile: calc(var(--pill-thickness) - 2 * var(--space-4));
  --pill-pad: var(--space-4);
  --pill-between: var(--space-2);
  --pill-icon: calc(var(--space-20) + var(--space-2));
  position: absolute;
  inset: 0;
  z-index: var(--z-canvas-overlay);
  pointer-events: none;
}

.tool-pill {
  position: absolute;
  display: flex;
  align-items: center;
  gap: var(--pill-between);
  box-sizing: border-box;
  padding: var(--pill-pad);
  /* A pill longer than its edge scrolls its tools, not itself. */
  overflow: hidden;
  pointer-events: auto;
  touch-action: pan-x;
  background: var(--elevated);
  border: 1px solid var(--line);
  border-radius: var(--radius-full);
  box-shadow: var(--elevation-float);
}

.tool-pill__tools {
  --fade-to: to right;
  --fade-start: 0px;
  --fade-end: 0px;
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  gap: var(--pill-between);
  min-width: 0;
  min-height: 0;
  /* Reaches the pill's padding, so a tile's touch target is not cut by its scrolling. */
  margin-block: calc(-1 * var(--pill-pad));
  padding-block: var(--pill-pad);
  overflow: auto hidden;
  overscroll-behavior: contain;
  scrollbar-width: none;
  touch-action: pan-x;
}

.tool-pill__tools::-webkit-scrollbar {
  display: none;
}

/* Fades where tiles are cut, so a phone shows the tools go on. */
.tool-pill__tools--cut-start {
  --fade-start: var(--pill-fade);
}

.tool-pill__tools--cut-end {
  --fade-end: var(--pill-fade);
}

.tool-pill__tools--cut-start,
.tool-pill__tools--cut-end {
  mask-image: linear-gradient(var(--fade-to), transparent, var(--ink) var(--fade-start), var(--ink) calc(100% - var(--fade-end)), transparent);
}

.tool-pill--vertical .tool-pill__tools {
  --fade-to: to bottom;
  flex-direction: column;
  margin: 0 calc(-1 * var(--pill-pad));
  padding: 0 var(--pill-pad);
  overflow: hidden auto;
  touch-action: pan-y;
}

.tool-pill--bottom,
.tool-pill--top {
  left: 50%;
  /* A box placed at `left: 50%` would otherwise be sized to half its layer. */
  width: max-content;
  max-width: calc(100% - 2 * var(--pill-gap));
  transform: translateX(-50%);
}

.tool-pill--bottom {
  bottom: var(--pill-gap);
}

.tool-pill--top {
  top: var(--pill-gap);
}

.tool-pill--vertical {
  flex-direction: column;
  top: 50%;
  height: max-content;
  max-height: calc(100% - 2 * var(--pill-gap));
  touch-action: pan-y;
  transform: translateY(-50%);
}

.tool-pill--left {
  left: var(--pill-gap);
}

.tool-pill--right {
  right: var(--pill-gap);
}

/* In a phone's expanded foot the layer is the pill's own row, its grip still. */
.tool-pill--pinned-center {
  bottom: 0;
  max-width: 100%;
}

.tool-pill--pinned-start {
  top: 50%;
  bottom: auto;
  left: 0;
  max-width: 100%;
  transform: translateY(-50%);
}

.tool-pill--pinned-center .tool-pill__grip,
.tool-pill--pinned-start .tool-pill__grip {
  cursor: default;
}

.tool-pill--lifted {
  top: auto;
  right: auto;
  bottom: auto;
  width: max-content;
  height: auto;
  max-width: none;
  max-height: none;
  cursor: grabbing;
  transform: none;
  box-shadow: var(--elevation-3);
}

.tool-pill__grip {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--pill-grip);
  height: var(--pill-tile);
  padding: 0;
  cursor: grab;
  background: none;
  border: 0;
  border-radius: var(--radius-lg);
  touch-action: none;
}

.tool-pill-layer {
  --pill-grip: calc(var(--space-16) + var(--space-2));
}

.tool-pill--vertical .tool-pill__grip {
  width: var(--pill-tile);
  height: var(--pill-grip);
}

.tool-pill__grip-bar {
  width: var(--space-4);
  height: var(--pill-icon);
  background: var(--muted);
  border-radius: var(--radius-full);
}

.tool-pill--vertical .tool-pill__grip-bar {
  width: var(--pill-icon);
  height: var(--space-4);
}

.tool-pill__grip:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

.tool-pill__divider {
  flex: none;
  width: 1px;
  height: var(--space-24);
  margin: 0 var(--space-4);
  background: var(--line-soft);
}

.tool-pill--vertical .tool-pill__divider {
  width: var(--space-24);
  height: 1px;
  margin: var(--space-4) 0;
}

/* The `palette` icon's body is its file's first path, its dabs the last. 1.4 at 28px draws as heavy as the
   neighbours' 1.75 at 22px. */
.tool-pill__swatch :deep(path:first-child) {
  fill: var(--pill-swatch, none);
  stroke-width: 1.4;
}

.tool-pill__swatch--dark,
.tool-pill__swatch--light {
  color: var(--ink);
}

.tool-pill__swatch--dark :deep(path:last-child) {
  stroke: var(--swatch-mark-dark);
}

.tool-pill__swatch--light :deep(path:last-child) {
  stroke: var(--swatch-mark-light);
}

.tool-pill__recent {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--muted);
  background: none;
  border: 0;
  border-radius: var(--radius-lg);
}

.tool-pill__recent {
  width: calc(var(--space-32) - var(--space-2));
  height: var(--pill-tile);
}

.tool-pill--vertical .tool-pill__recent {
  width: var(--pill-tile);
  height: calc(var(--space-32) - var(--space-2));
}

.tool-pill__recent-swatch {
  width: calc(var(--space-16) + var(--space-2));
  height: calc(var(--space-16) + var(--space-2));
  border-radius: var(--radius-full);
  /* So Black shows on the dark pill. */
  box-shadow: inset 0 0 0 1px var(--field-line);
}

@media (hover: hover) {
  .tool-pill__recent:hover {
    color: var(--ink);
    background: var(--hover-fill);
  }
}

.tool-pill__recent:active {
  background: var(--press-fill);
}

.tool-pill__recent:focus-visible {
  outline: var(--focus-width) solid var(--focus-ring);
  outline-offset: var(--focus-offset);
}

/* The end's radius less the padding and line is half the tile, so the tile is round. The grip at the near end is
   already as round as its 18px allow. */
.tool-pill > :deep(:last-child > :is(.tool-pill__stop, .tool-pill__recent)) {
  border-radius: var(--radius-full);
}

/* Two-toned, dashes over a solid line, so one of the two stands out on any Background or picture. */
.tool-pill-zones {
  position: absolute;
  inset: 0;
}

.tool-pill-zone {
  --zone-edge: 2px;
  position: absolute;
  box-sizing: border-box;
  border: var(--zone-edge) solid var(--elevated);
  border-radius: var(--radius-full);
  transition: background var(--duration-slow) var(--ease-standard);
}

.tool-pill-zone::before {
  position: absolute;
  inset: calc(-1 * var(--zone-edge));
  content: '';
  border: var(--zone-edge) dashed var(--muted);
  border-radius: inherit;
}

.tool-pill-zone--bottom,
.tool-pill-zone--top {
  left: 50%;
  width: calc(var(--pill-thickness) * 5);
  max-width: calc(100% - 2 * var(--pill-gap));
  height: var(--pill-thickness);
  transform: translateX(-50%);
}

.tool-pill-zone--bottom {
  bottom: var(--pill-gap);
}

.tool-pill-zone--top {
  top: var(--pill-gap);
}

.tool-pill-zone--left,
.tool-pill-zone--right {
  top: 50%;
  width: var(--pill-thickness);
  height: calc(var(--pill-thickness) * 5);
  max-height: calc(100% - 2 * var(--pill-gap));
  transform: translateY(-50%);
}

.tool-pill-zone--left {
  left: var(--pill-gap);
}

.tool-pill-zone--right {
  right: var(--pill-gap);
}

.tool-pill-zone--near {
  background: color-mix(in srgb, var(--accent) 14%, transparent);
}

.tool-pill-zone--near::before {
  border-color: var(--accent);
}

@media (prefers-contrast: more) {
  .tool-pill {
    border-color: var(--line-strong);
  }
}
</style>
