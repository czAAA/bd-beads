import { onScopeDispose } from 'vue'

/** Asked at the moment a reload or closing the tab starts. */
export type UnloadReason = () => boolean

/** One listener for the whole page, whatever the number of reasons registered with `askWhile`. */
export function useUnloadGuard() {
  const reasons = new Set<UnloadReason>()

  function onBeforeUnload(event: BeforeUnloadEvent) {
    if (![...reasons].some((reason) => reason())) return
    event.preventDefault()
    // Older Safari and Chrome ask only when the event's returnValue is set as well.
    event.returnValue = ''
  }

  window.addEventListener('beforeunload', onBeforeUnload)
  onScopeDispose(() => window.removeEventListener('beforeunload', onBeforeUnload))

  /** Until the returned function is called. */
  function askWhile(reason: UnloadReason): () => void {
    reasons.add(reason)
    return () => reasons.delete(reason)
  }

  return { askWhile }
}
