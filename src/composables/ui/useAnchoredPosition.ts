import { autoUpdate, computePosition, flip, offset, shift, type Placement } from '@floating-ui/vue'
import { onBeforeUnmount, ref, type Ref } from 'vue'
import { cssZoomOf } from './cssZoom'
import { scopeRoom, useShellScope } from './shellScope'

/** `right: auto` so a popup's own CSS `right` (an end-aligned Menu) doesn't stretch it. */
const fixedAt = (top: number, left: number) => ({ position: 'fixed', top: `${top}px`, left: `${left}px`, right: 'auto' })

/** Clear, not `visibility: hidden`, which can't take focus; so no frame shows it at the window's corner. */
const unplaced = { ...fixedAt(0, 0), opacity: '0' }

/** A test DOM may have no popovers. */
const topLayer = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype

/** The Canvas strip: a popup that `fits` never covers it, unless it hangs from it. */
const TOP_BAR = '[data-top-bar]'

/** In the popup's own px: with this much room on its side, a popup that `fits` stays there and scrolls inside. */
const USABLE_ROOM = 320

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

/** For a tall popup, scrolling inside: it ends at its button, below it or above, no taller than the room there. Its style
 * then has a `maxHeight`. */
interface Fits {
  /** How far down the screen the popup may reach, when it gives a place (the bottom bar's top). */
  floor?: () => number | undefined
  /** While true, one below its button moves up, over the button if it must, to end above the floor. */
  rises?: () => boolean
}

// `fixed` from its first render, so the popup never pushes the button aside in its row and a scrolling column doesn't
// clip it.
export function useAnchoredPosition(
  anchor: Ref<HTMLElement | undefined>,
  popup: Ref<HTMLElement | undefined>,
  align: () => 'start' | 'end',
  side: () => 'below' | 'above' = () => 'below',
  fits?: Fits,
) {
  const style = ref<Record<string, string>>(unplaced)
  const scope = useShellScope()
  const GAP = 4
  const EDGE = 8
  let stopUpdating: (() => void) | undefined
  /** Bumped by every call, so a slow `computePosition` never overwrites a newer one. */
  let latest = 0
  /** As it opened, so unfolding a section never swaps its side. */
  let openedHeight: number | undefined
  let above = false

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
    const lowest = fits?.floor?.()
    const rises = !!fits?.rises?.()
    const bottom = lowest === undefined ? room.bottom : Math.min(room.bottom, lowest)
    const top = fits && !button.closest(TOP_BAR) ? Math.max(room.top, (scope.root() ?? document).querySelector(TOP_BAR)?.getBoundingClientRect().bottom ?? 0) : room.top
    above = side() === 'above'
    let maxHeight: string | undefined
    if (fits) {
      openedHeight ??= list.offsetHeight
      const at = button.getBoundingClientRect()
      const roomAbove = (at.top - top - GAP - EDGE) / zoom
      // One that rises keeps the side it had before its floor came up.
      const roomUnder = ((rises ? room.bottom : bottom) - at.bottom - GAP - EDGE) / zoom
      const whole = (bottom - top - 2 * EDGE) / zoom
      above = roomUnder < Math.min(openedHeight, USABLE_ROOM) && roomAbove > roomUnder
      maxHeight = `${Math.max(0, Math.min(whole, above ? roomAbove : rises ? whole : roomUnder))}px`
      // Before it is measured, so it is placed at the height it will have.
      list.style.maxHeight = maxHeight
    }
    const placement: Placement = `${above ? 'top' : 'bottom'}-${align() === 'end' ? 'end' : 'start'}`
    const mine = ++latest
    const { x, y } = await computePosition(button, list, {
      strategy: 'fixed',
      placement,
      middleware: [
        offset(GAP),
        !fits && flip({ boundary: [], rootBoundary: { x: room.left, y: room.top, width: room.right - room.left, height: room.bottom - room.top }, padding: 0 }),
        shift({ boundary: [], rootBoundary: { x: room.left, y: top, width: room.right - room.left, height: (fits ? bottom : room.bottom) - top }, padding: EDGE, crossAxis: !!fits }),
      ],
    })
    if (mine !== latest) return
    style.value = { ...fixedAt(y / zoom, x / zoom), minWidth, ...(maxHeight === undefined ? {} : { maxHeight }) }
  }

  function follow() {
    stop()
    const button = anchor.value
    const list = popup.value
    if (!button || !list) return
    style.value = unplaced
    openedHeight = undefined
    if (fits) list.style.maxHeight = ''
    // Also follows a button a canvas pan or zoom moves without a `scroll`.
    stopUpdating = autoUpdate(button, list, () => void place())
  }

  function stop() {
    stopUpdating?.()
    stopUpdating = undefined
  }

  /** Its place now, for a popup that stays there while its button moves away. Above the button, it grows no taller: its
   * top stays, so it would grow over the button. */
  function held(): Record<string, string> {
    const list = popup.value
    return { ...style.value, ...(fits && above && list ? { maxHeight: `${list.offsetHeight}px` } : {}) }
  }

  onBeforeUnmount(stop)
  return { style, follow, stop, held, place: () => void place() }
}
