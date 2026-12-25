import type { Article } from '../domain/academyArticle'
import type { Project } from '../domain/project'
import type { Hand } from '../homepage/inside/hand'

// `no-inline` keeps each Project file one of the site's own, which the page's policy lets it fetch; a run's script
// loads on its own.
const FILES = import.meta.glob<string>('./articles/*/*.openbeads', { query: '?url&no-inline', import: 'default', eager: true })

/** With a `project` it opens on that one, in place of the demo's own library; its Frame takes the name given, the one
 * the app gives a first Frame in the page's language. */
export interface DemoScript {
  default: (hand: Hand) => Promise<void>
  project?: (frameName: string) => Project
}

const RUNS = import.meta.glob<DemoScript>('./articles/*/*.demo.ts')

/** A Project filling in on the canvas, or a run of the editor. */
export type DemoKind = 'canvas' | 'run'

/** None where there is no file or both. */
export function demoKind(slug: string, name: string): DemoKind | undefined {
  return kindOfFiles(!!demoFile(slug, name), `./articles/${slug}/${name}.demo.ts` in RUNS)
}

/** Exactly one file decides it. @internal Its test names the cases no Article has. */
export function kindOfFiles(project: boolean, run: boolean): DemoKind | undefined {
  if (project === run) return undefined
  return project ? 'canvas' : 'run'
}

export async function demoRun(slug: string, name: string): Promise<DemoScript> {
  const load = RUNS[`./articles/${slug}/${name}.demo.ts`]
  if (!load) throw new Error(`articles/${slug}/ has no ${name}.demo.ts`)
  return load()
}

/** None where there is no such file. */
export function demoFile(slug: string, name: string): string | undefined {
  return FILES[`./articles/${slug}/${name}.openbeads`]
}

export function demosOf(article: Article): string[] {
  return article.blocks.flatMap((block) => (block.kind === 'demo' ? [block.name] : []))
}

/** Those with neither a Project file nor a run, or both. @internal Its test fails on any Article's. */
export function missingDemos(slug: string, article: Article): string[] {
  return demosOf(article).filter((name) => !demoKind(slug, name))
}
