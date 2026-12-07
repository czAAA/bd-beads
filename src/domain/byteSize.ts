import { decimalSign } from './formatNumber'
import type { Locale } from './locale'

const UNITS = ['B', 'KB', 'MB', 'GB'] as const

/** A size in bytes as the library writes it (ProjectsLibrary card): base 1000, one decimal from KB up, a no-break space
 * before the unit: "940 B", "3.1 KB", "48.2 MB". */
export function formatByteSize(bytes: number, locale: Locale = 'en'): string {
  let value = Math.max(0, bytes)
  let unit = 0
  while (value >= 1000 && unit < UNITS.length - 1) {
    value /= 1000
    unit += 1
  }
  const number = unit === 0 ? String(Math.round(value)) : value.toFixed(1).replace('.', decimalSign(locale))
  return `${number} ${UNITS[unit]}`
}
