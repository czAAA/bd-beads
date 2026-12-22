import type { Guard, RequestContext } from './api'
import { databaseSize } from './d1'
import { MB, numberVar } from './env'
import { ApiError } from './errors'
import { fetchWithin, logOutsideFailure } from './outside'

/** A header, because a JSON or binary body has no room for it. */
const TURNSTILE_HEADER = 'X-Turnstile-Token'

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/** Never on sync: a token is single-use. The token must be made on a page of the host the request came to and, where
 * the route names an `action`, by that form's widget. No verifier or no secret refuses too. */
export function turnstile(action?: string): Guard {
  return async (rc) => {
    const { request, env, url } = rc
    const token = request.headers.get(TURNSTILE_HEADER)
    if (!token || !env.TURNSTILE_SECRET_KEY) throw new ApiError('turnstile-failed')
    const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token })
    const ip = byIp(rc)
    if (ip) form.set('remoteip', ip)
    let success = false
    try {
      const response = await fetchWithin(SITEVERIFY_URL, { method: 'POST', body: form })
      const verdict = (await response.json()) as { success?: boolean; hostname?: string; action?: string }
      const forThisForm = action === undefined || verdict.action === action
      success = response.ok && verdict.success === true && verdict.hostname === url.hostname && forThisForm
    } catch (error) {
      logOutsideFailure('Turnstile (Cloudflare) could not be verified', error)
    }
    if (!success) throw new ApiError('turnstile-failed')
  }
}

/** At once by declared length, else as the streamed bytes pass it (body.ts). A cap that isn't a number (a dashboard
 * variable missing or mistyped) takes nothing: the safe reading. */
export function sizeCap(cap: (rc: RequestContext) => number): Guard {
  return (rc) => {
    const set = cap(rc)
    const bytes = set >= 0 ? set : 0
    rc.bodyCap = bytes
    const declared = Number(rc.request.headers.get('Content-Length') ?? Number.NaN)
    if (declared > bytes) throw new ApiError('too-large', { cap: bytes })
  }
}

/** Under D1's size limit, so deletes and View-link keepalive writes still fit. Only for routes that add to that
 * database; R2 has no such limit. */
export function blobStorageLimit(): Guard {
  return async ({ env }) => {
    const limit = numberVar(env, 'BLOBS_STORAGE_LIMIT_MB') * MB
    // The size is read just before the write, so one upload may end a little past the limit; the next is refused. A
    // limit that isn't a number refuses: the safe reading of a mistyped dashboard variable.
    if (!(await databaseSize(env.BLOBS_DB) <= limit)) throw new ApiError('storage-full')
  }
}

/** As Cloudflare saw it. */
function byIp(rc: RequestContext): string | null {
  return rc.request.headers.get('CF-Connecting-IP')
}

/** Declared under `ratelimits` in `wrangler.jsonc`. */
export interface RateLimitRule {
  binding: string
  /** The binding's period, sent back as `Retry-After`. */
  periodSeconds: 10 | 60
}

/** Counted at the edge with no D1 write. A keyless request shares one bucket. With no binding every request passes. */
export function rateLimit(rule: RateLimitRule, key: (rc: RequestContext) => string | null = byIp): Guard {
  return async (rc) => {
    const binding = (rc.env as unknown as Record<string, RateLimit | undefined>)[rule.binding]
    if (!binding) return
    const { success } = await binding.limit({ key: key(rc) ?? 'unknown' })
    if (!success) throw new ApiError('rate-limited', {}, rule.periodSeconds)
  }
}
