import { nextTick, watch, type Ref } from 'vue'
import { useMediaQuery } from './useMediaQuery'

/** The least scroll it takes. The part's own `scroll-margin-top` keeps it clear of what is pinned at the pane's top. */
export function useRevealWhenOpen(target: Ref<HTMLElement | undefined>, isOpen: () => boolean): void {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  watch(isOpen, async (open) => {
    if (!open) return
    await nextTick()
    target.value?.scrollIntoView?.({ block: 'nearest', behavior: reducedMotion.value ? 'auto' : 'smooth' })
  })
}
