import { describe, expect, it } from 'vitest'
import type { Article } from '../domain/academyArticle'
import { enlargedScale, headingBeingRead, neighbours, outlineOf, readingPosition, stepsOf } from './articlePage'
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

  it('takes the main headings as steps, a sub-heading counting with the one above it (ticket 1410)', () => {
    const outline = [
      { id: 'a', level: 2 as const, title: 'A' },
      { id: 'b', level: 3 as const, title: 'B' },
      { id: 'c', level: 2 as const, title: 'C' },
    ]
    expect(stepsOf(outline).map(({ id, at }) => [id, at])).toEqual([['a', 0], ['c', 2]])
  })

  it('gives where the scroll is between two headings as a fraction (ticket 1410)', () => {
    expect(readingPosition([300, 900], 140)).toBe(0)
    expect(readingPosition([100, 540, 900], 140)).toBeCloseTo(0.0909, 3)
    expect(readingPosition([-300, 140, 900], 140)).toBe(1)
    expect(readingPosition([-800, -400, 100], 140)).toBe(2)
    expect(readingPosition([-300, 140, 900], 440)).toBeCloseTo(1.395, 2)
    expect(readingPosition([], 140)).toBe(0)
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

describe('how large a picture opens (ticket 1523)', () => {
  const shown = { width: 600, height: 400 }

  it('fits the room whole, up to twice its size in the Article', () => {
    expect(enlargedScale(shown, { width: 900, height: 900 })).toBe(1.5)
    expect(enlargedScale(shown, { width: 900, height: 520 })).toBe(1.3)
    expect(enlargedScale(shown, { width: 3000, height: 3000 })).toBe(2)
  })

  it('is twice its size, to scroll in, where whole would hardly be larger', () => {
    expect(enlargedScale(shown, { width: 600, height: 900 })).toBe(2)
    expect(enlargedScale(shown, { width: 3000, height: 300 })).toBe(2)
  })

  it('is as wide as its file there, where that is more', () => {
    expect(enlargedScale(shown, { width: 600, height: 900 }, 1800)).toBe(3)
    expect(enlargedScale(shown, { width: 600, height: 900 }, 700)).toBe(2)
    expect(enlargedScale(shown, { width: 900, height: 900 }, 1800)).toBe(1.5)
  })
})
