import { offeredBeads, uniqueBy } from '../../domain/beads'
import { fillBlanks } from '../../domain/fillBlanks'
import { MAX_IMAGE_COLORS } from '../../domain/imageConversion'
import { formatList } from '../../i18n/listFormat'
import type { InsideChapterId, InsideRowId, Locale, Translations } from '../../i18n/translations'
import type { IconName } from '../../components/ui/icons'

// The names the copy points at come from the app, never typed into it: the catalog brands and Convert image's most
// colors.

interface InsideItem<Id extends string = string> {
  id: Id
  icon: IconName
  name: string
  text: string
}

/** In the order the tour plays them. */
export const INSIDE_ROWS = [
  { id: 'canvas', icon: 'select' },
  { id: 'techniques', icon: 'grid' },
  { id: 'editing', icon: 'paint' },
  // The Radial toolbox has no icon of its own: the hand that holds the Canvas for it.
  { id: 'toolsAtPointer', icon: 'hand' },
  { id: 'mirror', icon: 'mirror' },
  { id: 'convert', icon: 'image' },
  { id: 'starters', icon: 'frame' },
  { id: 'reference', icon: 'reference-image' },
  { id: 'colors', icon: 'palette' },
  { id: 'letters', icon: 'pattern' },
  { id: 'rowProgress', icon: 'turn-row-direction' },
  { id: 'beadsNeeded', icon: 'bead' },
  { id: 'exports', icon: 'export' },
  { id: 'savedProjects', icon: 'library' },
] as const satisfies readonly { id: InsideRowId; icon: IconName }[]

/** Each chapter is a run of the tour's rows from `first` to the next chapter's. */
const INSIDE_CHAPTERS = [
  { id: 'draw', icon: 'paint', first: 'canvas' },
  { id: 'startFrom', icon: 'image', first: 'convert' },
  { id: 'beadColors', icon: 'palette', first: 'colors' },
  { id: 'weaveKeep', icon: 'turn-row-direction', first: 'rowProgress' },
] as const satisfies readonly { id: InsideChapterId; icon: IconName; first: InsideRowId }[]

/** Its rows' names are also one phrase, which describes it. */
export interface InsideChapter {
  id: InsideChapterId
  icon: IconName
  name: string
  rows: InsideItem<InsideRowId>[]
  describes: string
}

/** Joined as the language joins a list. */
function catalogBrands(locale: Locale): string {
  const withCatalog = offeredBeads().filter((bead) => bead.formFactor.colorCatalog)
  return formatList(locale, uniqueBy(withCatalog, (bead) => bead.brand.id).map((bead) => bead.brand.name))
}

function insideRows(t: Translations, locale: Locale): InsideItem<InsideRowId>[] {
  const blanks: Partial<Record<InsideRowId, Record<string, string | number>>> = {
    convert: { max: MAX_IMAGE_COLORS },
    colors: { brands: catalogBrands(locale) },
  }
  return INSIDE_ROWS.map(({ id, icon }) => {
    const copy = t.homepage.inside.rows[id]
    const filled = blanks[id]
    return { id, icon, name: copy.name, text: filled ? fillBlanks(copy.text, filled) : copy.text }
  })
}

export function insideChapters(t: Translations, locale: Locale): InsideChapter[] {
  const rows = insideRows(t, locale)
  const starts = INSIDE_CHAPTERS.map(({ first }) => rows.findIndex((row) => row.id === first))
  return INSIDE_CHAPTERS.map(({ id, icon }, index) => {
    const own = rows.slice(starts[index], starts[index + 1])
    return { id, icon, name: t.homepage.inside.chapters[id], rows: own, describes: formatList(locale, own.map((row) => row.name)) }
  })
}
