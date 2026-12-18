import type { Article } from '../domain/academyArticle'

// An Article's live demos (ticket 1397): `::demo[name]` plays `articles/<slug>/<name>.openbeads`, a Project file
// beside it shared by every language. Only the files' addresses are in the script; `no-inline` keeps each a file of the
// site's own, which the page's policy lets it fetch (it refuses a `data:` one).
const FILES = import.meta.glob<string>('./articles/*/*.openbeads', { query: '?url&no-inline', import: 'default', eager: true })

/** The address of the Project file the demo `name` of the Article at `slug` plays; none where there is no such file. */
export function demoFile(slug: string, name: string): string | undefined {
  return FILES[`./articles/${slug}/${name}.openbeads`]
}

/** The names of the demos `article` holds, in its order. */
export function demosOf(article: Article): string[] {
  return article.blocks.flatMap((block) => (block.kind === 'demo' ? [block.name] : []))
}

/** The demos `article` (at `slug`) names that have no Project file beside it.
 * @internal Its test fails on any Article's. */
export function missingDemos(slug: string, article: Article): string[] {
  return demosOf(article).filter((name) => !demoFile(slug, name))
}
