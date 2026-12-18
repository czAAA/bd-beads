import { describe, expect, it } from 'vitest'
import type { Article } from '../domain/academyArticle'
import { LOCALES } from '../domain/locale'
import { articlesIn } from './articles'
import { demosOf, missingDemos } from './demos'

const article = (names: string[]): Article => ({
  title: 'A demo',
  lead: 'Lead',
  category: { kind: 'app', area: 'start', icon: 'pencil' },
  readTime: 1,
  order: 1,
  blocks: [{ kind: 'paragraph', text: [] }, ...names.map((name) => ({ kind: 'demo' as const, name }))],
})

describe('an Article’s live demos (ticket 1397)', () => {
  // A demo named in an article whose Project file isn't beside it would show an empty figure: it fails here instead.
  it('has the Project file of every demo its articles name, in every language', () => {
    const missing = LOCALES.flatMap((locale) => articlesIn(locale).flatMap(({ slug, article }) => missingDemos(slug, article).map((name) => `${locale}: articles/${slug}/${name}.openbeads`)))
    expect(missing).toEqual([])
  })

  it('names a demo with no Project file beside its article as missing', () => {
    expect(missingDemos('no-such-article', article(['nowhere']))).toEqual(['nowhere'])
  })

  it('lists an article’s demos in their order', () => {
    expect(demosOf(article(['first', 'second']))).toEqual(['first', 'second'])
    expect(demosOf(article([]))).toEqual([])
  })
})
