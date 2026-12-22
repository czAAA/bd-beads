import { computed, ref, watch, type Ref } from 'vue'
import { beadColorFilterCounts, codeInOtherSizes, filterBeadColors, searchBeadColors } from '../../domain/beadColorFilter'
import type { Bead } from '../../domain/beads'
import { FINISHES, type ColorCatalog, type Finish } from '../../domain/colorCatalog'
import { fillBlanks } from '../../domain/fillBlanks'
import { brandColors, familyColorId } from '../../domain/palette'
import { colorName } from '../../i18n/colorName'
import { formatList } from '../../i18n/listFormat'
import { useI18n } from '../../i18n/useI18n'

/** The rows shown at most, the rest counted. */
export const SHOWN = 60

/** Family and Finish are there when the catalog knows them. */
type Findable = { code: string; family?: string; finish?: Finish }

/** `bead` is the one whose shop codes a search reads, `catalog` is for a code in other sizes, `startFinishes` is
 * what the filter opens with. */
export interface BeadColorFinderDeps<T extends Findable> {
  swatches: Ref<readonly T[]>
  bead: Ref<Pick<Bead, 'id' | 'brand' | 'formFactor' | 'size'> | undefined>
  catalog?: Ref<ColorCatalog | undefined>
  startFinishes?: readonly Finish[]
}

export function useBeadColorFinder<T extends Findable>({ swatches, bead, catalog, startFinishes = [] }: BeadColorFinderDeps<T>) {
  const { t, locale } = useI18n()
  const words = computed(() => t.value.palette.beadColors)
  const query = ref('')
  const filter = ref<{ families: string[]; finishes: Finish[] }>({ families: [], finishes: [...startFinishes] })

  // Replace Bead gives the list another catalog, whose families and Finishes are its own.
  watch(() => bead.value?.id, () => (filter.value = { families: [], finishes: [] }))

  const familyName = (family: string) => colorName(t.value, { id: familyColorId(family), hex: '' })

  const searched = computed(() => searchBeadColors(swatches.value, query.value, bead.value, familyName))
  const matches = computed(() => filterBeadColors(searched.value, filter.value))
  const shown = computed(() => matches.value.slice(0, SHOWN))
  const counts = computed(() => beadColorFilterCounts(searched.value, filter.value))

  const families = computed(() => {
    const present = new Map(swatches.value.flatMap((entry) => (entry.family ? [[familyColorId(entry.family), entry.family] as const] : [])))
    return brandColors(bead.value?.brand.id).flatMap((color) => {
      const family = present.get(color.id)
      return family ? [{ family, name: familyName(family), hex: color.hex, on: filter.value.families.includes(family), count: counts.value.families.get(family) ?? 0 }] : []
    })
  })
  const finishes = computed(() => {
    const present = new Set(swatches.value.map((entry) => entry.finish))
    return FINISHES.filter((finish) => present.has(finish)).map((finish) => ({ finish, name: words.value.finishes[finish], on: filter.value.finishes.includes(finish), count: counts.value.finishes.get(finish) ?? 0 }))
  })

  function toggled<V extends string>(list: V[], value: V): V[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
  }
  const filtersOnCount = computed(() => filter.value.families.length + filter.value.finishes.length)
  const filtersOn = computed(() => filtersOnCount.value > 0)

  const filterWords = computed(() => {
    const list = (items: string[]) => (items.length ? [formatList(locale.value, items, 'disjunction')] : [])
    return [
      ...list(finishes.value.filter((item) => item.on).map((item) => words.value.finishes[item.finish].toLocaleLowerCase(locale.value))),
      ...list(families.value.filter((item) => item.on).map((item) => familyName(item.family))),
    ].join(' ')
  })

  /** The code's other sizes, else what is on and typed. */
  const emptyText = computed(() => {
    const typed = query.value.trim()
    const elsewhere = typed && catalog?.value && bead.value ? codeInOtherSizes(catalog.value, typed, bead.value) : undefined
    if (elsewhere && bead.value) return fillBlanks(words.value.otherSizes, { code: elsewhere.code, sizes: formatList(locale.value, elsewhere.sizes), size: bead.value.size })
    if (filtersOn.value && typed) return fillBlanks(words.value.noMatchFiltered, { filters: filterWords.value, query: typed })
    if (filtersOn.value) return fillBlanks(words.value.noneFiltered, { filters: filterWords.value })
    return fillBlanks(words.value.noMatch, { query: typed })
  })

  return {
    query,
    familyName,
    matches,
    shown,
    families,
    finishes,
    filtersOnCount,
    filtersOn,
    /** Starts closed each time the list opens. */
    filtersOpen: ref(false),
    emptyText,
    toggleFamily: (family: string) => (filter.value = { ...filter.value, families: toggled(filter.value.families, family) }),
    toggleFinish: (finish: Finish) => (filter.value = { ...filter.value, finishes: toggled(filter.value.finishes, finish) }),
    clearFilters: () => (filter.value = { families: [], finishes: [] }),
  }
}
