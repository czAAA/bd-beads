import { proxyRefs, watch, type Ref } from 'vue'
import type { ConvertImageWizard } from './useConvertImageWizard'
import type { ConvertStep } from './useConvertSteps'
import type { FlowDeps } from '../shell/flowDeps'

/** Opened by itself, it offers "Don't show again". */
export interface StepInfoAsked {
  step: ConvertStep
  onCanvas: boolean
  auto: boolean
}

/** Its refs read without `.value`, as the flow it comes in is handed (`handFlows`). */
export type ConvertStepInfo = ReturnType<typeof useConvertStepInfo>

export interface ConvertStepInfoDeps extends Pick<FlowDeps, 'dialogs'> {
  /** Each converter run is a session of its own. */
  session: Readonly<Ref<ConvertImageWizard | undefined>>
  /** "Don't show again" ticked on Grid's Step info: it no longer opens by itself. */
  gridStepInfoOff: Ref<boolean>
}

/** Grid's opens by itself the first time a run enters Grid, straight in with its panel, but never on the Canvas,
 * whose grid is set. Back and Next in a run don't bring it back. */
export function useConvertStepInfo({ dialogs, session, gridStepInfoOff }: ConvertStepInfoDeps) {
  const asked = dialogs.question<StepInfoAsked>('convert-step-info')
  /** The run that has shown Grid's by itself. */
  let shownIn: ConvertImageWizard | undefined

  watch(
    () => session.value?.step.value,
    (step) => {
      const wizard = session.value
      if (step !== 'grid' || !wizard || shownIn === wizard || wizard.onCanvasGrid.value || gridStepInfoOff.value) return
      shownIn = wizard
      asked.value = { step, onCanvas: false, auto: true }
    },
    { flush: 'sync' },
  )
  watch(session, () => (asked.value = undefined), { flush: 'sync' })

  return proxyRefs({
    asked,
    open() {
      const wizard = session.value
      if (wizard) asked.value = { step: wizard.step.value, onCanvas: wizard.onCanvasGrid.value, auto: false }
    },
    close(dontShowAgain: boolean) {
      if (asked.value?.auto && dontShowAgain) gridStepInfoOff.value = true
      asked.value = undefined
    },
  })
}
