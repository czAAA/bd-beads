import { fillBlanks } from '../domain/fillBlanks'
import type { Locale, Translations } from './translations'

const MINUTE = 60_000
const UNITS: readonly (readonly [number, Intl.NumberFormatOptions['unit']])[] = [
  [365 * 24 * 60 * MINUTE, 'year'],
  [30 * 24 * 60 * MINUTE, 'month'],
  [7 * 24 * 60 * MINUTE, 'week'],
  [24 * 60 * MINUTE, 'day'],
  [60 * MINUTE, 'hour'],
  [MINUTE, 'minute'],
]

/** How long a span is, in the app's language and its largest whole unit, a minute at least: "3 days", for "edited {time}
 * ago" (ticket 1315). */
export function spanWords(span: number, locale: Locale): string {
  const [size, unit] = UNITS.find(([each]) => span >= each) ?? UNITS[UNITS.length - 1]!
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    unitDisplay: 'long',
  }).format(Math.max(1, Math.floor(span / size)))
}

/** A Project's "edited 3 days ago" from its last save (tickets 1315, 1319): a library row's and the storage nudge's. */
export function editedAgo(t: Translations, locale: Locale, savedAt: number, now = Date.now()): string {
  return fillBlanks(t.projects.editedAgo, { time: spanWords(Math.max(0, now - savedAt), locale) })
}
