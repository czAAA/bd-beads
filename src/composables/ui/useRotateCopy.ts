import { onBeforeUnmount, ref, watch } from 'vue'

/** In ms. @internal Its test holds these to their CSS twins in design-values.css. */
export const ROTATE_COPY = {
  /** After the pointer leaves the copy (`--rotate-copy-wait`). */
  wait: 200,
  /** `--rotate-copy-fade`. */
  fade: 150,
  /** On touch, after the last tap (`--rotate-copy-tap-hold`). */
  tapHold: 1600,
} as const

/** In the px of the bar's parent; `scale` is what the bar drew the copied button at. */
export interface RotateCopyPlace {
  left: number
  top: number
  scale: number
}

/** A pointer's press on a bar's Rotate (`data-rotate-from="button"`) or its menu item (`data-rotate-from="menu"`),
 * its box on screen. */
export interface RotatePress {
  button?: DOMRect
  at: { x: number; y: number }
  touch: boolean
}

/** How near, in px, the bar's own button must come back to the copy to stand under it: the same place, less
 * rounding. */
const SAME_PLACE_PX = 1

/** A Rotate button's copy that waits where it was pressed as its bar turns away. Once the bar's own button is back
 * under it, it goes `handOverMs` later (the turn seen; 0 where none plays). */
export function useRotateCopy(options: { handOverMs: number }) {
  const place = ref<RotateCopyPlace>()
  /** Fading out: its last `fade` ms. */
  const leaving = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  /** A finger has no hover to leave by. */
  let touch = false
  /** The pointer is away from the copy, its wait begun. */
  let away = false

  function clear(): void {
    clearTimeout(timer)
    timer = undefined
  }

  function drop(): void {
    clear()
    place.value = undefined
    leaving.value = false
  }

  function fadeOut(): void {
    clear()
    leaving.value = true
    timer = setTimeout(drop, ROTATE_COPY.fade)
  }

  /** `at` is where the copy stands; for a press on the copy itself, where it was. */
  function pressed(at: RotateCopyPlace | undefined, byFinger: boolean): void {
    clear()
    if (at) place.value = at
    leaving.value = false
    away = false
    touch = byFinger
    if (touch) timer = setTimeout(fadeOut, ROTATE_COPY.tapHold)
  }

  function enter(event: PointerEvent): void {
    if (event.pointerType === 'touch' || !place.value || !away) return
    clear()
    away = false
    leaving.value = false
  }

  /** Told again while away, it keeps the wait it began. */
  function leave(event: PointerEvent): void {
    if (event.pointerType === 'touch' || touch || !place.value || away) return
    clear()
    away = true
    timer = setTimeout(fadeOut, ROTATE_COPY.wait)
  }

  /** Only once the turn has been seen. */
  function handOver(): void {
    if (!place.value) return
    clear()
    if (options.handOverMs > 0) timer = setTimeout(drop, options.handOverMs)
    else drop()
  }

  /** None from the keyboard: focus goes with the bar, so no copy is left. */
  let press: RotatePress | undefined
  /** Listened to in the capture phase: noted if on Rotate, forgotten otherwise. */
  function notePress(event: PointerEvent): void {
    const pressed = event.target instanceof Element ? event.target.closest('[data-rotate-from]') : null
    const button = pressed?.getAttribute('data-rotate-from') === 'button' ? pressed.getBoundingClientRect() : undefined
    press = pressed ? { button, at: { x: event.clientX, y: event.clientY }, touch: event.pointerType === 'touch' } : undefined
  }
  /** A Rotate a key presses is the keyboard's, whatever press came before (one that never clicked). */
  function forgetPress(): void {
    press = undefined
  }
  /** Once: none from the keyboard or Shift+R. */
  function takePress(): RotatePress | undefined {
    const taken = press
    press = undefined
    return taken
  }

  let copyTouch = false
  function noteCopyPress(event: PointerEvent): void {
    copyTouch = event.pointerType === 'touch'
  }
  function pressedAgain(): void {
    pressed(undefined, copyTouch)
  }

  /** `own` is in the copy's px. */
  function ownAt(own: { left: number; top: number } | undefined): void {
    const at = place.value
    if (at && own && Math.abs(own.left - at.left) < SAME_PLACE_PX && Math.abs(own.top - at.top) < SAME_PLACE_PX) handOver()
  }

  // A pointer that left before the copy was drawn under it never enters or leaves it: each move tells it where it is.
  const copyEl = ref<HTMLElement>()
  function onPointerMove(event: PointerEvent): void {
    const box = copyEl.value?.getBoundingClientRect()
    if (!box) return
    const over = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom
    if (over) enter(event)
    else leave(event)
  }
  watch(
    () => !!place.value,
    (shown) => (shown ? window.addEventListener('pointermove', onPointerMove, { passive: true }) : window.removeEventListener('pointermove', onPointerMove)),
  )

  onBeforeUnmount(() => {
    clear()
    window.removeEventListener('pointermove', onPointerMove)
  })
  return { place, leaving, copyEl, pressed, pressedAgain, notePress, noteCopyPress, forgetPress, takePress, ownAt, enter, leave, drop }
}
