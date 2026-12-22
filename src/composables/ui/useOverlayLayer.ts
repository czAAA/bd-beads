import { onBeforeUnmount, watch } from 'vue'
import { swallowNextClick } from './swallowNextClick'
import { inScope, PAGE_SCOPE, useShellScope, type ShellScope } from './shellScope'

// Every open overlay is a layer on one stack; Escape and a press outside close the top-most (ADR 0061). A boxed shell's
// layer hears only what happens in its box, the page's layers everything.
export interface OverlayLayerOptions {
  isOpen: () => boolean
  /** A press inside it is not outside. */
  root: () => Element | null | undefined
  /** Escape, and by default a press outside. */
  close: () => void
  /** By default a press outside closes and is swallowed, but on another control it goes on. `'swallow'` does not
   * close (a modal that demands an answer); `'through'` closes and the press goes on wherever it lands, to the layer
   * beneath if there is one. */
  outside?: 'close' | 'swallow' | 'through'
  /** What a press outside does instead of `close`. */
  onOutsidePress?: () => void
  /** The overlay's own opener toggles the overlay itself. */
  isOpener?: (target: Element) => boolean
  /** Whether a press outside still works the overlay's own thing, so it goes through and the overlay stays (the
   * Frame panel's handles on the canvas). */
  keepsPress?: (event: PointerEvent) => boolean
}

type Layer = OverlayLayerOptions & { scope: ShellScope }

const layers: Layer[] = []

function topFor(target: EventTarget | null): Layer | undefined {
  for (let index = layers.length - 1; index >= 0; index--) if (inScope(layers[index].scope, target)) return layers[index]
  return undefined
}

const DIALOG = '[role="dialog"], [role="alertdialog"]'

// What a press is aimed at when it means to act (ADR 0101): a control, by its tag or its role. A bare tabindex is none:
// the Canvas takes focus, and a press on it must never draw.
const CONTROL_SELECTOR =
  'button, a[href], input, select, textarea, label, summary, [role="button"], [role="link"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="option"], [role="slider"]'

function onKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Escape') return
  const top = topFor(event.target)
  if (!top) return
  event.preventDefault()
  event.stopImmediatePropagation()
  top.close()
}

function isExempt(top: Layer, target: Element): boolean {
  if (top.isOpener?.(target)) return true
  // A dialog raised from the layer is its own business, unless it is one of the layers beneath (then it is outside).
  const dialog = target.closest(DIALOG)
  return dialog !== null && !layers.some((layer) => layer.root()?.contains(dialog))
}

function onPointerDown(event: PointerEvent) {
  const target = event.target
  const top = topFor(target)
  // A pinch's second finger is not a press.
  if (!top || (event.pointerType === 'touch' && !event.isPrimary) || !(target instanceof Element)) return
  const root = top.root()
  if (!root || root.contains(target) || isExempt(top, target) || top.keepsPress?.(event) || top.scope.pagesOwn?.(target)) return
  // One press moves from an open Menu to the next panel; a press on the Canvas, or on anything that is no control, only
  // closes the layer.
  if (top.outside === 'through' || (top.outside !== 'swallow' && target.closest(CONTROL_SELECTOR))) {
    ;(top.onOutsidePress ?? top.close)()
    // Closed, it hands the press on to the layer beneath, as if it had never been open. `close` takes it off the stack
    // at once, the watch in useOverlayLayer being `flush: 'sync'`.
    if (!layers.includes(top)) onPointerDown(event)
    return
  }
  event.stopPropagation()
  event.preventDefault()
  swallowNextClick()
  if (top.outside === 'swallow') return
  ;(top.onOutsidePress ?? top.close)()
}

function push(layer: Layer) {
  if (layers.length === 0) {
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('pointerdown', onPointerDown, true)
  }
  layers.push(layer)
}

function remove(layer: Layer) {
  const index = layers.lastIndexOf(layer)
  if (index < 0) return
  layers.splice(index, 1)
  if (layers.length === 0) {
    window.removeEventListener('keydown', onKeyDown, true)
    window.removeEventListener('pointerdown', onPointerDown, true)
  }
}

/** The page's own Escape and hotkeys wait until none is open. */
export function hasOpenLayer(scope: ShellScope = PAGE_SCOPE): boolean {
  return layers.some((layer) => layer.scope === scope)
}

export function useOverlayLayer(options: OverlayLayerOptions) {
  // A fresh object per component, so two layers sharing a handler still come off the stack one at a time.
  const layer = { ...options, scope: useShellScope() }
  watch(options.isOpen, (open) => (open ? push(layer) : remove(layer)), { immediate: true, flush: 'sync' })
  onBeforeUnmount(() => remove(layer))
}
