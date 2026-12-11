/** The text fit measurement (ticket 229), as a function that runs inside a page: the Playwright check sends it to the
 * app's page and the browser component tests (ticket 552) call it on the page they mount into. It must stay
 * self-contained: it is serialised. */

/** One piece of text that does not fit its box. */
export interface TextMisfit {
  /** What is wrong: the text pokes out of its box or the screen, the box is too small for its content, or a one-line
   * control wraps. */
  problem: 'pokes-out' | 'cut-off' | 'wraps'
  /** A short description of the element: tag, test id and classes. */
  element: string
  text: string
  /** By how many pixels the text overflows (for `wraps`: how many extra lines). */
  pixels: number
  /** What the text is cut by or runs past, e.g. "the viewport" or "div.left-column". */
  against: string
}

/** Controls that are meant to be one line; running paragraphs are exempt from the wrap check. */
const ONE_LINE = 'button, a, label, th, h1, h2, h3, h4, h5, h6, summary, legend, [role="tab"], [role="menuitem"], [role="button"], .ui-pill, [data-one-line]'

/** One-line controls that are designed to take more lines than one, with how many: the coffee screen's balanced title
 * (ticket 0823), the segmented control's two-line options, a dialog's title, and the save ring's count, which with no
 * room breaks on its label's hidden lines (SaveReminder card, ticket 0922). */
const MORE_LINES: [string, number][] = [
  ['.coffee__title', 2],
  ['.segmented__option', 2],
  ['.app-modal__title', 2],
  ['.bead-quantities__tooltip', 99],
  ['[role="tooltip"]', 99],
  ['.save-ring__count', 99],
]

/** Boxes that hold artwork or the scrolling drawing, whose content is meant to be wider than the box. */
const CUT_OFF_BY_DESIGN = '[data-testid="app-canvas"]'

/** Words that roll through a one-line window (the Homepage's slogan, ticket 550), and the Homepage's plans, which the
 * page's scroll moves up through their section while it grows the free list (ticket 0742): cut vertically on purpose,
 * so only sideways overflow counts. */
const ROLLING = '[data-testid="slogan-column"], [data-testid="homepage-plans"]'

/** Not checked: user-typed text (a long Project name may ellipsize), the drawing's furniture (backdrop word, ruler
 * numbers), the margin legend's Bead label (ticket 1213), a tablet sheet's one-line facts (1277) and the ticked Finishes'
 * names on the Finish button (1356), cut by design. */
const USER_TEXT = '[data-user-text], [data-testid="margin-bead-name"], [data-testid="project-info"], [data-testid="project-name"], [data-testid="frame-name"], [data-testid="canvas-strip-title"], [data-testid="ruler-label"], .project-canvas__clip, .project-list__name, .margin-tablet-facts, .bead-choice__value'

/** What the measurement is told: the selectors above, so a page runs it without importing anything. */
export interface MeasureArgs {
  oneLine: string
  userText: string
  moreLines: [string, number][]
  cutOffByDesign: string
  rolling: string
}

export const MEASURE_ARGS: MeasureArgs = { oneLine: ONE_LINE, userText: USER_TEXT, moreLines: MORE_LINES, cutOffByDesign: CUT_OFF_BY_DESIGN, rolling: ROLLING }

/** Waits for the fonts, the animations that end and a color reduction off the main thread (ticket 1163), so what is
 * measured is where things end up. */
export async function settleForMeasuring(): Promise<void> {
  await document.fonts.ready
  for (let tries = 0; tries < 250 && document.querySelector('[data-reducing]'); tries += 1) await new Promise((done) => setTimeout(done, 20))
  // Two frames, for what is sized from a resize report (the Homepage's examples scale to their stage).
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  // Dialogs and sheets arrive with a short animation; what is measured is where they end up.
  await Promise.all(document.getAnimations().filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime ?? 0)).map((animation) => animation.finished.catch(() => undefined)))
}

