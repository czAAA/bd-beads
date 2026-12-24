<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, useId, watch } from 'vue'
import { ownLength } from '../../composables/ui/cssZoom'
import { useAnchoredPosition } from '../../composables/ui/useAnchoredPosition'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { useShellScope } from '../../composables/ui/shellScope'
import { scrollCut, useScrollPosition } from '../../composables/ui/useScrollCut'
import { PANEL_CONTEXT } from './panelContext'
import { PANEL_OPENERS } from './panels'
import IconButton from '../ui/IconButton.vue'
import KeyChip from '../ui/KeyChip.vue'
import { useI18n } from '../../i18n/useI18n'
import type { Region } from '../../rendering/surfaceView'
import { usePressClosed } from '../../composables/shell/usePressClosed'
import { useReplaceColor } from '../../composables/palette/useReplaceColorFlow'
import { wouldRaiseKeyboard } from '../../composables/ui/touchKeyboard'

// A `sub` slot is a stack of subpanels: Back and Escape pop one.
const props = defineProps<{
  title: string
  /** By test id. */
  anchor: string
  /** The Menu is a plain region, its rows buttons; the other panels and every subpanel are dialogs. */
  menu?: boolean
  /** Opens without focusing a field, so a tablet's keyboard stays down. */
  skipsFields?: boolean
  width?: string
  align?: 'start' | 'end'
  /** A press on the canvas's drawing leaves the panel open, so a Selection it exports can be moved or resized. */
  keepsCanvas?: boolean
  subTitle?: string
  subMeta?: string
  /** Its key as a chip where the meta sits, where key hints show. */
  subKey?: string
  subWidth?: string
  /** Escape then closes the panel instead of going back. */
  startInSub?: boolean
  /** The row, by test id, that Back from a subpanel the panel opened on takes focus to. */
  subOpener?: string
}>()
const emit = defineEmits<{ close: []; placed: [box: Region] }>()

const { t } = useI18n()
/** With the row that opened it, found again by its test id to take focus back from Back. */
interface SubLevel {
  title?: string
  /** The panel's `subMeta` when none. */
  meta?: string
  returnTestId: string | null
}
const stack = ref<SubLevel[]>(props.startInSub ? [{ returnTestId: props.subOpener ?? null }] : [])
const inSub = computed(() => stack.value.length > 0)
const depth = computed(() => stack.value.length)
const openedInSub = props.startInSub ?? false
const currentTitle = computed(() => stack.value.at(-1)?.title ?? props.subTitle)
const currentMeta = computed(() => stack.value.at(-1)?.meta ?? props.subMeta)
const subBodyEl = ref<HTMLElement>()
/** A tablet shows no scrollbar, so the edge where more lies fades and a thumb shows how much of the body shows and
 * where. */
const bodyScroll = useScrollPosition(subBodyEl, () => 'vertical')
const bodyCut = computed(() => scrollCut(bodyScroll.value))
const thumbStyle = computed(() => {
  const { scrolled, shown, whole } = bodyScroll.value
  if (bodyCut.value === 'none') return undefined
  return { '--thumb-size': String(shown / whole), '--thumb-at': String(Math.min(1, scrolled / (whole - shown))) }
})
function openSub(title?: string, level: { meta?: string; opener?: string } = {}) {
  stack.value.push({ title, meta: level.meta, returnTestId: level.opener ?? document.activeElement?.getAttribute('data-testid') ?? null })
  void nextTick(focusEntry)
}
function goBack() {
  const testId = stack.value.pop()?.returnTestId
  void nextTick(() => {
    const row = testId ? panelEl.value?.querySelector<HTMLElement>(`[data-testid="${testId}"]`) : null
    focusUnlessKeyboard(row ?? focusables()[0])
  })
}
provide(PANEL_CONTEXT, { close: () => emit('close'), openSub })

const titleId = useId()
const panelEl = ref<HTMLElement>()
const anchorEl = ref<HTMLElement>()
/** Buttons that open, swap or close a panel themselves, so a press on one is not a press outside. */
const OPENERS = PANEL_OPENERS

