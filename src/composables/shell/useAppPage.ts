import { computed, ref, shallowRef } from 'vue'

export type AppPageId = 'editor' | 'convert-image' | 'library'

export type LibraryView = 'projects' | 'shelf' | 'deleted'

/** It may ask the person first. */
export type LeaveGuard = () => boolean | Promise<boolean>

/** A Menu action that leaves the page awaits `leave()` and knows nothing about which page it is on (ADR 0085); with
 * no guard, leaving is at once. */
export function useAppPage() {
  const page = ref<AppPageId>('editor')
  const guard = shallowRef<LeaveGuard>()

  function open(next: AppPageId) {
    page.value = next
  }

  /** Holds until the returned function is called; one page registers one. */
  function registerLeaveGuard(next: LeaveGuard): () => void {
    guard.value = next
    return () => {
      if (guard.value === next) guard.value = undefined
    }
  }

  /** True once the page has gone (or there was nothing to leave), false when the person stayed. */
  async function leave(): Promise<boolean> {
    if (page.value === 'editor') return true
    if (guard.value && !(await guard.value())) return false
    page.value = 'editor'
    return true
  }

  const guarded = computed(() => page.value !== 'editor' && !!guard.value)

  return { page, open, registerLeaveGuard, leave, guarded }
}

export type AppPage = ReturnType<typeof useAppPage>
