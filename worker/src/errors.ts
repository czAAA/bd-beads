/** Stable codes the app translates; routes invent none of their own. Anything else a handler throws is a crash, left
 * to the platform (500, counted by the watchdog). */
type ApiErrorCode =
  | 'bad-request' // 400: a JSON body not shaped as the route takes it, or a field past its length
  | 'forbidden-origin' // 403: a changing request from another origin, or with none
  | 'access-required' // 403: dev only, no valid Cloudflare Access token for the host asked
  | 'turnstile-failed' // 403: a missing or rejected Turnstile token
  | 'not-found' // 404: no such route, or no such blob
  | 'length-required' // 411: an upload to R2 without Content-Length (R2 takes only a stream of known length)
  | 'too-large' // 413: the body is over its cap (`cap`, in bytes)
  | 'rate-limited' // 429: too many requests (`Retry-After`)
  | 'feedback-failed' // 502: GitHub did not take the Report; the app offers Copy report
  | 'feature-off' // 503: switched off by the maintainer (`feature`, `Retry-After`)
  | 'storage-full' // 507: the blobs database is past BLOBS_STORAGE_LIMIT_MB
  | 'signed-out' // 401: no session, an unknown one or one past its time

const STATUS: Record<ApiErrorCode, number> = {
  'bad-request': 400,
  'forbidden-origin': 403,
  'access-required': 403,
  'turnstile-failed': 403,
  'not-found': 404,
  'length-required': 411,
  'too-large': 413,
  'rate-limited': 429,
  'feedback-failed': 502,
  'feature-off': 503,
  'storage-full': 507,
  'signed-out': 401,
}

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly details: Record<string, string | number>
  /** Seconds. */
  readonly retryAfter?: number

  constructor(code: ApiErrorCode, details: Record<string, string | number> = {}, retryAfter?: number) {
    super(code)
    this.code = code
    this.details = details
    this.retryAfter = retryAfter
  }

  toResponse(): Response {
    const response = json({ error: this.code, ...this.details }, STATUS[this.code])
    if (this.retryAfter !== undefined) response.headers.set('Retry-After', String(this.retryAfter))
    return response
  }
}

/** No CORS headers: the API shares one origin with the app. `nosniff` here because the build's `_headers` reaches
 * only the static files. */
export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })
}
