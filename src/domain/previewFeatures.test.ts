import { describe, expect, it } from 'vitest'
import { parsePreviews, previewOn, previewsAsked, writePreviews } from './previewFeatures'

describe('the preview features (ticket 1392)', () => {
  it.each([
    ['dev.openbeads.com', true],
    ['localhost', true],
    ['127.0.0.1', true],
    ['studio.tail1234.ts.net', true],
    ['openbeads.com', false],
    ['www.openbeads.com', false],
    ['beads.example.org', false],
  ])('shows the Academy on %s: %s', (hostname, on) => {
    expect(previewOn('academy', hostname, [])).toBe(on)
  })

  it('shows it on openbeads.com once the device turned it on', () => {
    expect(previewOn('academy', 'openbeads.com', ['academy'])).toBe(true)
  })

  it('keeps ?preview=academy on the device, once, and ?preview=off drops it', () => {
    const on = previewsAsked([], '?preview=academy')
    expect(on).toEqual(['academy'])
    expect(previewsAsked(on, '?preview=academy')).toEqual(['academy'])
    expect(previewsAsked(on, '?preview=off')).toEqual([])
  })

  it('changes nothing for an address with no preview, or one it has no feature for', () => {
    expect(previewsAsked(['academy'], '')).toEqual(['academy'])
    expect(previewsAsked(['academy'], '?open=1')).toEqual(['academy'])
    expect(previewsAsked([], '?preview=everything')).toEqual([])
  })

  it('keeps the list as words, dropping a name it has no feature for', () => {
    expect(writePreviews(['academy'])).toBe('academy')
    expect(writePreviews([])).toBeNull()
    expect(parsePreviews('academy,gone')).toEqual(['academy'])
  })
})
