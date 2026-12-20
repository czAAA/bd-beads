import type { Article } from '../domain/academyArticle'
import type { Hand } from '../homepage/inside/hand'

// An Article's demos (tickets 1397, 1417): `::demo[name]` plays what the file beside the Article decides, for every
// language: `<name>.openbeads` a Project filling in, `<name>.demo.ts` a scripted run of the demo editor. `no-inline` keeps
// each Project file one of the site's own, which the page's policy lets it fetch; a run's script loads on its own.
const FILES = import.meta.glob<string>('./articles/*/*.openbeads', { query: '?url&no-inline', import: 'default', eager: true })

const RUNS = import.meta.glob<{ default: (hand: Hand) => Promise<void> }>('./articles/*/*.demo.ts')

/** What a demo plays: a Project filling in on the canvas, or a run of the editor. */
export type DemoKind = 'canvas' | 'run'

/** What the demo `name` of the Article at `slug` plays, by the file beside it; none where there is none or both. */
export function demoKind(slug: string, name: string): DemoKind | undefined {
  return kindOfFiles(!!demoFile(slug, name), `./articles/${slug}/${name}.demo.ts` in RUNS)
}

/** The kind of a demo from which files it has: exactly one decides it.
 * @internal Its test names the cases no Article has. */
export function kindOfFiles(project: boolean, run: boolean): DemoKind | undefined {
  if (project === run) return undefined
  return project ? 'canvas' : 'run'
}

/** The script of the run `name` of the Article at `slug`: what the ghost hand does in the demo editor. */
export async function demoRun(slug: string, name: string): Promise<(hand: Hand) => Promise<void>> {
  const load = RUNS[`./articles/${slug}/${name}.demo.ts`]
  if (!load) throw new Error(`articles/${slug}/ has no ${name}.demo.ts`)
  return (await load()).default
}

/** The address of the Project file the demo `name` of the Article at `slug` plays; none where there is no such file. */
export function demoFile(slug: string, name: string): string | undefined {
  return FILES[`./articles/${slug}/${name}.openbeads`]
}

/** The names of the demos `article` holds, in its order. */
export function demosOf(article: Article): string[] {
  return article.blocks.flatMap((block) => (block.kind === 'demo' ? [block.name] : []))
}

/** The demos `article` (at `slug`) names that have neither a Project file nor a run beside it, or both.
 * @internal Its test fails on any Article's. */
export function missingDemos(slug: string, article: Article): string[] {
  return demosOf(article).filter((name) => !demoKind(slug, name))
}
