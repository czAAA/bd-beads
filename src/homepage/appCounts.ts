import { offeredBeads, uniqueBy } from '../domain/beads'
import { formatList } from '../i18n/listFormat'
import type { Locale } from '../i18n/translations'
// The registry's own list of categories, not `STARTER_CATEGORIES`, which would bring every Starter's design to the Homepage.
import categories from '../data/starters/categories.json'

// Counted from the app, never typed, so a new catalog or Starter shows up.

/** `codes` is how many the brands hold together. */
export function catalogCounts(locale: Locale): { brands: string; codes: number } {
  const withCatalog = offeredBeads().filter((bead) => bead.formFactor.colorCatalog)
  const catalogs = [...new Set(withCatalog.map((bead) => bead.formFactor.colorCatalog!))]
  return {
    brands: formatList(locale, uniqueBy(withCatalog, (bead) => bead.brand.id).map((bead) => bead.brand.name)),
    codes: catalogs.reduce((sum, id) => sum + (__COLOR_CATALOG_CODES__[id] ?? 0), 0),
  }
}

/** In the gallery's order. */
export const STARTER_CATEGORY_IDS = categories.map(({ id }) => id)

export function starterCount(): number {
  return categories.reduce((sum, category) => sum + category.starters.length, 0)
}