/** The strip button is looked for in the panel's own shell, not another on the page. */
const scope = useShellScope()
const findInShell = (selector: string) => (scope.root() ?? document).querySelector<HTMLElement>(selector)
/** A panel ends above the bottom bar and a press on it goes through, so the bar works while a panel is open. */
const BOTTOM_BAR = '[data-bottom-bar]'
const ownBar = () => anchorEl.value?.closest('[data-testid="app-canvas"]')?.querySelector(BOTTOM_BAR)
function barTop(): number | undefined {
  const bar = ownBar()?.getBoundingClientRect()
  return bar && bar.height > 0 ? bar.top : undefined
}
/** Opened from this panel, the Replace color strip lies along the bottom and the panel ends above it. */
const replaceColor = useReplaceColor()
const floor = () => replaceColor?.menuTop.value ?? barTop()
const onOwnBar = (target: EventTarget | null) => target instanceof Node && !!ownBar()?.contains(target)
/** A press on the notice row's buttons acts at once and the panel stays, since the Menu may open on its own while a
 * notice shows. */
const NOTICE_ROW = '[data-notice-row]'
const onNoticeRow = (target: EventTarget | null) => target instanceof Element && target.closest(NOTICE_ROW) !== null
/** The Selection bar's presses count too: they move the Selection a panel exports. */
const onCanvas = (target: EventTarget | null) => target instanceof Element && target.closest('[data-testid="project-surface"], [data-testid="context-bar"]') !== null
const anchored = useAnchoredPosition(anchorEl, panelEl, () => props.align ?? 'start', () => 'below', floor)
/** As tall as the room allows below its button (above the bottom bar, else 16px clear of the window's bottom edge),
 * scrolling inside past that. */
const placed = anchored.style
const dropdownStyle = computed(() => ({
  ...placed.value,
  maxHeight:
    anchored.roomBelow.value === undefined
      ? `calc(100dvh - ${Number.parseFloat(placed.value.top ?? '0') || 0}px - ${16}px)`
      : `${anchored.roomBelow.value}px`,
  ...(inSub.value && props.subWidth ? { width: props.subWidth } : props.width ? { width: props.width } : {}),
}))

let told = false
watch(placed, (style) => {
  if (told || style.opacity === '0') return
  told = true
  void nextTick(() => {
    const box = panelEl.value?.getBoundingClientRect()
    if (box) emit('placed', { x: box.left, y: box.top, width: box.width, height: box.height })
  })
})

/** On one Frame's sheet among several the anchor is its test id, an `@` and the Frame. */
function anchorSelector(anchor: string): string {
  const [id, frame] = anchor.split('@')
  return frame ? `[data-testid="${id}"][data-frame="${frame}"]` : `[data-testid="${id}"]`
}

watch(() => replaceColor?.menuTop.value, () => void anchored.place())

function place() {
  anchorEl.value = findInShell(anchorSelector(props.anchor)) ?? undefined
  anchored.follow()
}
watch(() => props.anchor, () => {
  stack.value = []
  void nextTick(place)
})

// Escape first ends an edit in progress: a cancellable field marks its form `data-handles-escape` and hears
// `panel-escape`.
function onEscape() {
  if (depth.value > (openedInSub ? 1 : 0)) return goBack()
  const editing = document.activeElement?.closest('[data-handles-escape]')
  if (editing) editing.dispatchEvent(new CustomEvent('panel-escape'))
  else emit('close')
}
useOverlayLayer({
  isOpen: () => true,
  root: () => panelEl.value,
  close: onEscape,
  // The strip's own buttons are left alone, since their click swaps or closes the panel.
  isOpener: (target) => target.closest(OPENERS) !== null,
  keepsPress: (event) => onOwnBar(event.target) || onNoticeRow(event.target) || (!!props.keepsCanvas && onCanvas(event.target)),
  onOutsidePress: () => {
    pressClosed.markPressClosed()
    emit('close')
  },
})

const FOCUSABLE = 'button:not(:disabled):not([aria-disabled="true"]), [href], input:not(:disabled):not([type="hidden"]), [tabindex]:not([tabindex="-1"])'

