import { gramsPerBead, type Bead } from '../domain/beads'
import { fillBlanks } from '../domain/fillBlanks'
import { decimalSign } from '../domain/formatNumber'
import type { Locale } from '../domain/locale'
import type { Translations } from './translations'

export function weightInfoWords(t: Translations, locale: Locale, bead: Pick<Bead, 'beadsPerKg'> | undefined): string | undefined {
  const grams = gramsPerBead(bead)
  return grams === undefined ? undefined : fillBlanks(t.quantities.weightInfo, { grams: String(grams).replace('.', decimalSign(locale)) })
}
