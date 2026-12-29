<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { PAGE_SCOPE, useShellScope } from '../../composables/ui/shellScope'
import { wouldRaiseKeyboard } from '../../composables/ui/touchKeyboard'

// The parent mounts it with `v-if` and decides what cancelling means.
defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{
    title: string
    /** `picture` is as wide and tall as what it shows, which scrolls in it, under a header that stays. */
    size?: 'confirm' | 'panel' | 'narrow' | 'picture'
    role?: 'dialog' | 'alertdialog'
    describedby?: string
    scrimTestid?: string
    // `dialog` for a panel that is read, not answered, so its first button's tooltip doesn't pop up.
    initialFocus?: 'control' | 'dialog'
    /** `swallow` only eats a press on the scrim: a question that demands an answer (ADR 0061). */
    backdrop?: 'close' | 'swallow'
  }>(),
  { size: 'confirm', role: 'dialog', describedby: undefined, scrimTestid: 'modal-scrim', initialFocus: 'control', backdrop: 'close' },
)

const emit = defineEmits<{ cancel: [] }>()

const titleId = useId()
const dialogEl = ref<HTMLElement>()
const scrimEl = ref<HTMLElement>()
// The page's modal joins the browser's top layer, last in, so above every popup open there, which no z-index reaches; a
// boxed shell's stays in its box, and a browser without popovers keeps the z-index.
const topLayer = useShellScope() === PAGE_SCOPE && typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype
let opener: HTMLElement | null = null

useOverlayLayer({
  isOpen: () => true,
  root: () => dialogEl.value,
  close: () => emit('cancel'),
  outside: props.backdrop,
})

const FOCUSABLE =
  'button:not(:disabled), [href], input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'

function focusables(): HTMLElement[] {
  return [...(dialogEl.value?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])]
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Tab') return
  const list = focusables()
  const first = list[0]
  const last = list.at(-1)
  if (!first || !last) {
    event.preventDefault()
    return
  }
  const active = document.activeElement
  if (event.shiftKey && (active === first || active === dialogEl.value)) {
    event.preventDefault()
    last.focus({ preventScroll: true })
  } else if (!event.shiftKey && active === last) {
    event.preventDefault()
    first.focus({ preventScroll: true })
  }
}

/** On a touch device a start on a text entry starts on the dialog, so the keyboard waits for a tap. */
function startControl(): HTMLElement | undefined {
  const start =
    props.initialFocus === 'dialog'
      ? dialogEl.value
      : (dialogEl.value?.querySelector<HTMLElement>('[data-autofocus]') ?? focusables()[0] ?? dialogEl.value)
  return wouldRaiseKeyboard(start) ? dialogEl.value : start
}

/** Focus that leaves some other way (a click on the page behind, the panel that opened it giving focus back to its
 * button) is brought back to where it started. */
function onFocusIn(event: FocusEvent) {
  const target = event.target as Node | null
  if (dialogEl.value && target && !dialogEl.value.contains(target)) startControl()?.focus({ preventScroll: true })
}

onMounted(() => {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  // Before the focus: a popover not yet shown takes none.
  if (topLayer) scrimEl.value?.showPopover()
  startControl()?.focus({ preventScroll: true })
  document.addEventListener('focusin', onFocusIn)
})

onBeforeUnmount(() => {
  document.removeEventListener('focusin', onFocusIn)
  const target = opener
  if (target?.isConnected) {
    target.focus({ preventScroll: true })
  } else {
    void nextTick(() => target?.isConnected && target.focus({ preventScroll: true }))
  }
})
</script>

<template>
  <div ref="scrimEl" class="app-modal-scrim" :popover="topLayer ? 'manual' : undefined" :data-testid="scrimTestid">
    <div
      ref="dialogEl"
      class="app-modal"
      :class="`app-modal--${size}`"
      :role="role"
      aria-modal="true"
      :aria-labelledby="titleId"
      :aria-describedby="describedby"
      tabindex="-1"
      v-bind="$attrs"
      @keydown="onKeydown"
    >
      <div class="app-modal__header">
        <h2 :id="titleId" class="app-modal__title">{{ title }}</h2>
        <slot name="header" />
      </div>
      <div class="app-modal__body">
        <slot />
      </div>
      <div v-if="$slots.actions" class="app-modal__actions">
        <slot name="actions" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.app-modal-scrim {
  position: fixed;
  inset: 0;
  z-index: calc(var(--z-modal) - 1);
  display: grid;
  /* Tracks that can shrink, so the dialog's max-width and max-height are the screen and not its own size: an auto
     row grows with a tall dialog and pushes its buttons below a landscape iPad's screen. */
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  place-items: center;
  /* The browser's own popover box, undone. */
  width: auto;
  height: auto;
  margin: 0;
  border: 0;
  overflow: visible;
  color: inherit;
  padding: var(--space-24);
  background: var(--scrim);
  animation: app-modal-fade var(--duration-base) var(--ease-out);
}

.app-modal {
  position: relative;
  z-index: var(--z-modal);
  display: flex;
  flex-direction: column;
  gap: var(--space-8);
  box-sizing: border-box;
  width: var(--modal-width);
  max-width: 100%;
  max-height: 100%;
  overflow-y: auto;
  overscroll-behavior: none;
  padding: var(--space-24);
  font: var(--type-body);
  color: var(--body);
  background: var(--overlay-fill);
  border-radius: var(--radius-lg);
  box-shadow: var(--elevation-3);
  animation: app-modal-arrive var(--duration-base) var(--ease-out);
}

/* On the narrowest phones the screen's margin gives some of its width back to the dialog. */
@media (max-width: 22.5rem) {
  .app-modal-scrim {
    padding: var(--space-16);
  }
}

.app-modal:focus {
  outline: none;
}

.app-modal--panel {
  width: var(--modal-width-panel);
}

.app-modal--narrow {
  width: var(--modal-width-narrow);
}

.app-modal--picture {
  width: fit-content;
  padding: var(--space-12);
  overflow: hidden;
}

.app-modal--picture .app-modal__header {
  flex: none;
  align-items: center;
}

.app-modal--picture .app-modal__body {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

:root[data-theme='dark'] .app-modal {
  border: 1px solid var(--line-strong);
}

:root[data-theme='contrast'] .app-modal {
  border: var(--border-emphasis) solid var(--line-strong);
  box-shadow: none;
}

.app-modal__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-16);
}

/* A name with no spaces breaks where it has to, so it never runs out of the dialog. The body's `break-word` leaves
   its controls' own widths, so a segment never breaks a word. */
.app-modal__title {
  margin: 0;
  font: var(--type-title);
  color: var(--ink);
  overflow-wrap: anywhere;
  text-wrap: balance;
}

.app-modal__body {
  overflow-wrap: break-word;
}

.app-modal__body :deep(p) {
  margin: 0;
}

.app-modal__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-8);
  margin-top: var(--space-16);
}

@keyframes app-modal-fade {
  from {
    opacity: 0;
  }
}

@keyframes app-modal-arrive {
  from {
    opacity: 0;
    transform: scale(0.98);
  }
}

@media (prefers-reduced-motion: reduce) {
  .app-modal {
    animation-name: app-modal-fade;
  }
}
</style>
