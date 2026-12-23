<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { TOOLTIP_HOLD_MS } from '../../domain/hold'
import { cssZoomOf } from '../../composables/ui/cssZoom'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { useKeyHints } from '../../composables/ui/useKeyHints'
import KeyChip from './KeyChip.vue'
import { tooltipOwners } from './tooltipOwner'
import type { TooltipProps } from './tooltipProps'

// Shows on hover held HOVER_DELAY_MS (not again after a press until the pointer leaves), keyboard focus, a touch/pen
// press held TOOLTIP_HOLD_MS or a click on a disabled or `opensOnClick` control.
const props = withDefaults(defineProps<TooltipProps>(), {
  body: undefined,
  placement: 'bottom',
  align: 'center',
  meta: undefined,
  announce: true,
  opensOnClick: false,
  suppressed: false,
  wide: false,
})

const detail = computed(() => (props.disabled ? props.disabledBody : props.body))
const { shown: hintsShown } = useKeyHints()
const shownKey = computed(() => (props.disabled || !hintsShown.value ? undefined : props.hotkey))
const rich = computed(() => !!detail.value || !!shownKey.value || !!props.meta?.length)

/** From the screen's edges. */
const VIEWPORT_MARGIN_PX = 8
const TRIGGER_GAP_PX = 6

/** How long after the release of a long press that showed the tip its click may still come, and is swallowed. */
const RELEASE_CLICK_MS = 1000
/** So passing over the trigger shows nothing. */
const HOVER_DELAY_MS = 400

const id = useId()
/** For the hover text check. */
const owners = tooltipOwners(getCurrentInstance())
const open = ref(false)
const pinned = ref(false)
const bubbleEl = ref<HTMLElement>()
const triggerEl = ref<HTMLElement>()
/** A test DOM may have no popovers. */
const topLayer = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype
const position = ref({ left: 0, top: 0 })
/** The bubble is placed on screen but drawn in its own px. */
const bubbleZoom = ref(1)
let resizeObserver: ResizeObserver | undefined

/** In the top layer no ancestor's `overflow` can cut it; a browser without popovers keeps it where it is, positioned
 * the same way. */
function setTopLayer(on: boolean) {
  const bubble = bubbleEl.value
  if (!bubble || !topLayer) return
  try {
    if (on && !bubble.matches(':popover-open')) bubble.showPopover()
    else if (!on && bubble.matches(':popover-open')) bubble.hidePopover()
  } catch {
    // Already in the wanted state.
  }
}

/** On the preferred side or, where that has no room, the other. The bubble is `fixed`, so it is measured against the
 * screen, not any column. */
async function place() {
  position.value = { left: 0, top: 0 }
  await nextTick()
  const bubble = bubbleEl.value?.getBoundingClientRect()
  const trigger = triggerEl.value?.getBoundingClientRect()
  if (!bubble || !trigger) return
  bubbleZoom.value = cssZoomOf(bubbleEl.value)
  const room = {
    bottom: window.innerHeight - VIEWPORT_MARGIN_PX - (trigger.bottom + TRIGGER_GAP_PX),
    top: trigger.top - TRIGGER_GAP_PX - VIEWPORT_MARGIN_PX,
  }
  const other = props.placement === 'top' ? 'bottom' : 'top'
  const side = room[props.placement] >= bubble.height || room[props.placement] >= room[other] ? props.placement : other
  const top = side === 'bottom' ? trigger.bottom + TRIGGER_GAP_PX : trigger.top - TRIGGER_GAP_PX - bubble.height
  const left = props.align === 'end' ? trigger.right - bubble.width : trigger.left + trigger.width / 2 - bubble.width / 2
  const fit = (value: number, size: number, screen: number) => Math.max(VIEWPORT_MARGIN_PX, Math.min(value, screen - VIEWPORT_MARGIN_PX - size))
  position.value = { left: fit(left, bubble.width, window.innerWidth), top: fit(top, bubble.height, window.innerHeight) }
}

async function openBubble() {
  await nextTick()
  setTopLayer(true)
  await place()
  if (bubbleEl.value && typeof ResizeObserver !== 'undefined') {
    // The bubble can change size after it is placed (a font or the key chip settling), and would poke past the screen's
    // edge.
    resizeObserver ??= new ResizeObserver(() => void place())
    resizeObserver.observe(bubbleEl.value)
  }
}

