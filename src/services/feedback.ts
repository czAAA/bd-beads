import type { Report, ReportSent } from '../domain/feedbackReport'
import type { ScreenshotPick } from '../domain/shrinkScreenshot'
import { offline, retryAfterSeconds } from './backendAnswer'
import { shrinkScreenshot } from './screenshot'
import { verify, type Verification } from './turnstile'

/** `FEEDBACK_RATE`'s period in the Worker. */
const DEFAULT_RETRY_SECONDS = 60

export interface FeedbackService {
  verify: (container: HTMLElement) => Verification
  send: (report: Report, verification: Verification) => Promise<ReportSent>
  /** False when the browser refuses. */
  copy: (text: string) => Promise<boolean>
  shrink: (file: File) => Promise<ScreenshotPick>
}

/** @internal Its test reads each answer without a network. */
export async function reportOutcome(response: Response): Promise<ReportSent> {
  if (response.ok) {
    // An answer without the field, or one that can't be read, lost nothing we know of.
    const body = (await response.json().catch(() => undefined)) as { screenshotStored?: boolean } | undefined
    return body?.screenshotStored === false ? { sent: true, screenshotLost: true } : { sent: true }
  }
  const wait = retryAfterSeconds(response)
  if (response.status === 429) return { sent: false, reason: 'rate-limited', retryAfterSeconds: wait ?? DEFAULT_RETRY_SECONDS }
  if (response.status === 503) {
    const body = (await response.json().catch(() => undefined)) as { error?: string } | undefined
    if (body?.error === 'feature-off' && wait) return { sent: false, reason: 'off', retryAfterSeconds: wait }
  }
  return { sent: false, reason: 'failed' }
}

async function send(report: Report, verification: Verification): Promise<ReportSent> {
  if (offline()) return { sent: false, reason: 'offline' }
  try {
    const token = await verification.token()
    const response = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Turnstile-Token': token },
      body: JSON.stringify(report),
    })
    return await reportOutcome(response)
  } catch {
    return { sent: false, reason: offline() ? 'offline' : 'failed' }
  }
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export const browserFeedback: FeedbackService = { verify: (container) => verify(container), send, copy, shrink: shrinkScreenshot }
