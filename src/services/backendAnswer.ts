// What the app reads off the backend's answers the same way for every feature that asks it (spec 385's API contract;
// the Feedback sheet, signing in): whether there is internet at all, and the wait an answer asks for.

/** Whether the browser says there is no internet. */
export const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false

/** The seconds an answer's `Retry-After` asks to wait; undefined when it names none. */
export function retryAfterSeconds(response: Response): number | undefined {
  const seconds = Number(response.headers.get('Retry-After'))
  return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined
}

/** How long a request to the backend waits for its answer before it is given up on (ticket 1228). */
const ANSWER_LIMIT_MS = 10_000

/** Thrown by `withinLimit` when the backend gave no answer in time; the caller's catch treats it as a backend that
 * can't be reached, and may tell it apart (Delete account, whose request may still have reached the backend). */
export class NoAnswerInTime extends Error {
  constructor() {
    super('The backend gave no answer in time')
  }
}

/** Runs one request, reading its answer included, and gives up on it after `ANSWER_LIMIT_MS`: the request is aborted
 * and this rejects with `NoAnswerInTime`. The one limit every account request goes through. */
export function withinLimit<T>(request: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController()
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      // Settled first, so the abort's own failure inside `request` can't be what this reports.
      reject(new NoAnswerInTime())
      controller.abort()
    }, ANSWER_LIMIT_MS)
    request(controller.signal).then(resolve, reject).finally(() => clearTimeout(timer))
  })
}
