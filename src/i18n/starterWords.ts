import { plural } from './plural'
import type { Locale, Translations } from './translations'
import type { Bead } from '../domain/beads'
import { pieceFaceOf } from '../domain/pieceFaces'
import { designSizes, starterBeadCount, starterCountsBack, type Starter, type StarterChoice, type StarterSize, type StarterSizes } from '../domain/starters'

/** A Starter's name: a Shape's, whose id is its Frame shape's, its shape's name; an Earring's, Ring's or Band's its own
 * (tickets 0596, 0597, 0633). */
export function starterName(t: Translations, starter: Starter): string {
  if (starter.shape && starter.id === starter.shape) return t.frame.shapes[starter.shape]
  return t.starters.options[starter.id] ?? starter.id
}

/** One size in words, as a caption or the note names it ("10 rounds", "7 wide", "eu 54"): a Ring size in whole EU. */
function sizeWords(t: Translations, locale: Locale, { id }: StarterSize, value: number): string {
  return plural(locale, Math.round(value), t.starters.sizes[id])
}

/** The sizes a Starter is set to in words, as a card's caption names them ("10 rounds", "7 wide · eu 54"; tickets 0596,
 * 0597): its defaults unless others are given. */
export function starterSizeWords(t: Translations, locale: Locale, starter: Starter, sizes: StarterSizes = designSizes(starter)): string {
  return starter.sizes
    .filter((size) => size.caption !== false)
    .map((size) => sizeWords(t, locale, size, sizes[size.id] ?? size.default))
    .join(' · ')
}

/** A Starter's bead count for a choice on a Bead: "165 beads", a pair's "87 beads each", a Kaleidocycle's "810 beads a
 * face" (ticket 0876), a Star's "245 beads, front and back" (ticket 0875), and "≈ 252 beads" for a Ring or Band, whose
 * length is worked out from the Bead, so its count is an estimate (StarterGallery card). */
export function starterCountWords(t: Translations, locale: Locale, starter: Starter, choice: StarterChoice, bead: Bead): string {
  const count = starterBeadCount(starter, choice, bead)
  if (starter.pair) return plural(locale, count, t.starters.beadsEach)
  if (pieceFaceOf(starter.shape)) return plural(locale, count, t.starters.beadsFace)
  if (starterCountsBack(starter, choice)) return plural(locale, count, t.starters.beadsFrontBack)
  const beads = plural(locale, count, t.starters.beads)
  return starter.measure === 'frame' ? beads : `≈ ${beads}`
}

/** The crumb at a gallery level's right: "starter", then "starter · shapes" under a category. */
export function starterCrumb(t: Translations, locale: Locale, category?: string): string {
  return [t.starters.title, category].filter(Boolean).map((word) => word!.toLocaleLowerCase(locale)).join(' · ')
}
