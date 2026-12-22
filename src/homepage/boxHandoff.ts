// The Homepage's content leaves first; its box is handed over for the editor's index.html to draw before its code runs,
// so nothing on screen is ever empty; once the app mounts, the box grows into the editor's own (ADR 0088).

/** @internal Exported for the test that runs the arrival script, which holds the two keys in step. */
export const BOX_HANDOFF_KEY = 'openbeads:homepage-box'

/** The strip is its own markup: its styles are in the stylesheet the editor loads before it paints. @internal
 * Exported for the test of the arrival script, which hands one over. */
export interface BoxHandoff {
  x: number
  y: number
  width: number
  height: number
  strip: string
  /** The marks stop where the Progress bar begins. */
  bodyY: number
  bodyHeight: number
  marks: string
  tile: string
  bg: string
}

/** Only this navigation, so no other one animates. */
const OPT_IN = '@view-transition { navigation: auto; }'

/** How long after the content's fade the navigation follows anyway, should no transitionend come. */
const LEAVE_GRACE_MS = 100
/** Where the token can't be read (a test page). */
const LEAVE_FALLBACK_MS = 200
const MS_PER_S = 1000

/** Nothing where the box lacks the strip or the marks, so the navigation stays plain. */
function handoffOf(box: Element): BoxHandoff | undefined {
  const strip = box.querySelector('.canvas-strip')
  const body = box.querySelector('.homepage__body')
  if (!strip || !body) return undefined
  const rect = box.getBoundingClientRect()
  const bodyRect = body.getBoundingClientRect()
  const look = getComputedStyle(body)
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
    strip: strip.outerHTML,
    bodyY: Math.round(bodyRect.y - rect.y),
    bodyHeight: Math.round(bodyRect.height),
    marks: look.backgroundImage || 'none',
    tile: look.backgroundSize || 'auto',
    bg: look.backgroundColor || 'transparent',
  }
}

/** The build's minifier writes `200ms` as `.2s`. */
function timeMs(value: string): number {
  const time = value.trim()
  if (time.endsWith('ms')) return parseFloat(time)
  if (time.endsWith('s')) return parseFloat(time) * MS_PER_S
  return parseFloat(time)
}

/** A button's transition ends sooner and bubbles up too. Resolves after a grace should the browser fire no
 * transitionend. */
function contentLeft(page: Element | null): Promise<void> {
  return new Promise((left) => {
    const fadeMs = timeMs(getComputedStyle(document.documentElement).getPropertyValue('--duration-base')) || LEAVE_FALLBACK_MS
    const done = () => {
      clearTimeout(limit)
      page?.removeEventListener('transitionend', onEnd)
      left()
    }
    const onEnd = (event: Event) => {
      if (event.target === page && (event as TransitionEvent).propertyName === 'opacity') done()
    }
    const limit = setTimeout(done, fadeMs + LEAVE_GRACE_MS)
    page?.addEventListener('transitionend', onEnd)
  })
}

/** So a second press during the fade joins the leave under way instead of handing over twice. */
let leaving: Promise<void> | undefined

/** Resolves once the content has left, so the navigation can follow; at once, with nothing handed over, where the
 * browser has no View Transitions or the beader asks for reduced motion. */
export function leaveWithBox(box: Element | null | undefined): Promise<void> {
  if (leaving && document.documentElement.dataset.handoff === 'leaving') return leaving
  if (!box || !('startViewTransition' in document) || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve()
  const handoff = handoffOf(box)
  if (!handoff) return Promise.resolve()
  try {
    sessionStorage.setItem(BOX_HANDOFF_KEY, JSON.stringify(handoff))
  } catch {
    return Promise.resolve() // Nowhere to hand the box over: a plain navigation.
  }
  const style = document.createElement('style')
  style.dataset.handoff = ''
  style.textContent = OPT_IN
  document.head.append(style)
  document.documentElement.dataset.handoff = 'leaving'
  // Back brings this page back from the browser's cache as it was: it isn't leaving any more.
  const undo = (event: PageTransitionEvent) => {
    if (!event.persisted) return
    window.removeEventListener('pageshow', undo)
    style.remove()
    delete document.documentElement.dataset.handoff
    try {
      sessionStorage.removeItem(BOX_HANDOFF_KEY)
    } catch {
      // Not readable either, so the editor won't find it.
    }
  }
  window.addEventListener('pageshow', undo)
  leaving = contentLeft(box.querySelector('.homepage__page'))
  return leaving
}

/** Once the browser's step across the page load has ended. */
export async function growIntoEditor(): Promise<void> {
  const root = document.documentElement
  if (root.dataset.handoff !== 'arriving') return
  await window.openbeadsHandoff?.finished.catch(() => undefined)
  const grow = () => {
    document.getElementById('handoff')?.remove()
    root.dataset.handoff = 'growing'
  }
  // The arrival script only hands over where the browser has View Transitions.
  await document.startViewTransition(grow).finished.catch(() => undefined)
  delete root.dataset.handoff
  document.head.querySelector('style[data-handoff]')?.remove()
}
