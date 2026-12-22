/** Every limit and warn level is a dashboard variable, so it may be missing, or a string: it goes through
 * `numberVar`. */
export interface Env {
  CORE: D1Database
  /** Ciphertext of View links and Free accounts. */
  BLOBS_DB: D1Database
  /** Pro's synced Projects only, so the one storage that bills grows only with paying customers. */
  BLOBS: R2Bucket
  /** The platform serves them itself and calls the Worker only for /api/*. */
  ASSETS: Fetcher

  WORKER_NAME: 'dev' | 'production'
  /** Google's callback and the allowed origins come from this, never the request's host: Google lists no
   * `workers.dev` redirect URI. */
  PUBLIC_ORIGIN?: string
  /** Dev only. Where `ACCESS_AUD` (each host's Audience tag) is set, every request needs a valid Access token
   * (access.ts). */
  ACCESS_TEAM_DOMAIN?: string
  ACCESS_AUD?: Record<string, string>
  /** The git commit, passed by the deploy workflow with `--var VERSION:<sha>`. */
  VERSION?: string
  /** Comma-separated; set by hand in the dashboard, never in `wrangler.jsonc`. */
  DISABLED_FEATURES?: string

  /** For watchdog/analytics.ts: the runtime can't tell its own account, script name, databases and bucket. */
  CF_ACCOUNT_ID?: string
  WORKER_SCRIPT?: string
  CORE_DATABASE_ID?: string
  BLOBS_DATABASE_ID?: string
  BLOBS_BUCKET_NAME?: string

  /** Public ids, not secrets. One of each serves both Workers and localhost. */
  GOOGLE_CLIENT_ID?: string
  TURNSTILE_SITE_KEY?: string

  /** `owner/name`: a private repo for Reports alone, for both Workers. */
  FEEDBACK_REPO?: string
  /** Per IP. */
  FEEDBACK_RATE?: RateLimit
  /** From every address together, at one Cloudflare location. */
  FEEDBACK_RATE_ALL?: RateLimit

  /** Per IP. */
  SIGN_IN_RATE?: RateLimit

  /** Per account. */
  SETTINGS_RATE?: RateLimit

  /** Per UTC day. */
  FEEDBACK_DAILY_LIMIT?: number | string

  /** Per IP, and from every address together at one Cloudflare location. */
  OPENS_RATE?: RateLimit
  OPENS_RATE_ALL?: RateLimit
  /** Per UTC day; past it nothing is written. */
  OPENS_DAILY_LIMIT?: number | string

  UPLOAD_CAP_D1_BYTES?: number | string
  UPLOAD_CAP_R2_MB?: number | string
  BLOBS_STORAGE_LIMIT_MB?: number | string

  WARN_API_REQUESTS?: number | string
  WARN_D1_ROWS_WRITTEN?: number | string
  WARN_BLOBS_DB_MB?: number | string
  WARN_CORE_DB_MB?: number | string
  WARN_R2_STORAGE_MB?: number | string
  WARN_WORKER_ERRORS?: number | string

  /** Secret (Cloudflare's dummy keys in tests). */
  TURNSTILE_SECRET_KEY?: string
  /** Secret: a read-only Account Analytics token. */
  CF_ANALYTICS_TOKEN?: string
  /** Secret: `watchdog-dev`'s or `watchdog-production`'s ping URL. */
  HEALTHCHECK_URL?: string
  /** Secret: a fine-grained token, Issues and Contents read and write on `FEEDBACK_REPO` only, renewed yearly. */
  GITHUB_TOKEN?: string
  /** Secret. */
  GOOGLE_CLIENT_SECRET?: string
}

export type NumberVar =
  | 'FEEDBACK_DAILY_LIMIT'
  | 'OPENS_DAILY_LIMIT'
  | 'UPLOAD_CAP_D1_BYTES'
  | 'UPLOAD_CAP_R2_MB'
  | 'BLOBS_STORAGE_LIMIT_MB'
  | 'WARN_API_REQUESTS'
  | 'WARN_D1_ROWS_WRITTEN'
  | 'WARN_BLOBS_DB_MB'
  | 'WARN_CORE_DB_MB'
  | 'WARN_R2_STORAGE_MB'
  | 'WARN_WORKER_ERRORS'

/** NaN when it is missing or not a number, which every caller treats as misconfigured. */
export function numberVar(env: Env, name: NumberVar): number {
  const value = env[name]
  if (typeof value === 'number') return value
  return value === undefined || value.trim() === '' ? Number.NaN : Number(value)
}

export const MB = 1024 * 1024
