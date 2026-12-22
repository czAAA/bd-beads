import { computed, readonly, ref, watch, type Ref } from 'vue'

/** `start` is cut when the row is scrolled, `end` when more follows. */
export type ScrollCut = 'none' | 'start' | 'end' | 'both'

/** Along the row's axis, in px. */
export interface ScrollPosition {
  scrolled: number
  shown: number
  whole: number
}

/** A pixel of rounding is not a cut. */
const SLACK = 1

/** All 0 until mounted. */
export function useScrollPosition(target: Ref<HTMLElement | null | undefined>, axis: () => 'horizontal' | 'vertical' = () => 'horizontal'): Readonly<Ref<ScrollPosition>> {
  const position = ref<ScrollPosition>({ scrolled: 0, shown: 0, whole: 0 })

  watch(
    [target, axis],
    ([row], _, onCleanup) => {
      const measure = () => {
        const [scrolled, shown, whole] = !row ? [0, 0, 0] : axis() === 'vertical' ? [row.scrollTop, row.clientHeight, row.scrollHeight] : [row.scrollLeft, row.clientWidth, row.scrollWidth]
        position.value = { scrolled, shown, whole }
      }
      measure()
      if (!row) return
      // A button shown or hidden inside the row changes how far it scrolls, so each thing in it is watched too.
      row.addEventListener('scroll', measure, { passive: true })
      onCleanup(() => row.removeEventListener('scroll', measure))
      if (typeof ResizeObserver === 'undefined') return
      const resizes = new ResizeObserver(measure)
      const observeAll = () => {
        resizes.disconnect()
        for (const el of [row, ...row.children]) resizes.observe(el)
      }
      const changes = new MutationObserver(() => {
        observeAll()
        measure()
      })
      observeAll()
      changes.observe(row, { childList: true })
      onCleanup(() => {
        resizes.disconnect()
        changes.disconnect()
      })
    },
    { immediate: true, flush: 'post' },
  )

  return readonly(position)
}

export function scrollCut({ scrolled, shown, whole }: ScrollPosition): ScrollCut {
  const start = scrolled > SLACK
  const end = scrolled + shown < whole - SLACK
  if (start && end) return 'both'
  return start ? 'start' : end ? 'end' : 'none'
}

/** 'none' until mounted. */
export function useScrollCut(target: Ref<HTMLElement | null | undefined>, axis: () => 'horizontal' | 'vertical' = () => 'horizontal'): Readonly<Ref<ScrollCut>> {
  const position = useScrollPosition(target, axis)
  return computed(() => scrollCut(position.value))
}
