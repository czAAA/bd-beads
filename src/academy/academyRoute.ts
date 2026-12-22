import type { Stage } from '../domain/academyArticle'
import { LOCALES } from '../domain/locale'
import { withStage } from './academyIndex'

/** `base` is the base path or a language's folder. The Stage chosen on the index goes in the query, so an Article's
 * pill leads back to it. */
export function academyUrl(base: string, slug?: string, stage?: Stage): string {
  return `${base}academy/${slug ? `${slug}/` : ''}${withStage('', stage)}`
}

/** An empty slug is the index. */
export function academySlugOf(pathname: string, base: string): string {
  const path = pathname.startsWith(base) ? pathname.slice(base.length) : pathname
  const [first = '', ...rest] = path.split('/')
  const inAcademy = (LOCALES as readonly string[]).includes(first) ? rest : [first, ...rest]
  return inAcademy.slice(1).filter(Boolean).join('/')
}

/** Every language writes the same link, its heading the address in the target's English version; the page adds the
 * reader's language folder itself. */
const ARTICLE_LINK = /^\/academy\/([a-z0-9-]+)\/(?:#(.+))?$/

/** None when `href` isn't one. */
export function articleLinkOf(href: string): { slug: string; heading?: string } | undefined {
  const [, slug, heading] = ARTICLE_LINK.exec(href) ?? []
  return slug ? { slug, ...(heading ? { heading } : {}) } : undefined
}

/** `/ru/academy/...`: not allowed, the page adds the folder. @internal Used by the tests only. */
export function isPrefixedAcademyLink(href: string): boolean {
  return new RegExp(`^/(${LOCALES.join('|')})/academy/`).test(href)
}
