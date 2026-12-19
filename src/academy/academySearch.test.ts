import { describe, expect, it } from 'vitest'
import type { Article } from '../domain/academyArticle'
import { en } from '../i18n/en'
import { findArticles, matchRuns, searchTerms } from './academySearch'
import type { ShownArticle } from './articles'

const shown = (title: string, category: Article['category'], fallback = false): ShownArticle => ({
  slug: title,
  fallback,
  article: { title, lead: '', category, readTime: 1, order: 0, blocks: [] },
})

describe('searching the Academy (ticket 1395)', () => {
  it('splits a query into its folded words', () => {
    expect(searchTerms('  Café   Ёлка ')).toEqual(['cafe', 'елка'])
    expect(searchTerms('   ')).toEqual([])
  })

  it('finds a word without regard to case or accents, and gives its run in the original text', () => {
    expect(matchRuns('Cómo tejer ÁRBOLES', searchTerms('tejer arboles'))).toEqual([[5, 10], [11, 18]])
    expect(matchRuns('Плетение', searchTerms('ПЛЕТ'))).toEqual([[0, 4]])
    expect(matchRuns('编织 Peyote', searchTerms('编织'))).toEqual([[0, 2]])
  })

  it('merges overlapping finds and finds a word more than once', () => {
    expect(matchRuns('abab', searchTerms('ab'))).toEqual([[0, 4]])
    expect(matchRuns('abcd', searchTerms('ab bc'))).toEqual([[0, 3]])
    expect(matchRuns('abc', [])).toEqual([])
  })

  it('finds an Article by its title, Stage, Technique or area, as the page’s language writes them', () => {
    const articles = [
      shown('Draw a cuff', { kind: 'pattern-to-piece', stage: 'draw', technique: 'all' }),
      shown('Weave it', { kind: 'pattern-to-piece', stage: 'weave', technique: 'peyote' }),
      shown('Save a file', { kind: 'app', area: 'keep', icon: 'save' }),
    ]
    const titles = (query: string) => findArticles(articles, searchTerms(query), en).map(({ slug }) => slug)
    expect(titles('CUFF')).toEqual(['Draw a cuff'])
    expect(titles('weave')).toEqual(['Weave it'])
    expect(titles('peyote weave')).toEqual(['Weave it'])
    expect(titles('keep')).toEqual(['Save a file'])
    expect(titles('')).toEqual(['Draw a cuff', 'Weave it', 'Save a file'])
    expect(titles('nothing')).toEqual([])
  })
})
