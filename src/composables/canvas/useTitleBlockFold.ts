import { hasInjectionContext, inject, provide, readonly, ref, type InjectionKey } from 'vue'

/** One per shell, so the Homepage's demo folds its own and not the editor's. */
function createTitleBlockFold() {
  const folded = ref(false)
  return {
    folded: readonly(folded),
    fold: () => (folded.value = true),
    unfold: () => (folded.value = false),
  }
}

type TitleBlockFold = ReturnType<typeof createTitleBlockFold>

const foldKey: InjectionKey<TitleBlockFold> = Symbol('titleBlockFold')
/** Outside any shell (a margin sheet mounted on its own in a test). */
const pageFold = createTitleBlockFold()

export function provideTitleBlockFold(): void {
  provide(foldKey, createTitleBlockFold())
}

/** For the session only, unlike the Switch that hides the title block with the name, which the device remembers. */
export function useTitleBlockFold(): TitleBlockFold {
  return (hasInjectionContext() ? inject(foldKey, undefined) : undefined) ?? pageFold
}
