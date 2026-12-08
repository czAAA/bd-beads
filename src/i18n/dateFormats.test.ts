import { describe, expect, it } from 'vitest'
import { formatDate } from './dateFormats'

const at = new Date(2026, 11, 7, 12)

describe('formatDate (ticket 1333)', () => {
  it("writes each of the library's date styles", () => {
    expect(formatDate('en', 'date', at)).toBe('Dec 7, 2026')
    expect(formatDate('en', 'shortDate', at.getTime())).toBe('Dec 7')
    expect(formatDate('en', 'weekdayDate', at)).toBe('Mon, Dec 7, 2026')
    expect(formatDate('en', 'month', at)).toBe('Dec')
    expect(formatDate('en', 'weekday', at)).toBe('Mon')
  })

  it('speaks the language asked for, each kept apart', () => {
    expect(formatDate('ru', 'shortDate', at)).toMatch(/^7 дек/)
    expect(formatDate('en', 'shortDate', at)).toBe('Dec 7')
  })
})
