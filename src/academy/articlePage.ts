import { APP_AREAS, STAGES, type ArticleText, type Article } from '../domain/academyArticle'
import type { ShownArticle } from './articles'

// An Article's page (ticket 1396; Academy card, An article): the list of its headings, the heading being read, and
// the Articles before and after it.

/** One heading of an Article: its address on the page, its level and its words. */
export interface OutlineEntry {
  id: string
  level: 2 | 3
  title: string
}

/** The words of `runs` without their bold, italic or link. */
function plainText(runs: readonly ArticleText[]): string {
  return runs.map((run) => (run.kind === 'icon' ? '' : run.text)).join('')
}

/** A heading's address: its words in lower case joined by hyphens, any letter of any language kept. */
function slugOf(title: string): string {
  return title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section'
}

/** Every heading of `article` with its own address: two with the same words get a number after the first. */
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

/** Which heading is being read: the last whose top has reached `line` (px from the viewport's top), or none (-1)
 * while the page is above the first. `tops` are the headings' tops in order. */
export function headingBeingRead(tops: readonly number[], line: number): number {
  let read = -1
  tops.forEach((top, index) => {
    if (top <= line) read = index
  })
  return read
}

/** The steps of an Article's bar (ticket 1410): its level-2 headings, each with the outline entry it is; a level-3 one counts
 * with the heading above it. */
export function stepsOf(outline: readonly OutlineEntry[]): (OutlineEntry & { at: number })[] {
  return outline.flatMap((entry, at) => (entry.level === 2 ? [{ ...entry, at }] : []))
}

/** Where the scroll is among the steps, as a fraction (1.4 is four tenths of the way from the second heading to the
 * third): the last whose top has reached `line` plus how far the next one's top is on its way there. 0 above the first;
 * the last step's number from its top on. `tops` are the steps' tops in order. */
export function readingPosition(tops: readonly number[], line: number): number {
  const read = headingBeingRead(tops, line)
  if (read < 0) return 0
  if (read === tops.length - 1) return read
  const span = tops[read + 1]! - tops[read]!
  return span > 0 ? read + Math.min(1, Math.max(0, (line - tops[read]!) / span)) : read
}

/** `articles` as the Article's own category lists them: From pattern to piece by Stage, The app by area, each in
 * its order. */
function ownOrder(articles: readonly ShownArticle[], shown: ShownArticle): ShownArticle[] {
  const { kind } = shown.article.category
  const place = ({ article: { category } }: ShownArticle) => (category.kind === 'pattern-to-piece' ? STAGES.indexOf(category.stage) : APP_AREAS.indexOf(category.area))
  return articles.filter(({ article }) => article.category.kind === kind).sort((a, b) => place(a) - place(b) || a.article.order - b.article.order || a.slug.localeCompare(b.slug))
}

/** The Article before and the one after `slug` in its own order; none at either end. */
export function neighbours(articles: readonly ShownArticle[], slug: string): { back?: ShownArticle; next?: ShownArticle } {
  const shown = articles.find((candidate) => candidate.slug === slug)
  if (!shown) return {}
  const list = ownOrder(articles, shown)
  const at = list.indexOf(shown)
  return { back: list[at - 1], next: list[at + 1] }
}
