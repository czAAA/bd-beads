import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ownLength } from '../ui/cssZoom'
import { isTypingInFormField } from '../shell/useKeyboardShortcuts'
import { inScope, useShellScope } from '../ui/shellScope'

/** By its physical code, so it means the same whatever the keyboard layout. */
function isSpaceKey(event: KeyboardEvent): boolean {
  return event.code === 'Space'
}

/** A focused button activates on Space, which panning must not steal. */
function activatesOnSpace(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.tagName === 'BUTTON' || target.getAttribute('role') === 'button')
}

function closestButton(target: EventTarget | null): EventTarget | null {
  return target instanceof Element ? target.closest('button, [role="button"]') : null
}

// Bound to the window: focus may be anywhere and a drag can wander anywhere. A boxed shell hears only Space in its box.
// Callers guard their cell handlers with `spaceHeld`.
export function useSpaceDragPan(panBy: (dx: number, dy: number) => void) {
  const scope = useShellScope()
  /** Not while typing. */
  const spaceHeld = ref(false)
  const panning = ref(false)

  let lastX = 0
  let lastY = 0
  /** A pointer is down (a stroke or drag in progress): Space pressed now must not arm a pan or paint stray cells. */
  let pointerIsDown = false

  function onKeyDown(event: KeyboardEvent) {
    if (!isSpaceKey(event) || !inScope(scope, event.target) || isTypingInFormField(event.target) || activatesOnSpace(event.target)) {
      return
    }
    // Holding Space also triggers the browser's own page-down scroll wherever focus happens to be.
    event.preventDefault()
    // Arming happens on pointerdown, so Space mid-stroke would only show a grab cursor over a stroke that keeps
    // painting.
    if (pointerIsDown) {
      return
    }
    spaceHeld.value = true
  }

  function onKeyUp(event: KeyboardEvent) {
    if (!isSpaceKey(event)) {
      return
    }
    spaceHeld.value = false
    panning.value = false
  }

  function onPointerDown(event: PointerEvent) {
    if (!inScope(scope, event.target)) return
    pointerIsDown = true
    // A button the user clicked keeps focus after they move on to the canvas, and would swallow Space. Pressing
    // anywhere but a button hands that focus back; a button reached with Tab keeps it until then.
    const active = document.activeElement
    if (active instanceof HTMLElement && activatesOnSpace(active) && !activatesOnSpace(closestButton(event.target))) {
      active.blur()
    }
    // A press that starts on the Tool pill never moves the canvas.
    if (!spaceHeld.value || (event.target instanceof Element && event.target.closest('[data-tool-pill]'))) {
      return
    }
    panning.value = true
    lastX = event.clientX
    lastY = event.clientY
  }

  function onPointerMove(event: PointerEvent) {
    if (!panning.value) {
      return
    }
    const dx = event.clientX - lastX
    const dy = event.clientY - lastY
    lastX = event.clientX
    lastY = event.clientY

    // In the px of what the pointer is over, should CSS zoom draw it larger.
    const over = event.target instanceof Element ? event.target : undefined
    panBy(ownLength(over, dx), ownLength(over, dy))
  }

  function onPointerEnd() {
    pointerIsDown = false
    panning.value = false
  }

  // A held Space surviving a lost window focus (alt-tabbing away) would leave the grab cursor stuck on with no matching
  // keyup ever arriving.
  function onBlur() {
    spaceHeld.value = false
    panning.value = false
  }

  onMounted(() => {
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerEnd)
    window.addEventListener('pointercancel', onPointerEnd)
    window.addEventListener('blur', onBlur)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    window.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerEnd)
    window.removeEventListener('pointercancel', onPointerEnd)
    window.removeEventListener('blur', onBlur)
  })

  return { spaceHeld, panning }
}