/** A scroll anywhere (the column, the canvas) or a resize moves the trigger from under the bubble. */
function follow(on: boolean) {
  const method = on ? 'addEventListener' : 'removeEventListener'
  window[method]('scroll', place, true)
  window[method]('resize', place)
}

/** Set by a press inside the trigger, so the focus that press gives it doesn't pop a tooltip over what was pressed. */
let pressing = false
/** Set by a press, until the pointer is really off the trigger: a control that captures the pointer for a drag makes
 * the browser report a leave at the press and an enter at the release, and that enter must not start the hover tip
 * again. */
let pressedUntilLeave = false

/** The trigger's edge counts as outside, where a real leave reports. */
function overTrigger(x: number, y: number): boolean {
  const box = triggerEl.value?.getBoundingClientRect()
  return !!box && x > box.left && x < box.right && y > box.top && y < box.bottom
}
let longPressTimer: ReturnType<typeof setTimeout> | undefined
/** The press held long enough to show the tip; its release's click is swallowed until the time below. */
let heldOpen = false
let swallowClickUntil = 0
/** Open by a click when its trigger was pressed again: that tap closes it. */
let wasPinned = false
let hoverTimer: ReturnType<typeof setTimeout> | undefined

function clearLongPress() {
  if (longPressTimer === undefined) return
  clearTimeout(longPressTimer)
  longPressTimer = undefined
}

function clearHover() {
  if (hoverTimer === undefined) return
  clearTimeout(hoverTimer)
  hoverTimer = undefined
}

function show() {
  clearHover()
  if (open.value || props.suppressed) return
  open.value = true
  follow(true)
  void openBubble()
}

function onPointerEnter(event: PointerEvent) {
  // A finger has no hover, and a tooltip would cover what it touches. A pen that can't hover (an older iPad) enters at
  // contact (`buttons` is 1): that is a press, which the long-press handles.
  if (event.pointerType === 'touch') return
  if (event.pointerType === 'pen' && event.buttons !== 0) return
  if (pressedUntilLeave) return
  clearHover()
  hoverTimer = setTimeout(show, HOVER_DELAY_MS)
}

function onPointerDown(event: PointerEvent) {
  pressing = true
  heldOpen = false
  swallowClickUntil = 0
  wasPinned = pinned.value
  // A finger's leave comes where it lifted, inside: it would block a later mouse.
  if (event.pointerType !== 'touch') pressedUntilLeave = true
  hide()
  if (event.pointerType === 'touch' || event.pointerType === 'pen') {
    clearLongPress()
    longPressTimer = setTimeout(() => {
      longPressTimer = undefined
      heldOpen = true
      show()
    }, TOOLTIP_HOLD_MS)
  }
}

/** Focus a script gives a control after a click or tap (a drawer or sheet opening onto its first control) isn't
 * focus-visible, and shouldn't pop a tooltip nobody asked for. */
function focusIsVisible(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement) || target !== document.activeElement) return true
  try {
    return target.matches(':focus-visible')
  } catch {
    return true
  }
}

function onFocusIn(event: FocusEvent) {
  if (!pressing && focusIsVisible(event.target)) show()
}

function hide() {
  clearHover()
  clearLongPress()
  pinned.value = false
  if (!open.value) return
  open.value = false
  resizeObserver?.disconnect()
  follow(false)
  setTopLayer(false)
}

function onPointerUp() {
  if (heldOpen) swallowClickUntil = performance.now() + RELEASE_CLICK_MS
  heldOpen = false
  hide()
}

/** The pointer's release has just hidden any tip, so it is shown again, and stays until leave, blur, Escape or a
 * press elsewhere. The click that ends a long press which showed the tip presses nothing. */
function onClick(event: MouseEvent) {
  if (performance.now() < swallowClickUntil) {
    swallowClickUntil = 0
    event.preventDefault()
    event.stopPropagation()
  }
  const tapClosesIt = props.opensOnClick && wasPinned
  wasPinned = false
  if (!(props.disabled || props.opensOnClick) || tapClosesIt) return
  show()
  pinned.value = true
}

