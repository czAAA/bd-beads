import type { Guard, RequestContext } from './api'
import { databaseSize } from './d1'
import { MB, numberVar } from './env'
import { ApiError } from './errors'
import { fetchWithin, logOutsideFailure } from './outside'

/** The header the app sends its Turnstile token in; a JSON or binary body has no room for it. */
const TURNSTILE_HEADER = 'X-Turnstile-Token'

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/** Refuses `403 turnstile-failed` unless the request carries a Turnstile token Cloudflare confirms (spec 385: sign-up,
 * sign-in, View link, never sync: a token is single-use), made on a page of the host the request came to (ticket 1024)
 * and, where the route names an `action`, for that form's widget (ticket 0078). No verifier or no secret refuses too. */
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

/** Refuses `413 too-large` (and the cap) a body over `cap` bytes: at once by declared length, else as the streamed
 * bytes pass it (`readBody` and the stores, body.ts). `cap` may depend on the request (the owner's plan). A cap that
 * isn't a number (a dashboard variable missing or mistyped) takes nothing: the safe reading. */
export function sizeCap(cap: (rc: RequestContext) => number): Guard {
  return (rc) => {
    const set = cap(rc)
    const bytes = set >= 0 ? set : 0
    rc.bodyCap = bytes
    const declared = Number(rc.request.headers.get('Content-Length') ?? Number.NaN)
    if (declared > bytes) throw new ApiError('too-large', { cap: bytes })
  }
}

/** Refuses `507 storage-full` uploads to the blobs database past `BLOBS_STORAGE_LIMIT_MB`, under D1's size limit, so
 * deletes and View-link keepalive writes still fit (spec 385). Only on routes that add to that database; R2 has no
 * such limit. */
export function blobStorageLimit(): Guard {
  return async ({ env }) => {
    const limit = numberVar(env, 'BLOBS_STORAGE_LIMIT_MB') * MB
    // The size is read just before the write, so one upload may end a little past the limit; the next is refused. A
    // limit that isn't a number refuses: the safe reading of a mistyped dashboard variable.
    if (!(await databaseSize(env.BLOBS_DB) <= limit)) throw new ApiError('storage-full')
  }
}

/** The caller's address, as Cloudflare saw it; the per-IP key. */
function byIp(rc: RequestContext): string | null {
  return rc.request.headers.get('CF-Connecting-IP')
}

/** One of the Worker's Rate Limiting bindings, declared under `ratelimits` in `wrangler.jsonc` by the feature
 * ticket. */
export interface RateLimitRule {
  /** The binding's name in `wrangler.jsonc`. */
  binding: string
  /** The binding's period, 10 or 60 seconds, sent back as `Retry-After`. */
  periodSeconds: 10 | 60
}

/** Refuses `429 rate-limited` (and `Retry-After`) past `rule`'s binding, counted at the edge with no D1 write. `key`
 * is the address by default, or an account id; a keyless request shares one bucket. With no binding (step A2)
 * every request passes and per-IP limits wait for the domain's WAF rule (spec 385, ticket 391). */
export function rateLimit(rule: RateLimitRule, key: (rc: RequestContext) => string | null = byIp): Guard {
  return async (rc) => {
    const binding = (rc.env as unknown as Record<string, RateLimit | undefined>)[rule.binding]
    if (!binding) return
    const { success } = await binding.limit({ key: key(rc) ?? 'unknown' })
    if (!success) throw new ApiError('rate-limited', {}, rule.periodSeconds)
  }
}
