import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'

/** What the editor's strip gives up for its tools to all show, in the order it does (CanvasStrip card, Room): the Menu
 * word, the wordmark, the Language code, Buy me a coffee; then the Project's name with the centred layout (`compact`);
 * then the logo; last the buttons' own width (`tight`). */
const STRIP_FIT_STEPS = ['menu-word', 'wordmark', 'language-code', 'coffee', 'compact', 'logo', 'tight'] as const

/** A pixel of rounding is not a lack of room. */
const SLACK = 1

/** Takes the steps one at a time until `fits` says so, or none is left. */
function fitStrip(apply: (taken: string) => void, fits: () => boolean): void {
  for (let count = 0; count <= STRIP_FIT_STEPS.length; count++) {
    apply(STRIP_FIT_STEPS.slice(0, count).join(' '))
    if (fits()) return
  }
}

/** Whether all of the strip is inside it and its tools need no scrolling. True where nothing is laid out (jsdom). */
function allShown(strip: HTMLElement, row: HTMLElement, last: HTMLElement): boolean {
  if (!strip.clientWidth) return true
  const end = strip.clientWidth - parseFloat(getComputedStyle(strip).paddingRight)
  return row.scrollWidth <= row.clientWidth + SLACK && last.offsetLeft + last.offsetWidth <= end + SLACK
}

/** Keeps the strip's `data-fit` at the fewest steps that show all its tools, while `enabled`. It is set on the element,
 * not through the template, so a step can be tried and measured within one frame. Measured again when the strip's size
 * changes, when the fonts arrive and when `content` (what changes the words' widths) does. */
export function useStripFit(
  { strip, row, last }: { strip: Ref<HTMLElement | undefined>; row: Ref<HTMLElement | undefined>; last: Ref<HTMLElement | undefined> },
  { enabled, content }: { enabled: () => boolean; content: () => unknown },
): void {
  function measure() {
    const [el, scroller, end] = [strip.value, row.value, last.value]
    if (!el || !scroller || !end) return
    if (!enabled()) delete el.dataset.fit
    else fitStrip((taken) => (el.dataset.fit = taken), () => allShown(el, scroller, end))
  }
  let resizes: ResizeObserver | undefined
  onMounted(() => {
    measure()
    void document.fonts?.ready.then(measure)
    if (typeof ResizeObserver === 'undefined' || !strip.value) return
    resizes = new ResizeObserver(measure)
    // The border box: a step may change the strip's own padding, which must not call for another measure.
    resizes.observe(strip.value, { box: 'border-box' })
  })
  onBeforeUnmount(() => resizes?.disconnect())
  watch(content, measure, { flush: 'post' })
}
