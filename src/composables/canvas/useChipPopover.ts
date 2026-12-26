import { nextTick, ref, type Ref } from 'vue'
import { useAnchoredPosition } from '../ui/useAnchoredPosition'
import { useOverlayLayer } from '../ui/useOverlayLayer'

/** A margin chip's popover: it takes the focus as it opens and hands it back to the chip; a press outside closes it
 * with the focus left where the press put it. */
export function useChipPopover(rootEl: Ref<HTMLElement | undefined>, popupEl: Ref<HTMLElement | undefined>, side: () => 'below' | 'above') {
  const open = ref(false)
  const anchored = useAnchoredPosition(rootEl, popupEl, () => 'start', side)

  async function show(): Promise<void> {
    open.value = true
    await nextTick()
    anchored.follow()
    popupEl.value?.querySelector<HTMLElement>('button:not([aria-disabled="true"])')?.focus({ preventScroll: true })
  }

  function close(returnFocus = true): void {
    if (!open.value) return
    open.value = false
    anchored.stop()
    if (returnFocus) rootEl.value?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
  }

  const toggle = () => (open.value ? close() : void show())

  useOverlayLayer({
    isOpen: () => open.value,
    root: () => popupEl.value,
    close: () => close(),
    onOutsidePress: () => close(false),
    isOpener: (target) => rootEl.value?.contains(target) ?? false,
  })

  return { open, style: anchored.style, show, close, toggle }
}
