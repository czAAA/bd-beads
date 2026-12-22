import { inject, provide, type InjectionKey } from 'vue'

export type SendBetaFeedback = (subject: string) => void

const betaFeedbackKey: InjectionKey<SendBetaFeedback> = Symbol('betaFeedback')

export function provideBetaFeedback(send: SendBetaFeedback) {
  provide(betaFeedbackKey, send)
}

/** Absent (mounted alone, the demo) means the chip's popover offers no Send feedback. */
export function useBetaFeedback(): SendBetaFeedback | undefined {
  return inject(betaFeedbackKey, undefined)
}
