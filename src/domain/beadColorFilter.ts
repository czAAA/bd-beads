import { makerCodeOf } from './beadCodeSearch'
import type { Bead } from './beads'
import type { CatalogSwatch } from './beadSwatch'
import { catalogEntry, type ColorCatalog, type Finish } from './colorCatalog'

/** An empty row is off and keeps every code. */
export interface BeadColorFilter {
  families: readonly string[]
  finishes: readonly Finish[]
}

type Searched = Pick<CatalogSwatch, 'code'> & { family?: string }

/** Finds, in this order and each in catalog order: the code `typed` names as a shop writes it, the codes that is a
 * prefix of, the codes the raw text is a part of, then those whose family name contains it. */
export function searchBeadColors<T extends Searched>(
  swatches: readonly T[],
  typed: string,
  bead: Pick<Bead, 'formFactor' | 'size'> | undefined,
  familyName: (family: string) => string,
): T[] {
  const needle = typed.trim().toLowerCase()
  if (!needle) return [...swatches]
  const code = bead && makerCodeOf(typed, bead)
  const groups: T[][] = [[], [], [], []]
  for (const entry of swatches) {
    const group =
      code && entry.code === code ? 0
      : code && entry.code.startsWith(code) ? 1
      : entry.code.toLowerCase().includes(needle) ? 2
      : entry.family !== undefined && familyName(entry.family).toLowerCase().includes(needle) ? 3
      : undefined
    if (group !== undefined) groups[group]!.push(entry)
  }
  return groups.flat()
}

type Filtered = { family?: string; finish?: Finish }

const passes = (entry: Filtered, filter: BeadColorFilter) =>
  (filter.families.length === 0 || (entry.family !== undefined && filter.families.includes(entry.family))) &&
  (filter.finishes.length === 0 || (entry.finish !== undefined && filter.finishes.includes(entry.finish)))

/** Any on family in any on Finish. */
export function filterBeadColors<T extends Filtered>(swatches: readonly T[], filter: BeadColorFilter): T[] {
  return swatches.filter((entry) => passes(entry, filter))
}

/** Each value counts the rows given everything else that is on, so its own row's other values do not narrow it. A
 * value absent from the maps has none. */
export function beadColorFilterCounts(swatches: readonly Filtered[], filter: BeadColorFilter): { families: Map<string, number>; finishes: Map<Finish, number> } {
  const families = new Map<string, number>()
  const finishes = new Map<Finish, number>()
  for (const entry of swatches) {
    const { family, finish } = entry
    if (family !== undefined && passes(entry, { families: [], finishes: filter.finishes })) families.set(family, (families.get(family) ?? 0) + 1)
    if (finish !== undefined && passes(entry, { families: filter.families, finishes: [] })) finishes.set(finish, (finishes.get(finish) ?? 0) + 1)
  }
  return { families, finishes }
}

/** For the empty state's size sentence: the normalized code, else the text less a `#`, dashes, spaces and leading
 * zeros (`DB-0433` on a Delica 15/0, whose own prefix is `DBS`). */
export function codeInOtherSizes(catalog: ColorCatalog, typed: string, bead: Pick<Bead, 'formFactor' | 'size'>): { code: string; sizes: string[] } | undefined {
  const code = makerCodeOf(typed, bead) ?? typed.trim().toUpperCase().replace(/^#|[-\s]/g, '').replace(/^([A-Z]*)0+(?=\d)/, '$1')
  const sizes = catalogEntry(catalog, code)?.sizes
  return sizes && !sizes.includes(bead.size) ? { code, sizes } : undefined
}
