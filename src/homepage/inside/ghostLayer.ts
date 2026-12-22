import { cssZoomOf } from '../../composables/ui/cssZoom'

// Menus and pickers open in the browser's top layer, over anything a z-index can lift, so while one is open the ghost's
// layer joins them there, last, and leaves again once none is.

/** A test DOM may not have popovers. */
const topLayer = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype

/** `layer` is a `popover="manual"` element. Returns the stop. */
export function keepAboveMenus(layer: HTMLElement, box: HTMLElement): () => void {
  if (!topLayer) return () => {}
  let following = 0

  const raised = () => layer.matches(':popover-open')
  const anyOpen = () => [...box.querySelectorAll(':popover-open')].some((each) => each !== layer)

  function place(): void {
    const room = box.getBoundingClientRect()
    // Fixed in its own px, which the Homepage's zoom draws larger.
    const zoom = cssZoomOf(layer)
    Object.assign(layer.style, { left: `${room.left / zoom}px`, top: `${room.top / zoom}px`, width: `${room.width / zoom}px`, height: `${room.height / zoom}px` })
  }

  function lower(): void {
    cancelAnimationFrame(following)
    following = 0
    if (raised()) layer.hidePopover()
    for (const side of ['left', 'top', 'width', 'height']) layer.style.removeProperty(side)
  }

  /** Each frame while raised: a popover taken out of the page closes without a `toggle`. */
  function follow(): void {
    if (!anyOpen()) return lower()
    place()
    following = requestAnimationFrame(follow)
  }

  function raise(): void {
    if (raised()) layer.hidePopover()
    place()
    layer.showPopover()
    if (!following) following = requestAnimationFrame(follow)
  }

  function onToggle(event: Event): void {
    if (event.target === layer) return
    if ((event as ToggleEvent).newState === 'open') raise()
    else if (!anyOpen()) lower()
  }

  box.addEventListener('toggle', onToggle, true)
  if (anyOpen()) raise()
  return () => {
    box.removeEventListener('toggle', onToggle, true)
    lower()
  }
}
