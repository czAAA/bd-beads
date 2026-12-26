import { groupThousands } from '../domain/formatNumber'
import type { Locale } from './translations'

/** "1 100 · ≈ 5.5 g", a folded Beads needed's own line. */
export function beadTotal(locale: Locale, count: number, weight?: string): string {
  return `${groupThousands(count, locale)}${weight ? ` · ≈ ${weight}` : ''}`
}
