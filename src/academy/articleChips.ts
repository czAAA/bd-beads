import type { Translations } from '../i18n/translations'
import { techniqueName } from '../i18n/techniqueName'
import type { ShownArticle } from './articles'

/** An Article's chips (ticket 1394, 1395): the Stage and the Technique (or All) for a From pattern to piece Article, the
 * area for an app one. They show on its card and in its page's head, and a search reads them. */
export function articleChips(t: Translations, { article: { category } }: ShownArticle): { text: string; technique: boolean }[] {
  const { academy } = t
  if (category.kind === 'app') return [{ text: academy.areas[category.area], technique: false }]
  return [
    { text: academy.stages[category.stage], technique: false },
    { text: category.technique === 'all' ? academy.allTechniques : techniqueName(t, category.technique), technique: true },
  ]
}
