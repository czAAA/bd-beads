export const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false

export function retryAfterSeconds(response: Response): number | undefined {
  const seconds = Number(response.headers.get('Retry-After'))
  return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined
}

const ANSWER_LIMIT_MS = 10_000

/** Told apart from a backend that can't be reached because the request may still have got there (Delete account). */
export class NoAnswerInTime extends Error {
  constructor() {
    super('The backend gave no answer in time')
  }
}

/** Covers reading the answer too, not only the headers. */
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
