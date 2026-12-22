import { onScopeDispose, watch, type Ref } from 'vue'
import { keyMove, keyScroll } from './sectionKeys'
import { GESTURE_GAP, TURN_REST, addWheel, scrolling, spend, turnDue, wheelPixels } from './wheelTurn'
import type { Way, WheelGesture } from './wheelTurn'

export interface SectionInputDeps {
  section: Readonly<Ref<number>>
  count: () => number
  /** What scrolls inside the page is looked for up to it. */
  page: () => HTMLElement | undefined
  /** The keys scroll it when it is taller than its room. */
  shown: () => HTMLElement | undefined
  /** Something in front of the sections has the input, as the Menu or a dialog. */
  held: () => boolean
  reducedMotion: Readonly<Ref<boolean>>
  turn: (index: number) => void
}

/** In px. */
const SWIPE_LEAST = 48
/** Its keys are its own. A swipe over it turns, as a wheel does: it is only to watch. */
const DEMO_EDITOR = '.inside-editor'
/** Where the keys are a control's own. */
const OWN_KEYS = `input, textarea, select, [role="slider"], [role="listbox"], [role="menu"], [role="radiogroup"], [role="tablist"], [role="spinbutton"], ${DEMO_EDITOR}`
/** Where Space presses rather than scrolls. */
const PRESSES = 'button, a[href], summary, [role="button"]'
/** Of its room, for More below. */
const MORE_SHARE = 0.8

/** In px: sizes round by a pixel, and WebKit reads `scrollTop` 1 at the top of what is drawn under a zoom over 1, as
 * the box is on a large screen, so a scroll up never turned there. */
const END_SLACK = 1

/** Whether it has more to go that way itself. */
export function canScroll(el: Element, way: Way): boolean {
  const { overflowY } = getComputedStyle(el)
  if (overflowY !== 'auto' && overflowY !== 'scroll') return false
  return way > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - END_SLACK : el.scrollTop > END_SLACK
}

/** Between `target` and the page. */
function scrollsInside(target: EventTarget | null, page: Element | undefined, way: Way): boolean {
  for (let el = target instanceof Element ? target : null; el && el !== page; el = el.parentElement) {
    if (canScroll(el, way)) return true
  }
  return false
}

/** At a tall section's end the next scroll turns the box one section. A section stays `TURN_REST` before a scroll
 * turns it again, however it was reached. */
export function useSectionInput({ section, count, page, shown, held, reducedMotion, turn }: SectionInputDeps) {
  let lastTurn = -Infinity
  let gesture: WheelGesture | undefined
  let quiet: ReturnType<typeof setTimeout> | undefined
  let due: ReturnType<typeof setTimeout> | undefined
  let touch: { x: number; y: number; scrolls: Record<Way, boolean> } | undefined

  function towards(way: Way): number | undefined {
    const index = section.value + way
    return index >= 0 && index < count() ? index : undefined
  }

  /** Once the section has stood its while. */
  function turnWay(way: Way) {
    const index = towards(way)
    if (index !== undefined && Date.now() - lastTurn >= TURN_REST) turn(index)
  }

  /** Now or once the last turn has stood its while. */
  function settle() {
    clearTimeout(due)
    due = undefined
    const next = turnDue(gesture, lastTurn)
    if (!next) return
    const index = towards(next.way)
    const wait = next.at - Date.now()
    if (index !== undefined && wait > 0) due = setTimeout(settle, wait)
    else {
      // Past the first or last section it is spent on nothing, so a scroll back turns at once.
      gesture = spend(gesture!)
      if (index !== undefined) turn(index)
    }
  }

  /** Unless it is waiting out the last turn to turn, the next one starts afresh. */
  function ended() {
    if (due === undefined) gesture = undefined
  }

  function onWheel(event: WheelEvent) {
    if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || held()) return
    const delta = wheelPixels(event, page()?.clientHeight ?? window.innerHeight)
    clearTimeout(quiet)
    quiet = setTimeout(ended, GESTURE_GAP)
    gesture = addWheel(gesture, { delta, time: Date.now() })
    // The rest of a gesture that turned, momentum and all, scrolls nothing in the section it turned to.
    if (!gesture.spent && delta && scrollsInside(event.target, page(), delta > 0 ? 1 : -1)) {
      gesture = scrolling(gesture)
      return
    }
    event.preventDefault()
    settle()
  }

  function onTouchStart(event: TouchEvent) {
    const target = event.target instanceof Element ? event.target : null
    const finger = event.touches[0]
    if (event.touches.length !== 1 || !finger || held()) {
      touch = undefined
      return
    }
    // What could scroll at the start: a swipe that scrolled a section turns nothing, even once it reaches its end.
    touch = { x: finger.clientX, y: finger.clientY, scrolls: { [1]: scrollsInside(target, page(), 1), [-1]: scrollsInside(target, page(), -1) } }
  }

  /** Whether it swiped up or down, turning the box unless it scrolled a section. */
  function onTouchEnd(event: TouchEvent): boolean {
    const start = touch
    const finger = event.changedTouches[0]
    touch = undefined
    if (!start || !finger || event.touches.length) return false
    const up = start.y - finger.clientY
    if (Math.abs(up) < SWIPE_LEAST || Math.abs(up) <= Math.abs(start.x - finger.clientX)) return false
    const way: Way = up > 0 ? 1 : -1
    if (!start.scrolls[way]) turnWay(way)
    return true
  }

  function onTouchCancel() {
    touch = undefined
  }

  /** From wherever the focus is, unless a control in focus takes them itself. */
  function onKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || held()) return
    const move = keyMove(event)
    const target = event.target instanceof Element ? event.target : null
    if (!move || target?.closest(OWN_KEYS) || (event.key === ' ' && target?.closest(PRESSES))) return
    event.preventDefault()
    if ('to' in move) {
      const index = move.to === 'first' ? 0 : count() - 1
      if (index !== section.value) turn(index)
      return
    }
    if (!scrollOn(move.way, (room) => keyScroll(move.by, room))) turnWay(move.way)
  }

  /** `by` gets the room's height in px. Answers whether it scrolled. */
  function scrollOn(way: Way, by: (room: number) => number): boolean {
    const room = shown()
    if (!room || !canScroll(room, way)) return false
    room.scrollBy({ top: way * by(room.clientHeight), behavior: reducedMotion.value ? 'auto' : 'smooth' })
    return true
  }

  /** It never turns: a section with nothing below shows no More below. */
  function more() {
    scrollOn(1, (room) => room * MORE_SHARE)
  }

  // A turn by any means stands its while, and a wheel gesture going on through it turns nothing more.
  watch(
    section,
    () => {
      lastTurn = Date.now()
      if (gesture) gesture = spend(gesture)
    },
    { flush: 'sync' },
  )
  onScopeDispose(() => {
    clearTimeout(quiet)
    clearTimeout(due)
  })
  return { onWheel, onTouchStart, onTouchEnd, onTouchCancel, onKeydown, more }
}
