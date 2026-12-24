import { autoUpdate, computePosition, flip, offset, shift, type Placement } from '@floating-ui/vue'
import { onBeforeUnmount, ref, type Ref } from 'vue'
import { cssZoomOf } from './cssZoom'
import { PAGE_SCOPE, scopeRoom, useShellScope } from './shellScope'

/** `right: auto` so a popup's own CSS `right` (an end-aligned Menu) doesn't stretch it. */
const fixedAt = (top: number, left: number) => ({ position: 'fixed', top: `${top}px`, left: `${left}px`, right: 'auto' })

/** Clear, not `visibility: hidden`, which can't take focus; so no frame shows it at the window's corner. */
const unplaced = { ...fixedAt(0, 0), opacity: '0' }

/** A test DOM may have no popovers. */
const topLayer = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype

/** In the top layer no ancestor's `transform` (the margin sheet's scale) shrinks or moves the popup; a browser
 * without popovers keeps it where it is. */
function raise(popup: HTMLElement): void {
  if (!topLayer || !popup.hasAttribute('popover') || popup.matches(':popover-open')) return
  try {
    popup.showPopover()
  } catch {
    // Already open, or left the page.
  }
}

// `fixed` from its first render, so the popup never pushes the button aside in its row and a scrolling column doesn't
// clip it.
export function useAnchoredPosition(
  anchor: Ref<HTMLElement | undefined>,
  popup: Ref<HTMLElement | undefined>,
  align: () => 'start' | 'end',
  side: () => 'below' | 'above' = () => 'below',
  /** How far down the screen the popup may reach, when it gives a place (the bottom bar's top). */
  floor: () => number | undefined = () => undefined,
  /** The popup moves up, over its button if it must, to end above the floor. */
  rises: () => boolean = () => false,
) {
  const style = ref<Record<string, string>>(unplaced)
  /** Below the popup's top, inside a boxed shell's box or above the floor; none on the page with no floor. */
  const roomBelow = ref<number>()
  const scope = useShellScope()
  const GAP = 4
  const EDGE = 8
  let stopUpdating: (() => void) | undefined
  /** Bumped by every call, so a slow `computePosition` never overwrites a newer one. */
  let latest = 0

  async function place() {
    const button = anchor.value
    const list = popup.value
    if (!button || !list) return
    raise(list)
    const room = scopeRoom(scope)
    // Floating UI measures on screen; the popup is placed in its own px, which CSS zoom draws larger.
    const zoom = cssZoomOf(list)
    const minWidth = `${button.getBoundingClientRect().width / zoom}px`
    if (list.style.minWidth !== minWidth) list.style.minWidth = minWidth
    const placement: Placement = `${side() === 'above' ? 'top' : 'bottom'}-${align() === 'end' ? 'end' : 'start'}`
    const lowest = floor()
    const bottom = lowest === undefined ? room.bottom : Math.min(room.bottom, lowest)
    const mine = ++latest
    const { x, y } = await computePosition(button, list, {
      strategy: 'fixed',
      placement,
      middleware: [
        offset(GAP),
        flip({ boundary: [], rootBoundary: { x: room.left, y: room.top, width: room.right - room.left, height: room.bottom - room.top }, padding: 0 }),
        shift({ boundary: [], rootBoundary: { x: room.left, y: room.top, width: room.right - room.left, height: (rises() ? bottom : room.bottom) - room.top }, padding: EDGE, crossAxis: rises() }),
      ],
    })
    if (mine !== latest) return
    // `y` is from the popup's containing block, which a boxed shell's box is (`contain`), the room's bottom from the
    // screen's top: the block's own top joins them.
    const blockTop = list.getBoundingClientRect().top - (Number.parseFloat(list.style.top) || 0) * zoom
    roomBelow.value = scope === PAGE_SCOPE && lowest === undefined ? undefined : (bottom - (y + blockTop)) / zoom - EDGE
    style.value = { ...fixedAt(y / zoom, x / zoom), minWidth }
  }

  function follow() {
    stop()
    const button = anchor.value
    const list = popup.value
    if (!button || !list) return
    style.value = unplaced
    // Also follows a button a canvas pan or zoom moves without a `scroll`.
    stopUpdating = autoUpdate(button, list, () => void place())
  }

  function stop() {
    stopUpdating?.()
    stopUpdating = undefined
  }

  onBeforeUnmount(stop)
  return { style, roomBelow, follow, stop, place: () => void place() }
}
