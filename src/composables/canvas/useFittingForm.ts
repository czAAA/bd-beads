import { computed, onBeforeUnmount, reactive, watch, type ComputedRef } from 'vue'

/** `forms` are best first; `observed` are the elements whose size changes the width of the form shown. */
export interface FittingFormDeps<F extends string> {
  forms: () => readonly F[]
  room: (form: F) => number
  /** 0 where nothing is laid out (jsdom). */
  measure: () => number
  observed: () => readonly (Element | null | undefined)[]
  /** What the forms' labels say, as one key: when it changes (a counter, a language), every width learnt is
   * forgotten. */
  labels: () => string
}

/** The first of the forms whose width fits its room. Each form's width is learnt as it is shown, so a form not yet
 * seen is tried; none fitting gives none. */
export function useFittingForm<F extends string>({ forms, room, measure, observed, labels }: FittingFormDeps<F>): ComputedRef<F | undefined> {
  const widths = reactive(new Map<F, number>()) as Map<F, number>
  const shown = computed(() => forms().find((form) => !((widths.get(form) ?? 0) > room(form))))
  // Before the page shows the new labels, so the best form is the one laid out with them, and the steps down from it
  // are taken before the next paint.
  watch(labels, () => widths.clear())

  function learn(): void {
    const form = shown.value
    if (form === undefined) return
    const width = measure()
    if (width > 0 && widths.get(form) !== width) widths.set(form, width)
  }

  // After the page shows a form, and whenever what it holds is resized (a longer counter, another language).
  watch([shown, () => forms().map(room).join()], learn, { flush: 'post' })
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(learn)
  watch(
    () => observed().filter((element): element is Element => !!element),
    (elements) => {
      observer?.disconnect()
      elements.forEach((element) => observer?.observe(element))
    },
    { flush: 'post', immediate: true },
  )
  onBeforeUnmount(() => observer?.disconnect())
  return shown
}
