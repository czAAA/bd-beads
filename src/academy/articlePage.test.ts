import { describe, expect, it } from 'vitest'
import type { Article } from '../domain/academyArticle'
import { headingBeingRead, neighbours, outlineOf } from './articlePage'
import type { ShownArticle } from './articles'

const text = (words: string) => [{ kind: 'text' as const, text: words }]

describe('an Article’s page (ticket 1396)', () => {
  it('lists the headings with their own addresses, a repeated one numbered', () => {
    const article: Article = {
      title: '', lead: '', readTime: 1, order: 0,
      category: { kind: 'app', area: 'start', icon: 'pencil' },
      blocks: [
        { kind: 'heading', level: 2, text: [{ kind: 'strong', text: 'The file' }] },
        { kind: 'paragraph', text: text('words') },
        { kind: 'heading', level: 3, text: text('The file') },
        { kind: 'heading', level: 2, text: text('Что внутри?') },
      ],
    }
    expect(outlineOf(article)).toEqual([
      { id: 'the-file', level: 2, title: 'The file' },
      { id: 'the-file-2', level: 3, title: 'The file' },
      { id: 'что-внутри', level: 2, title: 'Что внутри?' },
    ])
  })

  it('reads the last heading that has reached the line, none above the first', () => {
    expect(headingBeingRead([300, 900], 140)).toBe(-1)
    expect(headingBeingRead([100, 900], 140)).toBe(0)
    expect(headingBeingRead([-800, 120, 900], 140)).toBe(1)
  })

  const shown = (slug: string, category: Article['category'], order = 0): ShownArticle => ({
    slug, fallback: false, article: { title: slug, lead: '', category, readTime: 1, order, blocks: [] },
  })
  const ALL = [
    shown('save', { kind: 'app', area: 'keep', icon: 'save' }),
    shown('weave', { kind: 'pattern-to-piece', stage: 'weave', technique: 'all' }),
    shown('draw-b', { kind: 'pattern-to-piece', stage: 'draw', technique: 'all' }, 2),
    shown('draw-a', { kind: 'pattern-to-piece', stage: 'draw', technique: 'all' }, 1),
    shown('start', { kind: 'app', area: 'start', icon: 'pencil' }),
  ]

  it('gives the Article before and after in its own category’s order, none at either end', () => {
    expect(neighbours(ALL, 'draw-b')).toMatchObject({ back: { slug: 'draw-a' }, next: { slug: 'weave' } })
    expect(neighbours(ALL, 'draw-a').back).toBeUndefined()
    expect(neighbours(ALL, 'weave').next).toBeUndefined()
    expect(neighbours(ALL, 'start')).toMatchObject({ next: { slug: 'save' } })
    expect(neighbours(ALL, 'start').back).toBeUndefined()
    expect(neighbours(ALL, 'nope')).toEqual({})
  })
})
