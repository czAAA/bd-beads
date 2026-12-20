import type { Stage } from '../domain/academyArticle'
import { LOCALES } from '../domain/locale'
import { withStage } from './academyIndex'

// The Academy's addresses (ticket 1392, ADR 0111): `academy/` and `academy/<slug>/` under the base path or a language's
// folder, built pages of their own (vite.academy.ts).

/** The Academy's index under `base` (the base path or a language's folder), or the Article at `slug`; with the Stage
 * chosen on the index in its query (ticket 1396), so an Article's pill leads back to it. */
export function academyUrl(base: string, slug?: string, stage?: Stage): string {
  return `${base}academy/${slug ? `${slug}/` : ''}${withStage('', stage)}`
}

/** What an Academy address under `base` names: the index (an empty slug) or an Article's slug. */
export function academySlugOf(pathname: string, base: string): string {
  const path = pathname.startsWith(base) ? pathname.slice(base.length) : pathname
  const [first = '', ...rest] = path.split('/')
  const inAcademy = (LOCALES as readonly string[]).includes(first) ? rest : [first, ...rest]
  return inAcademy.slice(1).filter(Boolean).join('/')
}

/** An Article's link as every language writes it (ticket 1416): `/academy/<slug>/`, or `/academy/<slug>/#<heading>`
 * with the heading's address in the target's English version. The page adds the reader's language folder itself. */
const ARTICLE_LINK = /^\/academy\/([a-z0-9-]+)\/(?:#(.+))?$/

/** The slug and heading an Article link names, or none when `href` isn't one. */
export function articleLinkOf(href: string): { slug: string; heading?: string } | undefined {
  const [, slug, heading] = ARTICLE_LINK.exec(href) ?? []
  return slug ? { slug, ...(heading ? { heading } : {}) } : undefined
}

/** A link into the Academy that names a language folder (`/ru/academy/...`): not allowed, the page adds it.
 * @internal Used by the tests only. */
export function isPrefixedAcademyLink(href: string): boolean {
  return new RegExp(`^/(${LOCALES.join('|')})/academy/`).test(href)
}
