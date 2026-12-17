import { describe, expect, it } from 'vitest'
import { academySlugOf, academyUrl } from './academyRoute'

describe('the Academy’s addresses (ticket 1392)', () => {
  it('puts the index and each article under the base path or a language’s folder', () => {
    expect(academyUrl('/')).toBe('/academy/')
    expect(academyUrl('/ru/', 'draw-a-row')).toBe('/ru/academy/draw-a-row/')
  })

  it.each([
    ['/academy/', '/', ''],
    ['/academy', '/', ''],
    ['/academy/draw-a-row/', '/', 'draw-a-row'],
    ['/ru/academy/draw-a-row/', '/', 'draw-a-row'],
    ['/bd-beads/pl/academy/', '/bd-beads/', ''],
    ['/academy/draw-a-row/more/', '/', 'draw-a-row/more'],
  ])('reads %s under %s as the slug "%s"', (pathname, base, slug) => {
    expect(academySlugOf(pathname, base)).toBe(slug)
  })
})
