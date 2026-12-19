import { describe, expect, it } from 'vitest'
import type { Article } from '../domain/academyArticle'
import { academyIndex, stageCounts, stageOf, withStage } from './academyIndex'
import type { ShownArticle } from './articles'

/** A synthetic Article filed as `category`. */
const shown = (slug: string, category: Article['category']): ShownArticle => ({
  slug,
  fallback: false,
  article: { title: slug, lead: '', category, readTime: 1, order: 0, blocks: [] },
})

describe('the Academy’s index (ticket 1394)', () => {
  const ARTICLES = [
    shown('weave-a', { kind: 'pattern-to-piece', stage: 'weave', technique: 'peyote' }),
    shown('draw-a', { kind: 'pattern-to-piece', stage: 'draw', technique: 'all' }),
    shown('weave-b', { kind: 'pattern-to-piece', stage: 'weave', technique: 'loom' }),
    shown('start-a', { kind: 'app', area: 'start', icon: 'pencil', stage: 'draw' }),
    shown('keep-a', { kind: 'app', area: 'keep', icon: 'save' }),
  ]
  const slugs = (groups: { articles: ShownArticle[] }[]) => groups.map(({ articles }) => articles.map(({ slug }) => slug))

  it('files From pattern to piece under its Stages and The app by area, leaving out a group with no Article', () => {
    const { stages, areas } = academyIndex(ARTICLES)
    expect(stages.map(({ stage }) => stage)).toEqual(['draw', 'weave'])
    expect(slugs(stages)).toEqual([['draw-a'], ['weave-a', 'weave-b']])
    expect(areas.map(({ area }) => area)).toEqual(['start', 'keep'])
  })

  it('shows only the chosen Stage’s Articles in both categories, an app Article with no Stage hiding', () => {
    const { stages, areas } = academyIndex(ARTICLES, 'draw')
    expect(slugs(stages)).toEqual([['draw-a']])
    expect(slugs(areas)).toEqual([['start-a']])
    expect(academyIndex(ARTICLES, 'weave').areas).toEqual([])
    expect(academyIndex(ARTICLES, 'finish')).toEqual({ stages: [], areas: [] })
  })

  it('counts each Stage’s Articles across both categories', () => {
    expect(stageCounts(ARTICLES)).toEqual({ draw: 2, export: 0, weave: 2, finish: 0 })
  })

  it('reads the chosen Stage from the address, and none from a word that names no Stage', () => {
    expect(stageOf('?stage=weave')).toBe('weave')
    expect(stageOf('?preview=academy&stage=finish')).toBe('finish')
    expect(stageOf('?stage=knit')).toBeUndefined()
    expect(stageOf('')).toBeUndefined()
  })

  it('writes the chosen Stage into the address, keeping the rest of its query', () => {
    expect(withStage('', 'draw')).toBe('?stage=draw')
    expect(withStage('?preview=academy&stage=draw', 'export')).toBe('?preview=academy&stage=export')
    expect(withStage('?stage=draw', undefined)).toBe('')
    expect(withStage('?preview=academy&stage=draw', undefined)).toBe('?preview=academy')
  })
})
