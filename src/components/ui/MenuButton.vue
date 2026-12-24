<script setup lang="ts">
import { computed, nextTick, provide, ref, useId, useSlots, watch } from 'vue'
import { useAnchoredPosition } from '../../composables/ui/useAnchoredPosition'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import AppButton from './AppButton.vue'
import IconButton from './IconButton.vue'
import type { IconName } from './icons'
import { MENU_CLOSE } from './menuContext'
import { menuTooltipBody } from './menuTooltipBody'

type ButtonVariant = InstanceType<typeof AppButton>['$props']['variant']
type IconVariant = InstanceType<typeof IconButton>['$props']['variant']

// A popover, or the `sheet` slot where one is given: ui/ imports no feature folder (ADR 0020).
defineOptions({ inheritAttrs: false })
const emit = defineEmits<{ open: []; close: [] }>()
const props = withDefaults(
  defineProps<{
    /** The accessible name when `iconOnly`. */
    label: string
    icon?: IconName
    iconOnly?: boolean
    items?: readonly string[]
    tooltip?: string
    variant?: ButtonVariant | IconVariant
    size?: 'md' | 'lg'
    align?: 'start' | 'end'
    popover?: boolean
    /** In place of the standard one: the popover then scrolls inside, at most the screen's height less 150px. */
    popoverWidth?: string
    /** In px from the screen's top: a popover with a width of its own ends above it, moving up where it has to. */
    floor?: number
    /** The focus may leave the popover for what it opened, and it stays. */
    stays?: boolean
    disabled?: boolean
    disabledBody?: string
  }>(),
  {
    icon: undefined,
    iconOnly: false,
    items: undefined,
    tooltip: undefined,
    variant: undefined,
    size: 'md',
    align: 'start',
    popover: false,
    popoverWidth: undefined,
    floor: undefined,
    stays: false,
    disabled: undefined,
    disabledBody: undefined,
  },
)

const slots = useSlots()
/** At every width when the caller gave a sheet: it brings its own Escape layer and outside press. */
const showsSheet = computed(() => !!slots.sheet)

const open = ref(false)
const rootEl = ref<HTMLElement>()
const listEl = ref<HTMLElement>()
const buttonEl = ref<HTMLElement>()
const listId = useId()
// A popover with a width of its own is held inside the window's bottom edge, scrolling inside past it.
const anchored = useAnchoredPosition(buttonEl, listEl, () => props.align, () => 'below', () => (props.popoverWidth ? (props.floor ?? window.innerHeight) : undefined), () => props.floor !== undefined)
watch(() => props.floor, () => void anchored.place())

/** Where `hold` keeps the popup, whatever its button does since. */
const pinned = ref<Record<string, string>>()

const listStyle = computed(() => {
  const place = (props.floor === undefined && pinned.value) || anchored.style.value
  if (!props.popoverWidth) return place
  const screen = 'calc(100dvh - 150px)'
  const room = anchored.roomBelow.value
  return { ...place, width: props.popoverWidth, maxHeight: room === undefined ? screen : `min(${screen}, ${room}px)`, overflowY: 'auto' }
})

const iconVariant = computed(() => props.variant as IconVariant)
const buttonVariant = computed(() => (props.variant ?? 'secondary') as ButtonVariant)
const popup = computed(() => (props.popover || showsSheet.value ? 'dialog' : 'menu'))
const tooltipBody = computed(() => props.tooltip ?? (props.items ? menuTooltipBody(props.items) : undefined))
const tooltipProps = computed(() => (tooltipBody.value === undefined ? true : { body: tooltipBody.value }))

function trigger(): HTMLElement | null {
  return rootEl.value?.querySelector<HTMLElement>('[aria-haspopup]') ?? null
}

function focusTargets(): HTMLElement[] {
  const selector = props.popover ? 'button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])' : '[role="menuitem"]:not(:disabled)'
  return [...(listEl.value?.querySelectorAll<HTMLElement>(selector) ?? [])]
}

async function show(focus?: 'first' | 'last') {
  if (props.disabled) return
  open.value = true
  await nextTick()
  buttonEl.value = trigger() ?? undefined
  anchored.follow()
  if (focus) (focus === 'first' ? focusTargets()[0] : focusTargets().at(-1))?.focus()
  emit('open')
}

function close(returnFocus = true) {
  if (!open.value) return
  open.value = false
  pinned.value = undefined
  anchored.stop()
  if (returnFocus) trigger()?.focus()
  emit('close')
}

/** Keeps the open popup where it is on screen, or at a place held before, while its button moves; returns the place. */
function hold(at?: Record<string, string>) {
  pinned.value = at ?? pinned.value ?? { ...anchored.style.value }
  anchored.stop()
  return pinned.value
}

/** Swapping the popover for a sheet or back while open: close rather than keep a stale one. */
watch(showsSheet, () => close(false))

provide(MENU_CLOSE, () => close())
defineExpose({ close, show, hold })
// A sheet is its own layer; its content may sit outside this button's element.
useOverlayLayer({ isOpen: () => open.value && !showsSheet.value, root: () => rootEl.value, close: onEscape, onOutsidePress: () => close(false) })

/** Escape first ends an edit in progress: a field marked `data-handles-escape` hears `panel-escape`. */
function onEscape() {
  const editing = props.popover ? document.activeElement?.closest('[data-handles-escape]') : null
  if (editing && listEl.value?.contains(editing)) editing.dispatchEvent(new CustomEvent('panel-escape'))
  else close()
}

function onButtonClick(event: MouseEvent) {
  if (props.disabled) return
  if (open.value) close(false)
  // A click from the keyboard (Enter or Space) arrives with no pointer detail: focus goes into the popup then.
  else void show(event.detail === 0 && !showsSheet.value ? 'first' : undefined)
}

