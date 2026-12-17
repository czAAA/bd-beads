import { LOCALES } from '../domain/locale'

// The Academy's addresses (ticket 1392, ADR 0111): `academy/` and `academy/<slug>/` under the base path or a language's
// folder, built pages of their own (vite.academy.ts).

/** The Academy's index under `base` (the base path or a language's folder), or the Article at `slug`. */
export function academyUrl(base: string, slug?: string): string {
  return `${base}academy/${slug ? `${slug}/` : ''}`
}

/** What an Academy address under `base` names: the index (an empty slug) or an Article's slug. */
export function academySlugOf(pathname: string, base: string): string {
  const path = pathname.startsWith(base) ? pathname.slice(base.length) : pathname
  const [first = '', ...rest] = path.split('/')
  const inAcademy = (LOCALES as readonly string[]).includes(first) ? rest : [first, ...rest]
  return inAcademy.slice(1).filter(Boolean).join('/')
}
