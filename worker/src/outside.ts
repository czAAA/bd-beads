/** The app gives up on the Worker after 10 seconds, so the Worker's own answer has to come before that: a constant
 * on purpose, not a dashboard variable that could be set past the app's. */
const OUTSIDE_CALL_LIMIT_MS = 5000

/** The answer's body included; the caller's catch treats the `TimeoutError` as the service being unreachable. */
export function fetchWithin(input: string, init: RequestInit = {}): Promise<Response> {
  return fetch(input, { ...init, signal: AbortSignal.timeout(OUTSIDE_CALL_LIMIT_MS) })
}

export function logOutsideFailure(message: string, error: unknown): void {
  const slow = error instanceof Error && error.name === 'TimeoutError'
  if (slow) console.error(`${message}: no answer in ${OUTSIDE_CALL_LIMIT_MS / 1000} s`)
  else console.error(message, error)
}