function onButtonKeydown(event: KeyboardEvent) {
  if (showsSheet.value || props.disabled) return
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    void show('first')
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    void show('last')
  }
}

function onFocusOut(event: FocusEvent) {
  if (props.popover && !props.stays && open.value && event.relatedTarget instanceof Node && !rootEl.value?.contains(event.relatedTarget)) close(false)
}

function onListKeydown(event: KeyboardEvent) {
  if (props.popover) return
  if (event.key === 'Tab') {
    close(false)
    return
  }
  const list = focusTargets()
  const current = list.indexOf(document.activeElement as HTMLElement)
  const last = list.length - 1
  const next =
    event.key === 'ArrowDown'
      ? current >= last ? 0 : current + 1
      : event.key === 'ArrowUp'
        ? current <= 0 ? last : current - 1
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? last
            : undefined
  if (next === undefined) return
  event.preventDefault()
  // The app's own hotkeys (Home, End, the arrows) don't also run while moving inside the menu.
  event.stopPropagation()
  list[next]?.focus()
}

</script>

<template>
  <div ref="rootEl" class="menu-button">
    <IconButton
      v-if="iconOnly"
      v-bind="$attrs"
      :icon="icon"
      :label="label"
      :variant="iconVariant"
      :size="size"
      :disabled="disabled"
      :disabled-body="disabledBody"
      :tooltip="tooltipProps"
      :aria-haspopup="popup"
      :aria-expanded="open"
      :aria-controls="open && !showsSheet ? listId : undefined"
      @click="onButtonClick"
      @keydown="onButtonKeydown"
    >
      <slot v-if="$slots.icon" name="icon" />
    </IconButton>
    <AppButton
      v-else
      v-bind="$attrs"
      :variant="buttonVariant"
      :size="size"
      :icon="icon"
      trailing-icon="chevron-down"
      :label="label"
      :disabled="disabled"
      :disabled-body="disabledBody"
      :tooltip="tooltipBody === undefined ? undefined : { body: tooltipBody }"
      :aria-haspopup="popup"
      :aria-expanded="open"
      :aria-controls="open && !showsSheet ? listId : undefined"
      @click="onButtonClick"
      @keydown="onButtonKeydown"
    >
      <slot name="label">{{ label }}</slot>
    </AppButton>
    <template v-if="open">
      <slot v-if="showsSheet" name="sheet" :close="() => close()" />
      <div
        v-else
        :id="listId"
        ref="listEl"
        class="menu-button__list anchored-popup"
        :class="[`menu-button__list--${align}`, { 'menu-button__list--popover': popover }]"
        popover="manual"
        :style="listStyle"
        :role="popup"
        :aria-label="label"
        @keydown="onListKeydown"
        @focusout="onFocusOut"
      >
        <slot />
        <div v-if="$slots.footer" class="menu-button__footer">
          <slot name="footer" />
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.menu-button {
  position: relative;
  display: inline-flex;
}

.menu-button__list {
  position: absolute;
  top: calc(100% + var(--space-4));
  z-index: var(--z-popover);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-width: var(--menu-width);
  padding: var(--space-4);
  background: var(--overlay-fill);
  border: 1px solid var(--overlay-line);
  border-radius: var(--radius-md);
  box-shadow: var(--elevation-3);
}

.menu-button__list--popover {
  width: var(--popover-width);
  padding: var(--space-14);
  border-radius: var(--radius-md);
}

.menu-button__list--start {
  left: 0;
}

.menu-button__list--end {
  right: 0;
}

:root[data-theme='contrast'] .menu-button__list {
  border-width: var(--border-emphasis);
  box-shadow: none;
}

/* Parallel to the list's corner: `radius-md` less the 4px padding and the line (2px in high contrast). A disabled
   item sits in its Tooltip's span. A popover's 14px keeps its items clear. */
.menu-button__list:not(.menu-button__list--popover) > :deep(.app-menu-item:first-child),
.menu-button__list:not(.menu-button__list--popover) > :deep(:first-child > .app-menu-item) {
  border-top-left-radius: calc(var(--radius-md) - var(--space-4) - 1px);
  border-top-right-radius: calc(var(--radius-md) - var(--space-4) - 1px);
}

.menu-button__list:not(.menu-button__list--popover) > :deep(.app-menu-item:last-child),
.menu-button__list:not(.menu-button__list--popover) > :deep(:last-child > .app-menu-item) {
  border-bottom-right-radius: calc(var(--radius-md) - var(--space-4) - 1px);
  border-bottom-left-radius: calc(var(--radius-md) - var(--space-4) - 1px);
}

:root[data-theme='contrast'] .menu-button__list:not(.menu-button__list--popover) > :deep(.app-menu-item:first-child),
:root[data-theme='contrast'] .menu-button__list:not(.menu-button__list--popover) > :deep(:first-child > .app-menu-item) {
  border-top-left-radius: calc(var(--radius-md) - var(--space-4) - var(--border-emphasis));
  border-top-right-radius: calc(var(--radius-md) - var(--space-4) - var(--border-emphasis));
}

:root[data-theme='contrast'] .menu-button__list:not(.menu-button__list--popover) > :deep(.app-menu-item:last-child),
:root[data-theme='contrast'] .menu-button__list:not(.menu-button__list--popover) > :deep(:last-child > .app-menu-item) {
  border-bottom-right-radius: calc(var(--radius-md) - var(--space-4) - var(--border-emphasis));
  border-bottom-left-radius: calc(var(--radius-md) - var(--space-4) - var(--border-emphasis));
}

.menu-button__footer {
  margin-top: var(--space-4);
  padding-top: var(--space-4);
  border-top: 1px solid var(--line-soft);
}
</style>
