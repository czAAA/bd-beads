import type { Locale } from './translations'

/** The ways the library writes a date (ticket 1333), each in the app's language. */
const STYLES = {
  /** "Dec 7, 2026": a row's details, a sealed Project's dates, the picked day's chip. */
  date: { day: 'numeric', month: 'short', year: 'numeric' },
  /** "Dec 7": a row's "saved Dec 7". */
  shortDate: { day: 'numeric', month: 'short' },
  /** "Mon, Dec 7, 2026": a day's bead on the Activity map. */
  weekdayDate: { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' },
  /** "Dec" and "Mon": the Activity map's month and weekday labels. */
  month: { month: 'short' },
  weekday: { weekday: 'short' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>

export type DateStyle = keyof typeof STYLES

const made = new Map<string, Intl.DateTimeFormat>()

/** A date written in one of the library's styles and the app's language (ticket 1333): the one place the library's
 * date formats are made, each made once per language. */
export function formatDate(locale: Locale, style: DateStyle, at: Date | number): string {
  const key = `${locale}:${style}`
  let format = made.get(key)
  if (!format) made.set(key, (format = new Intl.DateTimeFormat(locale, STYLES[style])))
  return format.format(at)
}
