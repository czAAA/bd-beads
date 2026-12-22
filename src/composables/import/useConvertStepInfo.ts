import { watch, type Ref } from 'vue'
import type { ConvertImageWizard } from './useConvertImageWizard'
import type { ConvertStep } from './useConvertSteps'
import type { FlowDeps } from '../shell/flowDeps'

/** A step's Step info as it is asked (ticket 1388): the step, whether its grid is the Canvas's, and whether it opened by
 * itself (it then offers "Don't show again"). */
export interface StepInfoAsked {
  step: ConvertStep
  onCanvas: boolean
  auto: boolean
}

/** The converter page's Step info: what is asked, the Step info button's open, and the close that reads the tick. */
export interface ConvertStepInfo {
  asked: Readonly<Ref<StepInfoAsked | undefined>>
  open: () => void
  close: (dontShowAgain: boolean) => void
}

export interface ConvertStepInfoDeps extends Pick<FlowDeps, 'dialogs'> {
  /** The converter run showing, if any: each is one run. */
  session: Readonly<Ref<ConvertImageWizard | undefined>>
  /** "Don't show again" ticked on Grid's Step info, kept on the device: it no longer opens by itself. */
  gridStepInfoOff: Ref<boolean>
}

/** Each converter step's Step info (ticket 1388; ConvertImage card, Step info), opened through the dialog registry: from
 * its Step info button, or Grid's by itself the first time a run enters Grid, straight in with its panel. Never by itself
 * on the Canvas, whose grid is set, nor once "Don't show again" is ticked; Back and Next in a run don't bring it back. */
export function useConvertStepInfo({ dialogs, session, gridStepInfoOff }: ConvertStepInfoDeps): ConvertStepInfo {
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
  // A run that ends takes its Step info with it.
  watch(session, () => (asked.value = undefined), { flush: 'sync' })

  return {
    asked,
    open() {
      const wizard = session.value
      if (wizard) asked.value = { step: wizard.step.value, onCanvas: wizard.onCanvasGrid.value, auto: false }
    },
    close(dontShowAgain) {
      if (asked.value?.auto && dontShowAgain) gridStepInfoOff.value = true
      asked.value = undefined
    },
  }
}