function focusables(): HTMLElement[] {
  return [...(panelEl.value?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
}

/** The panel itself where the control would raise a touch keyboard: the tap that opened the panel lets the touch
 * focus guard pass. */
function focusUnlessKeyboard(control: HTMLElement | null | undefined) {
  ;(control && !wouldRaiseKeyboard(control) ? control : panelEl.value)?.focus({ preventScroll: true })
}

/** In order: the row or section the panel was opened on, the subpanel's first field (not its Back arrow), the
 * panel's first control. */
function focusEntry() {
  const chosen = panelEl.value?.querySelector<HTMLElement>('[data-panel-entry]:not([aria-disabled="true"])')
  if (chosen) {
    revealInBody(chosen)
    return void (chosen.matches(FOCUSABLE) ? chosen : chosen.querySelector<HTMLElement>(FOCUSABLE))?.focus({ preventScroll: true })
  }
  const first = inSub.value ? subBodyEl.value?.querySelector<HTMLElement>(FOCUSABLE) : focusables()[0]
  if (props.skipsFields) return void panelEl.value?.focus({ preventScroll: true })
  focusUnlessKeyboard(first ?? focusables()[0])
}

/** Scrolls the panel's body, and only it, where the entry lies below the fold. */
function revealInBody(entry: HTMLElement) {
  const body = subBodyEl.value
  if (!body) return
  const below = entry.getBoundingClientRect().bottom - body.getBoundingClientRect().bottom
  if (below > 0) body.scrollTop += ownLength(body, entry.getBoundingClientRect().top - body.getBoundingClientRect().top)
}

/** A field and a choice group keep their own keys. Tab and Shift+Tab wrap, so focus never leaves the open panel for
 * the controls under it (ADR 0075). */
function onKeydown(event: KeyboardEvent) {
  // A key the content already used is not a move through the panel.
  if (event.defaultPrevented) return
  const target = event.target as HTMLElement
  const list = focusables()
  if (event.key === 'Tab') {
    if (!list.length) return
    const index = list.indexOf(target)
    const edge = event.shiftKey ? index <= 0 : index === list.length - 1
    if (!edge) return
    event.preventDefault()
    list[event.shiftKey ? list.length - 1 : 0]?.focus({ preventScroll: true })
    return
  }
  // A choice group keeps Home and End (its first and last choice); ↑/↓ leave it.
  const own = target.closest('input, textarea') !== null || (target.closest('[role="radiogroup"]') !== null && (event.key === 'Home' || event.key === 'End'))
  if (own || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const index = list.indexOf(target)
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? list.length - 1 : event.key === 'ArrowDown' ? Math.min(list.length - 1, index + 1) : Math.max(0, index - 1)
  list[next]?.focus({ preventScroll: true })
}

/** Focus left some way other than Tab (a shortcut, a screen reader's move); a press on the bottom bar leaves the
 * panel open. */
function onFocusOut(event: FocusEvent) {
  if (props.menu) return
  const next = event.relatedTarget
  if (next instanceof Element && !panelEl.value?.contains(next) && !next.closest(OPENERS) && !next.closest('[popover]') && !onOwnBar(next) && !next.closest('[data-replace-strip]')) emit('close')
}

/** `place` is for when the button moved with no scroll or resize; the element and box are for what keeps clear of
 * the panel. */
defineExpose({ place, el: panelEl, box: dropdownStyle })

let opener: HTMLElement | null = null
const pressClosed = usePressClosed()
onMounted(() => {
  opener = findInShell(anchorSelector(props.anchor))
  place()
  void nextTick(focusEntry)
})
onBeforeUnmount(() => {
  anchored.stop()
  const target = findInShell(anchorSelector(props.anchor)) ?? opener
  // A dialog the panel opened takes focus itself and gives it back when it closes. Focus moves to the button before the
  // dialog mounts, so the button is what the dialog gives it back to.
  if (pressClosed.wasPressClosed() || findInShell('.app-modal')) return
  if (target?.isConnected) target.focus({ preventScroll: true })
  else void nextTick(() => target?.isConnected && target.focus({ preventScroll: true }))
})
</script>

<template>
  <div
    ref="panelEl"
    class="app-panel app-panel--dropdown"
    :style="dropdownStyle"
    :role="menu && !inSub ? 'region' : 'dialog'"
    :aria-labelledby="titleId"
    tabindex="-1"
    data-testid="panel-dropdown"
    @keydown="onKeydown"
    @focusout="onFocusOut"
  >
    <!-- Plain boxes, not header and footer: in a dialog those would be a second banner and contentinfo. -->
    <!-- The whole row goes back; the chevron stays the one keyboard stop, and its click bubbles here. -->
    <div v-if="inSub" class="app-panel__header" @click="goBack">
      <IconButton icon="chevron-left" variant="plain" :label="t.panels.back" tooltip data-testid="panel-back" />
      <h2 :id="titleId" class="app-panel__heading" data-testid="panel-sub-title">{{ currentTitle }}</h2>
      <span v-if="currentMeta" class="app-panel__meta" data-testid="panel-sub-meta">{{ currentMeta }}</span>
      <KeyChip v-else-if="subKey" class="kbd-chip app-panel__key" data-testid="panel-sub-key">{{ subKey }}</KeyChip>
    </div>
    <h2 v-else :id="titleId" class="app-panel__title">{{ title }}</h2>
    <div class="app-panel__scroll">
      <div ref="subBodyEl" class="app-panel__body" :data-cut="bodyCut" data-testid="panel-body">
        <slot v-if="inSub" name="sub" :depth="depth" />
        <slot v-else />
      </div>
      <div v-if="thumbStyle" class="app-panel__thumb" :style="thumbStyle" aria-hidden="true" data-testid="panel-scroll-thumb" />
    </div>
    <div v-if="inSub && $slots.footer" class="app-panel__footer" data-testid="panel-footer">
      <slot name="footer" :depth="depth" />
    </div>
  </div>
</template>

<style scoped>
.app-panel {
  --panel-item-height: var(--panel-row);
  position: fixed;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--ink);
  background: var(--overlay-fill);
  border: 1px solid var(--overlay-line);
  box-shadow: var(--elevation-3);
}

.app-panel:focus {
  outline: none;
}

:root[data-theme='contrast'] .app-panel {
  border: 2px solid var(--line-strong);
  box-shadow: none;
}

.app-panel__title {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.app-panel__header {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-8);
  padding-bottom: var(--space-8);
  cursor: pointer;
}

.app-panel__heading {
  margin: 0;
  font: var(--type-title);
  color: var(--ink);
}

.app-panel__meta {
  margin-left: auto;
  padding-right: var(--space-6);
  font: var(--type-meta);
  color: var(--muted);
}

.app-panel__key {
  margin-left: auto;
  margin-right: var(--space-6);
}

.app-panel__footer:empty {
  display: none;
}

.app-panel__footer {
  flex: none;
  padding: var(--space-10) 0;
  border-top: 1px solid var(--panel-rule);
}

.app-panel__scroll {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

.app-panel__body {
  --fade-start: 0px;
  --fade-end: 0px;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: none;
  scrollbar-width: none;
}

.app-panel__body::-webkit-scrollbar {
  display: none;
}

.app-panel__body:not([data-cut='none']) {
  mask-image: linear-gradient(to bottom, transparent, var(--ink) var(--fade-start), var(--ink) calc(100% - var(--fade-end)), transparent);
}

.app-panel__body:is([data-cut='start'], [data-cut='both']) {
  --fade-start: var(--panel-edge-fade);
}

.app-panel__body:is([data-cut='end'], [data-cut='both']) {
  --fade-end: var(--panel-edge-fade);
}

/* Only a look: the body scrolls under a finger, the wheel or the keys. */
.app-panel__thumb {
  --thumb-height: max(var(--panel-thumb-min), var(--thumb-size) * 100%);
  position: absolute;
  top: calc((100% - var(--thumb-height)) * var(--thumb-at));
  right: calc(-0.5 * (var(--space-8) + var(--panel-thumb-width)));
  width: var(--panel-thumb-width);
  height: var(--thumb-height);
  background: var(--line-strong);
  border-radius: var(--radius-full);
  pointer-events: none;
}

.app-panel--dropdown {
  z-index: var(--z-popover);
  width: var(--panel-width);
  /* On a phone `panel-width` is wider than the shell, so this cap sets the width: the shell (the page, or a demo
     editor's box) less the 8px gutter the position keeps. */
  max-width: calc(100cqw - 2 * var(--frame-panel-gap));
  padding: var(--space-8);
  border-radius: var(--radius-lg);
  animation: panel-in var(--duration-base) var(--ease-out);
}

@media (pointer: coarse) {
  .app-panel {
    --panel-item-height: var(--panel-row-touch);
  }
}

@keyframes panel-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
}

@keyframes panel-fade {
  from {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .app-panel--dropdown {
    animation: panel-fade var(--duration-base) var(--ease-out);
  }
}
</style>
