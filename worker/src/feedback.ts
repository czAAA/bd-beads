import {
  parseReport,
  reportIssue,
  SCREENSHOT_MAX_BYTES,
  screenshotTypeOf,
  type ReportScreenshot,
  type ScreenshotLink,
  type ScreenshotType,
} from '../../src/domain/feedbackReport'
import type { Route } from './api'
import { readJson } from './body'
import { ApiError, json } from './errors'
import { FEATURE_OFF_RETRY_SECONDS } from './features'
import { countLostScreenshot, takeReport } from './feedbackDay'
import { rateLimit, sizeCap, turnstile } from './guards'
import { fetchWithin, logOutsideFailure } from './outside'

/** Not a tuning knob: a valid Report is about 7,000 characters plus one screenshot as base64 (about 410 KB), so this
 * only keeps a flood's body out of memory. */
const FEEDBACK_BODY_CAP_BYTES = 512 * 1024

const EXTENSION = { 'image/jpeg': 'jpg', 'image/webp': 'webp' } as const

/** Checked by the bytes, never by the type the app declared. */
function checkScreenshot(screenshot: ReportScreenshot): ScreenshotType {
  // The base64 string is bounded by the body cap; its decoded size is checked before it is decoded.
  const padding = screenshot.data.endsWith('==') ? 2 : screenshot.data.endsWith('=') ? 1 : 0
  if ((screenshot.data.length * 3) / 4 - padding > SCREENSHOT_MAX_BYTES) {
    throw new ApiError('too-large', { cap: SCREENSHOT_MAX_BYTES })
  }
  let bytes: Uint8Array
  try {
    bytes = Uint8Array.from(atob(screenshot.data), (char) => char.charCodeAt(0))
  } catch {
    throw new ApiError('bad-request')
  }
  if (bytes.length > SCREENSHOT_MAX_BYTES) throw new ApiError('too-large', { cap: SCREENSHOT_MAX_BYTES })
  const type = screenshotTypeOf(bytes)
  if (type === null) throw new ApiError('bad-request')
  return type
}

function githubHeaders(env: { GITHUB_TOKEN?: string; WORKER_NAME: string }): Record<string, string> {
  return {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
    // GitHub refuses a request without one.
    'User-Agent': `bd-beads-${env.WORKER_NAME}`,
  }
}

/** A random name nobody can guess. A failure is logged and the Report is posted without the screenshot. */
async function storeScreenshot(
  env: { GITHUB_TOKEN?: string; FEEDBACK_REPO?: string; WORKER_NAME: string },
  screenshot: { data: string; type: ScreenshotType },
): Promise<ScreenshotLink> {
  const path = `feedback/${crypto.randomUUID()}.${EXTENSION[screenshot.type]}`
  const base = `https://github.com/${env.FEEDBACK_REPO}/`
  try {
    const response = await fetchWithin(`https://api.github.com/repos/${env.FEEDBACK_REPO}/contents/${path}`, {
      method: 'PUT',
      headers: githubHeaders(env),
      body: JSON.stringify({ message: `Screenshot for a Report (${env.WORKER_NAME})`, content: screenshot.data }),
    })
    if (response.status !== 201) {
      console.error(`feedback: screenshot github ${response.status}`)
      return {}
    }
    const url = ((await response.json()) as { content?: { html_url?: unknown } }).content?.html_url
    return typeof url === 'string' && url.startsWith(base) ? { url } : { url: `${base}blob/HEAD/${path}` }
  } catch (error) {
    logOutsideFailure('feedback: screenshot not stored', error)
    return {}
  }
}

/** The issue is built from the Report's fields, never from a client's title or labels (ADR 0081). */
export const feedbackRoute: Route = {
  method: 'POST',
  path: '/api/feedback',
  feature: 'feedback',
  // The per-address limit first, so a flood from one address never reaches the verifier; the overall one after
  // Turnstile, so made-up Reports can't shut everyone out.
  guards: [
    rateLimit({ binding: 'FEEDBACK_RATE', periodSeconds: 60 }),
    turnstile(),
    rateLimit({ binding: 'FEEDBACK_RATE_ALL', periodSeconds: 60 }, () => 'all'),
    sizeCap(() => FEEDBACK_BODY_CAP_BYTES),
  ],
  async handler(rc) {
    const report = parseReport(await readJson(rc))
    if (!report) throw new ApiError('bad-request')
    const { env } = rc
    // Checked before anything is posted or counted: a bad picture refuses the whole Report.
    const stored = report.screenshot && { data: report.screenshot.data, type: checkScreenshot(report.screenshot) }
    if (!env.GITHUB_TOKEN || !env.FEEDBACK_REPO) {
      console.error('feedback: no GITHUB_TOKEN or FEEDBACK_REPO')
      throw new ApiError('feedback-failed')
    }
    // Counted only for a Report that passed every guard and is shaped as one. Past the ceiling the answer is a
    // switched-off feature's, so the sheet keeps the text and offers Copy report.
    const now = new Date()
    if (!(await takeReport(env, now))) {
      console.error('feedback: past FEEDBACK_DAILY_LIMIT')
      throw new ApiError('feature-off', { feature: 'feedback' }, FEATURE_OFF_RETRY_SECONDS)
    }
    const link = stored && (await storeScreenshot(env, stored))
    const screenshotStored = link?.url !== undefined
    if (link && !screenshotStored) await countLostScreenshot(env, now)
    const issue = reportIssue(report, link)
    if (env.WORKER_NAME === 'dev') issue.labels.push('dev')
    let status: number
    try {
      const response = await fetchWithin(`https://api.github.com/repos/${env.FEEDBACK_REPO}/issues`, {
        method: 'POST',
        headers: githubHeaders(env),
        body: JSON.stringify(issue),
      })
      status = response.status
    } catch (error) {
      logOutsideFailure('feedback: github unreachable', error)
      throw new ApiError('feedback-failed')
    }
    if (status !== 201) {
      // `feedback: github 401` is an expired token: the runbook's weekly check says to renew it.
      console.error(`feedback: github ${status}`)
      throw new ApiError('feedback-failed')
    }
    return json(link ? { sent: true, screenshotStored } : { sent: true }, 201)
  },
}
