import type { Translations } from '../i18n/translations'
import { articleChips } from './articleChips'
import type { ShownArticle } from './articles'

// Searching the Academy (ticket 1395; Academy card, Search): a query's words, found in a text without regard to case or
// accents, in any language, and the Articles whose title, Stage and Technique (or area) all hold them.

/** `text` with each letter's accents and case dropped, and where each folded unit came from in `text`. */
function fold(text: string): { folded: string; starts: number[]; ends: number[] } {
  let folded = ''
  const starts: number[] = []
  const ends: number[] = []
  let at = 0
  for (const letter of text) {
    const plain = letter.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    for (let i = 0; i < plain.length; i++) {
      starts.push(at)
      ends.push(at + letter.length)
    }
    folded += plain
    at += letter.length
  }
  return { folded, starts, ends }
}

/** The words of `query`, folded: what an Article must hold, each of them, to be a result. */
export function searchTerms(query: string): string[] {
  return fold(query).folded.split(/\s+/).filter(Boolean)
}

/** The parts of `text` any of `terms` is found in, as `[start, end)` runs of `text`, in order and never overlapping. */
export function matchRuns(text: string, terms: readonly string[]): [number, number][] {
  if (terms.length === 0) return []
  const { folded, starts, ends } = fold(text)
  const runs: [number, number][] = []
  for (const term of terms) {
    for (let at = folded.indexOf(term); at !== -1; at = folded.indexOf(term, at + term.length)) runs.push([starts[at], ends[at + term.length - 1]])
  }
  runs.sort((a, b) => a[0] - b[0])
  const merged: [number, number][] = []
  for (const [start, end] of runs) {
    const last = merged[merged.length - 1]
    if (last && start <= last[1]) last[1] = Math.max(last[1], end)
    else merged.push([start, end])
  }
  return merged
}

/** Whether every one of `terms` is found in some one of `texts`; always, for no terms. */
function matchesAll(texts: readonly string[], terms: readonly string[]): boolean {
  const folded = texts.map((text) => fold(text).folded)
  return terms.every((term) => folded.some((text) => text.includes(term)))
}

/** The Articles of `articles` (in their order) that hold every word of `terms` in their title, Stage or Technique, or
 * area, as `t` (the page's language) writes them; an Article shown in English is found by its English title. */
export function findArticles(articles: readonly ShownArticle[], terms: readonly string[], t: Translations): ShownArticle[] {
  if (terms.length === 0) return [...articles]
  return articles.filter((shown) => matchesAll([shown.article.title, ...articleChips(t, shown).map(({ text }) => text)], terms))
}
