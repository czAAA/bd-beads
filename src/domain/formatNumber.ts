import type { Locale } from './locale'

const formats = new Map<string, Intl.NumberFormat>()

// Chromium ships no Belarusian number data and would write Belarusian as English ("0.5", "1,200"); Russian writes
// numbers the same way, so it stands in.
const NUMBER_FALLBACK: Partial<Record<Locale, Locale>> = { be: 'ru' }

function numberLocales(locale: Locale): Locale[] {
  const fallback = NUMBER_FALLBACK[locale]
  return fallback ? [locale, fallback] : [locale]
}

function numberFormat(locale: Locale, fractionDigits: number): Intl.NumberFormat {
  const key = `${locale}:${fractionDigits}`
  let found = formats.get(key)
  if (!found) {
    // 'always' groups four-digit numbers too (Spanish and Polish would leave 1200 bare), so "1 200" reads the same
    // everywhere. The TypeScript lib types useGrouping as a boolean only; 'always' is valid in every supported browser.
    const useGrouping = 'always' as unknown as boolean
    found = new Intl.NumberFormat(numberLocales(locale), {
      useGrouping,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    })
    formats.set(key, found)
  }
  return found
}

// A no-break space in English (the `writing.md` house rule), `Intl`'s own sign elsewhere.
export function groupThousands(value: number, locale: Locale = 'en'): string {
  return numberFormat(locale, 0)
    // `+ 0` turns -0 (from truncating -0.5) into 0, so it never prints as "-0".
    .formatToParts(Math.trunc(value) + 0)
    .map((part) => (part.type === 'group' && locale === 'en' ? ' ' : part.value))
    .join('')
}

export function decimalSign(locale: Locale): string {
  return numberFormat(locale, 1).formatToParts(1.5).find((part) => part.type === 'decimal')?.value ?? '.'
}

/** No trailing zero: "9,6", "10". */
export function atMostOneDecimal(value: number, locale: Locale = 'en'): string {
  return new Intl.NumberFormat(numberLocales(locale), { maximumFractionDigits: 1 }).format(value)
}

/** "31" for 31 771 024, "2,5" for 2 512 000 in Russian; cut down, never rounded up, with one decimal under ten
 * million. */
export function inMillions(value: number, locale: Locale = 'en'): string {
  const TENTH_OF_A_MILLION = 100_000
  const WHOLE_FROM_TENTHS = 100
  const tenths = Math.floor(value / TENTH_OF_A_MILLION)
  const shown = tenths >= WHOLE_FROM_TENTHS ? Math.floor(tenths / 10) : tenths / 10
  return Number.isInteger(shown) ? groupThousands(shown, locale) : numberFormat(locale, 1).format(shown)
}