export const measureTextMisfits = ({ oneLine, userText, moreLines, cutOffByDesign, rolling }: MeasureArgs): TextMisfit[] => {
  const TOLERANCE = 1
  const WRAP_TOLERANCE = 2
  const misfits: TextMisfit[] = []
  const seen = new Set<string>()

  const describe = (element: Element): string => {
    const id = element.getAttribute('data-testid')
    const classes = [...element.classList].slice(0, 2).join('.')
    return `${element.tagName.toLowerCase()}${id ? `[${id}]` : ''}${classes ? `.${classes}` : ''}`
  }
  const add = (misfit: TextMisfit) => {
    const key = `${misfit.problem}|${misfit.element}|${misfit.text}`
    if (seen.has(key)) return
    seen.add(key)
    misfits.push(misfit)
  }
  const round = (value: number) => Math.round(value * 10) / 10

  /** How many pixels the control's text, set on one line, is wider than the room the control has for it. */
  const overshoot = (control: Element): number => {
    const style = getComputedStyle(control)
    const room = control.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    const element = control as HTMLElement
    const before = element.style.whiteSpace
    element.style.whiteSpace = 'nowrap'
    const oneLine = document.createRange()
    oneLine.selectNodeContents(control)
    const width = oneLine.getBoundingClientRect().width
    element.style.whiteSpace = before
    return width - room
  }

  const isHidden = (element: Element): boolean => {
    for (let node: Element | null = element; node; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return true
      if (Number(style.opacity) === 0) return true
      // Visually hidden text (the screen-reader-only heading): a clipped, tiny box.
      const box = node.getBoundingClientRect()
      if (style.position === 'absolute' && box.width <= 1 && box.height <= 1 && style.overflow !== 'visible') return true
    }
    return false
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent?.replace(/\s+/g, ' ').trim() ?? ''
    const owner = node.parentElement
    if (!text || !owner) continue
    if (['SCRIPT', 'STYLE', 'OPTION', 'NOSCRIPT', 'TEXTAREA'].includes(owner.tagName)) continue
    if (owner.closest(userText) || isHidden(owner)) continue

    range.selectNodeContents(node)
    const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0)
    if (rects.length === 0) continue
    const box = {
      left: Math.min(...rects.map((rect) => rect.left)),
      right: Math.max(...rects.map((rect) => rect.right)),
      top: Math.min(...rects.map((rect) => rect.top)),
      bottom: Math.max(...rects.map((rect) => rect.bottom)),
    }
    const shown = text.length > 60 ? `${text.slice(0, 57)}...` : text

    // Past the viewport's edge, or past a clipping ancestor's: partly outside is a fault, wholly outside is
    // off-screen.
    const clips: { name: string; left: number; right: number; top: number; bottom: number; vertical: boolean; scrolls: boolean; snaps: boolean }[] = []
    // An ancestor only clips what it contains: a fixed element (dialogs, sheets) is clipped by none of them, an
    // absolute one only by an ancestor at or above its containing block.
    let skipUnpositioned = false
    for (let ancestor: Element | null = owner; ancestor && ancestor !== document.documentElement; ancestor = ancestor.parentElement) {
      const style = getComputedStyle(ancestor)
      if (style.position === 'fixed') break
      const containing = style.position !== 'static' || style.transform !== 'none'
      const considered = !skipUnpositioned || containing
      if (containing) skipUnpositioned = false
      if (style.position === 'absolute') skipUnpositioned = true
      const clipsX = style.overflowX !== 'visible'
      const clipsY = style.overflowY !== 'visible'
      if (!considered || (!clipsX && !clipsY)) continue
      const rect = ancestor.getBoundingClientRect()
      // `client*` are the element's own px; inside a CSS scale (the margin sheet, ticket 1258) the box on screen is not.
      const own = ancestor instanceof HTMLElement && ancestor.offsetWidth ? rect.width / ancestor.offsetWidth : 1
      const scale = Math.abs(own - 1) > 0.01 ? own : 1
      clips.push({
        name: describe(ancestor),
        left: rect.left + ancestor.clientLeft * scale,
        right: rect.left + (ancestor.clientLeft + ancestor.clientWidth) * scale,
        top: rect.top + ancestor.clientTop * scale,
        bottom: rect.top + (ancestor.clientTop + ancestor.clientHeight) * scale,
        // A scroll container scrolls vertically, so text cut at its bottom edge is not a fault; hidden is.
        vertical: clipsY && style.overflowY !== 'auto' && style.overflowY !== 'scroll',
        scrolls: style.overflowY === 'auto' || style.overflowY === 'scroll',
        // A strip that scrolls sideways (the Homepage carousel, the Canvas strip's middle on a phone, ticket 431)
        // is meant to have its content cut at its edge.
        snaps: style.overflowX === 'auto' || style.overflowX === 'scroll',
      })
    }
    clips.push({ name: 'the viewport', left: 0, right: window.innerWidth, top: 0, bottom: window.innerHeight, vertical: false, scrolls: false, snaps: false })
    // Once a scroll container has had its say about vertical cuts, the boxes outside it don't (the text scrolls).
    let scrollsY = false
    const rollsVertically = owner.closest(rolling) !== null
    for (const clip of clips) {
      if (clip.snaps) break
      if (scrollsY || rollsVertically) clip.vertical = false
      if (clip.scrolls) scrollsY = true
      const sides: [string, number][] = [
        ['left', clip.left - box.left],
        ['right', box.right - clip.right],
      ]
      if (clip.vertical) {
        sides.push(['top', clip.top - box.top], ['bottom', box.bottom - clip.bottom])
      }
      const wholeX = box.right <= clip.left || box.left >= clip.right
      const wholeY = box.bottom <= clip.top || box.top >= clip.bottom
      if (clip.name === 'the viewport') {
        // Wholly off the screen is a fault too (a menu opened out of view).
      } else if (wholeX || (clip.vertical && wholeY)) continue
      const worst = Math.max(...sides.map(([, pixels]) => pixels))
      if (worst > TOLERANCE) {
        add({ problem: 'pokes-out', element: describe(owner), text: shown, pixels: round(worst), against: clip.name })
        break
      }
    }

    // Past its own box.
    const own = owner.getBoundingClientRect()
    const ownPast = Math.max(box.right - own.right, own.left - box.left)
    if (ownPast > TOLERANCE && getComputedStyle(owner).display !== 'inline') {
      add({ problem: 'pokes-out', element: describe(owner), text: shown, pixels: round(ownPast), against: 'its own box' })
    }

    // One-line controls that wrap.
    const control = owner.closest(oneLine)
    if (control && !control.closest('p, [data-wrap-ok]')) {
      const lines = new Set(rects.map((rect) => Math.round(rect.top / 4))).size
      const allowed = moreLines.find(([selector]) => owner.closest(selector))?.[1] ?? 1
      if (lines > allowed) {
        // A one-line control is told off only when its text is clearly wider than its box: a sliver of a pixel
        // of difference in how an operating system sets the same font would otherwise decide whether it wraps.
        const over = allowed === 1 ? overshoot(control) : Infinity
        if (over > WRAP_TOLERANCE) {
          add({ problem: 'wraps', element: describe(owner), text: shown, pixels: lines - allowed, against: `${lines} lines, at most ${allowed}${Number.isFinite(over) ? `; the text is ${round(over)}px wider than its room` : ''}` })
        }
      }
    }
  }

  // Boxes that clip or ellipsize their content with more content than room.
  for (const element of document.body.querySelectorAll('*')) {
    const style = getComputedStyle(element)
    const clipsX = style.overflowX === 'hidden' || style.overflowX === 'clip'
    const ellipsis = style.textOverflow === 'ellipsis'
    if (!clipsX && !ellipsis) continue
    if (!element.textContent?.trim() || element.closest(userText) || element.closest(cutOffByDesign) || isHidden(element)) continue
    const rect = element.getBoundingClientRect()
    if (rect.right <= 0 || rect.left >= window.innerWidth) continue
    const extra = element.scrollWidth - element.clientWidth
    if (extra > TOLERANCE) {
      const text = element.textContent.replace(/\s+/g, ' ').trim()
      add({ problem: 'cut-off', element: describe(element), text: text.length > 60 ? `${text.slice(0, 57)}...` : text, pixels: extra, against: 'its own width' })
    }
  }
  return misfits
}
