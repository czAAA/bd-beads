import { onBeforeUnmount, onMounted } from 'vue'

/** After the last wheel event a scroll or zoom counts as over, so the bar comes back. */
const WHEEL_IDLE_MS = 150

/** Keeps the Selection bar away while any pointer is down on the surface or a wheel turns, and tells `report` when
 * that starts and ends. */
export function useBarAway(report: (away: boolean) => void) {
  /** The Selection bar returns when the last one lifts. */
  const activePointers = new Set<number>()
  let wheeling = false
  let wheelTimer: ReturnType<typeof setTimeout> | undefined

  function holdBarAway(pointerId: number): void {
    const was = activePointers.size > 0
    activePointers.add(pointerId)
    if (!was) report(true)
  }

  function onPress(event: PointerEvent): void {
    // The right button holds the Selection bar away only once its drag is a pan.
    if (event.button === 2) return
    holdBarAway(event.pointerId)
  }

  /** The wheel is a pan or pinch with no press to end it: it holds the bar away until it has been quiet for
   * WHEEL_IDLE_MS. */
  function noteWheel(): void {
    if (!wheeling && activePointers.size === 0) report(true)
    wheeling = true
    clearTimeout(wheelTimer)
    wheelTimer = setTimeout(() => {
      wheeling = false
      if (activePointers.size === 0) report(false)
    }, WHEEL_IDLE_MS)
  }

  /** With no event, every pointer: capture was lost or the window blurred, so none is down any more and the bar must
   * not stay away. */
  function releasePointer(event?: PointerEvent): void {
    if (activePointers.size === 0) return
    if (event) activePointers.delete(event.pointerId)
    else activePointers.clear()
    if (activePointers.size === 0 && !wheeling) report(false)
  }

  function onBlur(): void {
    releasePointer()
  }

  // Heard on the window: a press that starts off the beads or the Selection is not captured, and no path may leave
  // the bar away.
  onMounted(() => {
    window.addEventListener('blur', onBlur)
    window.addEventListener('pointerup', releasePointer)
    window.addEventListener('pointercancel', releasePointer)
  })

  onBeforeUnmount(() => {
    clearTimeout(wheelTimer)
    window.removeEventListener('blur', onBlur)
    window.removeEventListener('pointerup', releasePointer)
    window.removeEventListener('pointercancel', releasePointer)
  })

  return { onPress, holdBarAway, noteWheel, releasePointer }
}
