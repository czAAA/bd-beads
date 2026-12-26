import { plural } from './plural'
import type { Locale, Translations } from './translations'

/** "54 beads · ≈ 0.3 g", the weight left out for a Bead of unknown weight. */
export function beadFacts(locale: Locale, words: Translations, count: number, weight?: string): string {
  const beads = plural(locale, count, words.projects.beads)
  return weight ? `${beads} · ≈ ${weight}` : beads
}

/** "E · 42 Opaque Yellow", "?" for a color with no Swatch letter, as the Word chart does. */
export function beadTitle(letter: string | undefined, color: string): string {
  return `${letter ?? '?'} · ${color}`
}
