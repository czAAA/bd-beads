import { describe, expect, it } from 'vitest'
import { en } from './en'
import { editedAgo, spanWords } from './spanWords'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

describe('spanWords (ticket 1315)', () => {
  it('names the largest whole unit, a minute at least', () => {
    expect(spanWords(0, 'en')).toBe('1 minute')
    expect(spanWords(5 * MINUTE, 'en')).toBe('5 minutes')
    expect(spanWords(3 * DAY + 5 * MINUTE, 'en')).toBe('3 days')
    expect(spanWords(40 * DAY, 'en')).toBe('1 month')
  })

  it('speaks the app language', () => {
    expect(spanWords(2 * DAY, 'ru')).toBe('2 дня')
  })
})

describe('editedAgo (ticket 1333)', () => {
  it("writes a Project's last save as how long ago, never ahead of now", () => {
    const now = 100 * DAY
    expect(editedAgo(en, 'en', now - 3 * DAY, now)).toBe('edited 3 days ago')
    expect(editedAgo(en, 'en', now + DAY, now)).toBe('edited 1 minute ago')
  })
})
