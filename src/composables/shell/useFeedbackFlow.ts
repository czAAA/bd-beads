import { BUILD_TEXT } from '../../data/build'
import type { Report, ReportContext, ReportKind, ReportSent } from '../../domain/feedbackReport'
import type { Locale } from '../../domain/locale'
import { browserAndSystem } from '../../domain/userAgent'
import type { FeedbackService } from '../../services/feedback'
import type { Verification } from '../../services/turnstile'
import type { FlowDeps } from './flowDeps'

/** What an entry point already knows of a bead-color Report; the code, stored hex and Swatch letter are of the
 * swatch it was opened at. */
export interface FeedbackPrefill {
  brand?: string
  catalog?: string
  code?: string
  hex?: string
  swatchLetter?: string
  problem?: 'wrong' | 'missing'
  /** A general Report's starting message: the Beta chip's feature name. */
  message?: string
}

/** `context` is gathered as the sheet opened. */
export interface FeedbackRequest {
  kind: ReportKind
  prefill: FeedbackPrefill
  context: ReportContext
  email: string
}

/** The Homepage has its own registry and toasts. */
export interface FeedbackFlowDeps extends Pick<FlowDeps, 'messages' | 'locale' | 'showToast' | 'dialogs'> {
  feedback: FeedbackService
  /** What the sheet's Email starts as; none for a Guest. */
  accountEmail?: () => string | undefined
}

const PREFILL_CONTEXT = ['brand', 'catalog', 'code', 'hex', 'swatchLetter'] as const

/** Read as the sheet opens: never the Project or the device id. */
function baseContext(locale: Locale): ReportContext {
  return {
    appVersion: BUILD_TEXT,
    uiLanguage: locale,
    ...browserAndSystem(navigator.userAgent),
    viewport: `${window.innerWidth} × ${window.innerHeight}`,
  }
}

/** A failure keeps the sheet open, which shows why and offers Copy report. */
export function useFeedbackFlow(deps: FeedbackFlowDeps) {
  const request = deps.dialogs.question<FeedbackRequest>('feedback')

  function onOpenFeedback(kind: ReportKind, prefill: FeedbackPrefill = {}) {
    const extra = kind === 'bead-color' ? Object.fromEntries(PREFILL_CONTEXT.flatMap((key) => (prefill[key] ? [[key, prefill[key]]] : []))) : {}
    request.value = { kind, prefill, context: { ...baseContext(deps.locale()), ...extra }, email: deps.accountEmail?.() ?? '' }
  }

  function onCloseFeedback() {
    request.value = undefined
  }

  /** Rendered as the sheet opens, so the token is ready by Send. */
  let verification: Verification | undefined

  function verifyFeedback(container: HTMLElement): () => void {
    const started = deps.feedback.verify(container)
    verification = started
    return () => {
      started.dispose()
      if (verification === started) verification = undefined
    }
  }

  async function sendReport(report: Report): Promise<ReportSent> {
    if (!verification) return { sent: false, reason: 'failed' }
    const outcome = await deps.feedback.send(report, verification)
    if (outcome.sent) {
      onCloseFeedback()
      const words = deps.messages().feedback
      // The sheet closes for a lost screenshot too (ticket 1430): sending again would make a second issue.
      if (outcome.screenshotLost) deps.showToast('feedback-sent', words.sentWithoutScreenshot, 'warning')
      else deps.showToast('feedback-sent', words.sent)
    }
    return outcome
  }

  return {
    feedbackRequest: request,
    onOpenFeedback,
    onCloseFeedback,
    sendReport,
    verifyFeedback,
    copyReport: deps.feedback.copy,
    shrinkScreenshot: deps.feedback.shrink,
  }
}
