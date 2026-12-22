import type { Translations } from '../i18n/translations'
import { techniqueName } from '../i18n/techniqueName'
import type { ShownArticle } from './articles'

/** A search reads them too. */
export function articleChips(t: Translations, { article: { category } }: ShownArticle): { text: string; technique: boolean }[] {
  const { academy } = t
  if (category.kind === 'app') return [{ text: academy.areas[category.area], technique: false }]
  return [
    { text: academy.stages[category.stage], technique: false },
    { text: category.technique === 'all' ? academy.allTechniques : techniqueName(t, category.technique), technique: true },
  ]
}
