// The app builds a ping here and the Worker checks a body against it here, so the two can't drift. Every field is one
// of a fixed set, and nothing says who opened the app (ADR 0102).

/** Buckets, never a count of days, so a ping says no more than "came back soon". */
const SINCE_BUCKETS = ['1', '2-7', '8-30', '31+'] as const
type SinceBucket = (typeof SINCE_BUCKETS)[number]

/** A first open has no `since`, every later one has. */
export interface OpenPing {
  first: boolean
  since?: SinceBucket
  installed: boolean
  version: string
}

/** At most four digits a part, so a made-up one can't make a long row. */
const VERSION = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/

export function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10)
}

const DAY_MS = 86_400_000

/** A day before the last one (the clock moved back) counts as one. @internal Its test walks each bucket's edges. */
export function sinceBucket(lastDay: string, today: string): SinceBucket {
  const days = Math.round((Date.parse(today) - Date.parse(lastDay)) / DAY_MS)
  if (!(days > 1)) return '1'
  if (days <= 7) return '2-7'
  if (days <= 30) return '8-30'
  return '31+'
}

export function isUtcDay(raw: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw))
}

/** Null when this device already sent one today. */
export function openPing(lastDay: string | null, today: string, installed: boolean, version: string): OpenPing | null {
  if (lastDay === today) return null
  if (lastDay === null) return { first: true, installed, version }
  return { first: false, since: sinceBucket(lastDay, today), installed, version }
}

/** Null for an unknown field, a value outside its set, `since` given with `first` or missing without it. */
export function parseOpenPing(body: unknown): OpenPing | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return null
  const { first, since, installed, version, ...rest } = body as Record<string, unknown>
  if (Object.keys(rest).length > 0) return null
  if (typeof first !== 'boolean' || typeof installed !== 'boolean') return null
  if (typeof version !== 'string' || !VERSION.test(version)) return null
  if (first) return since === undefined ? { first, installed, version } : null
  if (!SINCE_BUCKETS.includes(since as SinceBucket)) return null
  return { first, since: since as SinceBucket, installed, version }
}