/** Only a tip a click opened is a layer: a hover or focus tip must not take Escape or a press from the menu behind
 * it. A press outside closes it and still does what it does. */
useOverlayLayer({ isOpen: () => open.value && pinned.value, root: () => triggerEl.value, close: hide, outside: 'through' })

function onPointerLeave(event: PointerEvent) {
  if (!overTrigger(event.clientX, event.clientY)) pressedUntilLeave = false
  hide()
}

function onFocusOut() {
  pressing = false
  hide()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) hide()
}

watch(
  () => props.suppressed,
  (suppressed) => {
    if (suppressed) hide()
  },
)

onBeforeUnmount(() => {
  hide()
})

</script>

<template>
  <span
    ref="triggerEl"
    class="app-tooltip"
    @pointerenter="onPointerEnter"
    @pointerleave="onPointerLeave"
    @focusin="onFocusIn"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
    @click.capture="onClick"
    @pointercancel="hide"
    @focusout="onFocusOut"
    @keydown="onKeydown"
  >
    <slot :describedby="announce ? id : undefined" />
    <Transition name="app-tooltip">
      <span
        v-show="open"
        :id="id"
        ref="bubbleEl"
        class="app-tooltip__bubble"
        :class="{ 'app-tooltip__bubble--wide': wide }"
        :style="{ left: `${position.left / bubbleZoom}px`, top: `${position.top / bubbleZoom}px` }"
        :popover="topLayer ? 'manual' : undefined"
        role="tooltip"
        :aria-hidden="announce ? undefined : 'true'"
        data-testid="tooltip"
        :data-owner="owners"
      >
        <template v-if="rich">
          <span class="app-tooltip__head">
            <strong class="app-tooltip__name">{{ name }}</strong>
            <KeyChip v-if="shownKey" class="app-tooltip__key">{{ shownKey }}</KeyChip>
          </span>
          <span v-if="detail" class="app-tooltip__body" :class="{ 'app-tooltip__body--disabled': disabled }">{{ detail }}</span>
          <span v-for="line in meta" :key="line" class="app-tooltip__meta">{{ line }}</span>
        </template>
        <template v-else>{{ name }}</template>
      </span>
    </Transition>
  </span>
</template>

<style scoped>
.app-tooltip__bubble:has(.app-tooltip__head) {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.app-tooltip__head {
  display: flex;
  align-items: center;
  gap: var(--space-8);
}

.app-tooltip__name {
  font-weight: 700;
}

.app-tooltip__key {
  padding: 0 var(--space-4);
  font: var(--type-meta-tiny);
  line-height: var(--tooltip-line);
  color: var(--tooltip-muted);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-xs);
}

.app-tooltip__body {
  white-space: pre-line;
  font-weight: 500;
}

.app-tooltip__body--disabled {
  color: var(--tooltip-muted);
}

.app-tooltip__meta {
  font: var(--type-meta-tiny);
  line-height: var(--tooltip-line);
  color: var(--tooltip-muted);
}

.app-tooltip-enter-active {
  transition: opacity var(--duration-fast) var(--ease-out);
}

.app-tooltip-enter-from {
  opacity: 0;
}

.app-tooltip {
  display: inline-flex;
}

.app-tooltip__bubble {
  /* Placed in screen coordinates by the script; the rest undoes the popover's own box (centered, bordered,
     scrolling). */
  position: fixed;
  inset: auto;
  z-index: var(--z-tooltip);
  box-sizing: border-box;
  width: max-content;
  max-width: min(var(--tooltip-max-width), calc(100vw - 2 * var(--space-8)));
  margin: 0;
  padding: var(--space-6) var(--space-8);
  overflow: visible;
  /* A name with no space in it (a file's or a Project's) breaks inside the bubble. */
  overflow-wrap: anywhere;
  font: var(--type-small);
  line-height: var(--tooltip-line);
  color: var(--ink);
  pointer-events: none;
  background: var(--tooltip-fill);
  border: 1px solid var(--line-soft);
  border-radius: var(--radius-sm);
  box-shadow: var(--elevation-3);
}

/* Wraps wider before it gets taller. */
.app-tooltip__bubble--wide {
  max-width: min(var(--tooltip-max-width-wide), calc(100vw - 2 * var(--space-8)));
}
</style>
