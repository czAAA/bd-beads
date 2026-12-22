import { ref } from 'vue'
import type { UpdateSummary } from '../../domain/waitingBuild'

export type MessageTone = 'success' | 'info' | 'warning' | 'danger'

/** With `href` it is a link to that page instead, which runs `run` as it leaves. */
export interface ToastAction {
  label: string
  run: () => void
  href?: string
}

export interface Toast {
  /** Showing a toast of the same id again replaces it (and starts its clock over) rather than stacking a copy. */
  id: string
  text: string
  tone: MessageTone
  action?: ToastAction
  secondAction?: ToastAction
  /** Stays until closed or answered (a prompt, not a result). */
  persistent?: boolean
  update?: UpdateSummary
  /** Bumped on every show, so a replaced toast is a new one to Vue and its clock starts over. */
  stamp: number
}

// Newest last, one per id. How long each stays is ToastRegion.vue's business.
export function useToasts() {
  const toasts = ref<Toast[]>([])
  let stamp = 0

  function dismiss(id: string) {
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
  }

  function show(
    id: string,
    text: string,
    tone: MessageTone = 'success',
    action?: Toast['action'],
    options: { persistent?: boolean; secondAction?: ToastAction; update?: UpdateSummary } = {},
  ) {
    const { persistent, secondAction, update } = options
    toasts.value = [...toasts.value.filter((toast) => toast.id !== id), { id, text, tone, action, secondAction, persistent, update, stamp: ++stamp }]
  }

  return { toasts, show, dismiss }
}

export type ShowToast = ReturnType<typeof useToasts>['show']
