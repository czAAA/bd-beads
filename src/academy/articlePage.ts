import { APP_AREAS, STAGES, type ArticleText, type Article } from '../domain/academyArticle'
import { fillBlanks } from '../domain/fillBlanks'
import type { ResolvedTheme } from '../theme/theme'
import type { ShownArticle } from './articles'

export interface OutlineEntry {
  id: string
  level: 2 | 3
  title: string
}

function plainText(runs: readonly ArticleText[]): string {
  return runs.map((run) => (run.kind === 'icon' ? '' : run.text)).join('')
}

/** Any letter of any language kept. */
function slugOf(title: string): string {
  return title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section'
}

/** Two headings with the same words get a number after the first. */
export function outlineOf(article: Article): OutlineEntry[] {
  const taken = new Map<string, number>()
  return article.blocks.flatMap((block) => {
    if (block.kind !== 'heading') return []
    const title = plainText(block.text)
    const base = slugOf(title)
    const count = taken.get(base) ?? 0
    taken.set(base, count + 1)
    return [{ id: count ? `${base}-${count + 1}` : base, level: block.level, title }]
  })
}

/** Times its size in the Article. */
const ENLARGED_MOST = 2
/** Any less isn't worth the press. */
const ENLARGED_LEAST = 1.2

/** All in px; `fileWidth` is a picture's own, so a page of small print can be read on a phone. */
export function enlargedScale(shown: { width: number; height: number }, room: { width: number; height: number }, fileWidth = 0): number {
  const whole = Math.min(room.width / shown.width, room.height / shown.height, ENLARGED_MOST)
  return whole >= ENLARGED_LEAST ? whole : Math.max(ENLARGED_MOST, fileWidth / shown.width)
}

/** The last whose top has reached `line` (px from the viewport's top), or -1 above the first. `tops` are in order. */
export function headingBeingRead(tops: readonly number[], line: number): number {
  let read = -1
  tops.forEach((top, index) => {
    if (top <= line) read = index
  })
  return read
}

/** Its level-2 headings; a level-3 one counts with the heading above it. */
export function stepsOf(outline: readonly OutlineEntry[]): (OutlineEntry & { at: number })[] {
  return outline.flatMap((entry, at) => (entry.level === 2 ? [{ ...entry, at }] : []))
}

/** A fraction: 1.4 is four tenths of the way from the second heading to the third. 0 above the first; the last
 * step's number from its top on. `tops` are in order. */
export function readingPosition(tops: readonly number[], line: number): number {
  const read = headingBeingRead(tops, line)
  if (read < 0) return 0
  if (read === tops.length - 1) return read
  const span = tops[read + 1]! - tops[read]!
  return span > 0 ? read + Math.min(1, Math.max(0, (line - tops[read]!) / span)) : read
}

/** From pattern to piece by Stage, The app by area. */
function ownOrder(articles: readonly ShownArticle[], shown: ShownArticle): ShownArticle[] {
  const { kind } = shown.article.category
  const place = ({ article: { category } }: ShownArticle) => (category.kind === 'pattern-to-piece' ? STAGES.indexOf(category.stage) : APP_AREAS.indexOf(category.area))
  return articles.filter(({ article }) => article.category.kind === kind).sort((a, b) => place(a) - place(b) || a.article.order - b.article.order || a.slug.localeCompare(b.slug))
}

/** None at either end. */
export function neighbours(articles: readonly ShownArticle[], slug: string): { back?: ShownArticle; next?: ShownArticle } {
  const shown = articles.find((candidate) => candidate.slug === slug)
  if (!shown) return {}
  const list = ownOrder(articles, shown)
  const at = list.indexOf(shown)
  return { back: list[at - 1], next: list[at + 1] }
}

/** `{theme}` in a picture's name is the theme's own. @internal Tests check that each file is there. */
export function pictureFile(file: string, theme: ResolvedTheme): string {
  return file.includes('{theme}') ? fillBlanks(file, { theme: theme === 'dark' ? 'dark' : 'light' }) : file
}

/** Under the build's base, never in a language's folder. */
export function pictureUrl(file: string, theme: ResolvedTheme): string {
  return `${import.meta.env.BASE_URL}academy/pictures/${pictureFile(file, theme)}`
}
