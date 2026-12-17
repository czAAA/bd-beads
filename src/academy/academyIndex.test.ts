import { describe, expect, it } from 'vitest'
import type { Article } from '../domain/academyArticle'
import { academyIndex, stageOf, withStage } from './academyIndex'
import type { ShownArticle } from './articles'

/** A synthetic Article filed as `category`. */
const shown = (slug: string, category: Article['category']): ShownArticle => ({
  slug,
  fallback: false,
  article: { title: slug, lead: '', category, readTime: 1, order: 0, blocks: [] },
})

describe('the Academy’s index (ticket 1394)', () => {
  it('files From pattern to piece under all four Stages, a Stage with no Article left empty', () => {
    const articles = [
      shown('weave-a', { kind: 'pattern-to-piece', stage: 3, technique: 'peyote' }),
      shown('draw-a', { kind: 'pattern-to-piece', stage: 1, technique: 'all' }),
      shown('weave-b', { kind: 'pattern-to-piece', stage: 3, technique: 'loom' }),
    ]
    expect(academyIndex(articles).stages.map(({ stage, articles: under }) => [stage, under.map(({ slug }) => slug)])).toEqual([
      [1, ['draw-a']],
      [2, []],
      [3, ['weave-a', 'weave-b']],
      [4, []],
    ])
  })

  it('files The app by area in the card’s order, leaving out an area with no Article', () => {
    const articles = [
      shown('keep-a', { kind: 'app', area: 'keep', icon: 'save' }),
      shown('start-a', { kind: 'app', area: 'start', icon: 'pencil' }),
      shown('weave-a', { kind: 'pattern-to-piece', stage: 3, technique: 'all' }),
    ]
    expect(academyIndex(articles).areas.map(({ area, articles: under }) => [area, under.map(({ slug }) => slug)])).toEqual([
      ['start', ['start-a']],
      ['keep', ['keep-a']],
    ])
  })

  it('reads the chosen Stage from the address, and none from a word that names no Stage', () => {
    expect(stageOf('?stage=weave')).toBe(3)
    expect(stageOf('?preview=academy&stage=finish')).toBe(4)
    expect(stageOf('?stage=knit')).toBeUndefined()
    expect(stageOf('')).toBeUndefined()
  })

  it('writes the chosen Stage into the address, keeping the rest of its query', () => {
    expect(withStage('', 1)).toBe('?stage=draw')
    expect(withStage('?preview=academy&stage=draw', 2)).toBe('?preview=academy&stage=export')
    expect(withStage('?stage=draw', undefined)).toBe('')
    expect(withStage('?preview=academy&stage=draw', undefined)).toBe('?preview=academy')
  })
})
