import { onBeforeUnmount, watch, type Ref } from 'vue'
import { ownPoint } from '../ui/cssZoom'
import type { Scroll } from '../../rendering/surfaceView'
import type { PinchStep } from './useCanvasView'

interface PinchPanDeps {
  zoom: () => number
  pinch: (step: PinchStep) => void
  /** Drops the paint stroke the first finger began, with the bead(s) it already painted: that finger was the start
   * of a pinch. */
  cancelStroke: () => void
  /** Every finger is up. `anchor` is where they last were, a point of the viewport. */
  endTwist: (anchor: Scroll) => void
  /** Something open over the Canvas takes a lone finger: the drawing hears none, and only a pinch still works. */
  holdsFinger?: () => boolean
  /** Such a finger lifted with no pinch. */
  fingerTapped?: () => void
  /** The page's `requestAnimationFrame` when left out; where there is none the twist follows the fingers one for
   * one. */
  nextFrame?: (run: () => void) => void
}

/** How far the fingers turn since landing before the turn is a twist and not the wobble of a pinch or pan: about
 * what the popular touch apps ask. */
const TWIST_ENGAGE_DEGREES = 10

/** How much of the way to the fingers' angle the shown angle covers on each frame, so their jitter doesn't show and
 * it catches up when they stop. Tuned on an iPad. */
const TWIST_GLUE = 0.85

/** A gap this small (degrees) is closed in one frame, which ends the catching up. */
const GLUE_CLOSES_DEGREES = 0.05

function midpoint(a: Scroll, b: Scroll): Scroll {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

function distance(a: Scroll, b: Scroll): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** On screen, in degrees clockwise (y runs down). */
function angle(a: Scroll, b: Scroll): number {
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
}

function shortest(degrees: number): number {
  return degrees > 180 ? degrees - 360 : degrees <= -180 ? degrees + 360 : degrees
}

// Listens in the capture phase on the scroller: the second finger takes back the first's stroke and the surface hears
// nothing until all are up. One finger stays a stroke (`touch-action: none`). Touch only.
export function usePinchPan(scrollEl: Ref<HTMLElement | null>, deps: PinchPanDeps) {
  const touches = new Map<number, Scroll>()
  let gesturing = false
  let held = false
  let twisting = false
  let startSpread = 0
  let startZoom = 1
  let lastMid: Scroll = { x: 0, y: 0 }
  let lastAngle = 0
  /** How far the fingers have turned that the twist hasn't shown yet. */
  let owed = 0
  let chasing = false
  const nextFrame = deps.nextFrame ?? (typeof requestAnimationFrame === 'function' ? (run: () => void) => void requestAnimationFrame(run) : undefined)

  function chase(): void {
    chasing = false
    if (!gesturing || !twisting || owed === 0) return
    const turn = Math.abs(owed) < GLUE_CLOSES_DEGREES ? owed : owed * TWIST_GLUE
    owed -= turn
    deps.pinch({ turn, anchor: lastMid })
    if (owed !== 0) schedule()
  }

  function schedule(): void {
    if (chasing || !nextFrame) return
    chasing = true
    nextFrame(chase)
  }

  /** What is owed is shown at once, where the fingers land again or lift. */
  function catchUp(): void {
    if (twisting && owed !== 0) deps.pinch({ turn: owed, anchor: lastMid })
    owed = 0
  }

  function firstTwo(): [Scroll, Scroll] {
    const [a, b] = [...touches.values()]
    return [a as Scroll, b as Scroll]
  }

  function onDown(event: PointerEvent) {
    if (event.pointerType !== 'touch') return
    touches.set(event.pointerId, ownPoint(scrollEl.value, event))
    if (touches.size === 1) held = deps.holdsFinger?.() ?? false
    if (touches.size === 2) {
      if (!gesturing) {
        deps.cancelStroke()
      }
      // A finger put down again mid-gesture starts the spread, the middle and the angle afresh, so nothing jumps.
      catchUp()
      const [a, b] = firstTwo()
      gesturing = true
      startSpread = Math.max(distance(a, b), 1)
      startZoom = deps.zoom()
      lastMid = midpoint(a, b)
      lastAngle = angle(a, b)
    }
    if (gesturing || held) event.stopPropagation()
  }

  function onMove(event: PointerEvent) {
    const known = touches.get(event.pointerId)
    if (!known) return
    Object.assign(known, ownPoint(scrollEl.value, event))
    if (gesturing || held) event.stopPropagation()
    if (!gesturing) return
    if (touches.size < 2) return

    const [a, b] = firstTwo()
    const mid = midpoint(a, b)
    const turned = angle(a, b)
    let turn: number | undefined = shortest(turned - lastAngle)
    if (!twisting) {
      // Once engaged, the twist starts from the angle the fingers are at, so the Canvas does not jump by the threshold.
      twisting = Math.abs(turn) >= TWIST_ENGAGE_DEGREES
      turn = twisting ? 0 : undefined
    } else if (nextFrame) {
      owed += turn
      turn = 0
      schedule()
    }
    if (twisting) lastAngle = turned
    deps.pinch({ zoom: startZoom * (distance(a, b) / startSpread), pan: { x: mid.x - lastMid.x, y: mid.y - lastMid.y }, turn, anchor: mid })
    lastMid = mid
  }

  function onEnd(event: PointerEvent) {
    if (!touches.delete(event.pointerId)) return
    if (touches.size === 0 && gesturing) {
      catchUp()
      gesturing = false
      twisting = false
      deps.endTwist(lastMid)
    } else if (touches.size === 0 && held && event.type === 'pointerup') deps.fingerTapped?.()
  }

  function attach(el: HTMLElement) {
    el.addEventListener('pointerdown', onDown, true)
    el.addEventListener('pointermove', onMove, true)
    el.addEventListener('pointerup', onEnd, true)
    el.addEventListener('pointercancel', onEnd, true)
  }

  function detach(el: HTMLElement) {
    el.removeEventListener('pointerdown', onDown, true)
    el.removeEventListener('pointermove', onMove, true)
    el.removeEventListener('pointerup', onEnd, true)
    el.removeEventListener('pointercancel', onEnd, true)
    touches.clear()
    if (gesturing) {
      catchUp()
      deps.endTwist(lastMid)
    }
    gesturing = false
    twisting = false
  }

  watch(
    scrollEl,
    (el, previous) => {
      if (previous) detach(previous)
      if (el) attach(el)
    },
    { immediate: true },
  )
  onBeforeUnmount(() => {
    if (scrollEl.value) detach(scrollEl.value)
  })
}
