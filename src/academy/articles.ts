import { parseArticle, type Article } from '../domain/academyArticle'
import { LOCALES, type Locale } from '../domain/locale'
import { outlineOf } from './articlePage'
import { articleLinkOf, academyUrl } from './academyRoute'
import { isIconName, type IconName } from '../components/ui/icons'

// shortcut: every language's text is in the Academy's script (a few KB an article); split it per language once it
// outweighs the page's own code.
const FILES = import.meta.glob<string>('./articles/*/*.md', { query: '?raw', import: 'default', eager: true })

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** `fallback`: the English one, where the language has none. */
export interface ShownArticle {
  slug: string
  article: Article
  fallback: boolean
}

/** Checked as the files are read. */
export function articleIcon(article: Article): IconName | undefined {
  return article.category.kind === 'app' && isIconName(article.category.icon) ? article.category.icon : undefined
}

/** By slug, then by language. */
const ARTICLES = new Map<string, Partial<Record<Locale, Article>>>()
for (const [path, source] of Object.entries(FILES)) {
  const [, slug, code] = /^\.\/articles\/([^/]+)\/([^/]+)\.md$/.exec(path) ?? []
  const locale = LOCALES.find((name) => name === code)
  if (!slug || !SLUG.test(slug) || !locale) throw new Error(`${path}: an article is articles/<slug>/<language>.md, the slug in lower-case English words`)
  const article = parseArticle(source, path)
  if (article.category.kind === 'app' && !isIconName(article.category.icon)) throw new Error(`${path}: an app article's icon is one of the design system's icons, not ${article.category.icon}`)
  ARTICLES.set(slug, { ...ARTICLES.get(slug), [locale]: article })
}
for (const [slug, languages] of ARTICLES) if (!languages.en) throw new Error(`articles/${slug}/ has no en.md, which every other language falls back to`)

/** The English one where the language has none; none for an unknown slug. */
export function articleIn(slug: string, locale: Locale): ShownArticle | undefined {
  const languages = ARTICLES.get(slug)
  if (!languages) return undefined
  const own = languages[locale]
  return { slug, article: own ?? languages.en!, fallback: !own }
}

/** Whether the owner finished editing it, in English: a translation is not reviewed on its own. */
export function articleReady(slug: string): boolean {
  return ARTICLES.get(slug)?.en?.ready ?? false
}

export function articlesIn(locale: Locale): ShownArticle[] {
  return [...ARTICLES.keys()].map((slug) => articleIn(slug, locale)!).sort((a, b) => a.article.order - b.article.order || a.slug.localeCompare(b.slug))
}

/** One of the app's own pages, written `/` (the Homepage) or `/app/` (the editor, with or without an opening address). */
const PAGE_LINK = /^\/(?:app\/(?:\?.*)?)?$/

/** A page of the app goes to the reader's language folder. An Article's heading is the target's English one; the
 * language's Article has the same headings in order, so it is found by place. Any other link is returned as written. */
export function articleHref(href: string, locale: Locale, base: string): string {
  if (PAGE_LINK.test(href)) return `${base}${href.slice(1)}`
  const link = articleLinkOf(href)
  if (!link) return href
  const target = articleIn(link.slug, locale)
  const english = articleIn(link.slug, 'en')
  if (!target || !english) return href
  const place = link.heading ? outlineOf(english.article).findIndex((entry) => entry.id === link.heading) : -1
  const id = place < 0 ? link.heading : (outlineOf(target.article)[place]?.id ?? link.heading)
  return `${academyUrl(base, link.slug)}${id ? `#${id}` : ''}`
}
