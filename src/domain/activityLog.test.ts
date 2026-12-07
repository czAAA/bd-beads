import { describe, expect, it } from 'vitest'
import { activityGrid, activityOf, activityYears, countedActivity, dayKey, mergedActivity, projectsOnDay, readActivity } from './activityLog'

describe('Activity log (ticket 1321)', () => {
  it('keys a time by its local day', () => {
    expect(dayKey(new Date(2026, 11, 7, 23, 59).getTime())).toBe('2026-12-07')
    expect(dayKey(new Date(2026, 0, 1, 0, 0).getTime())).toBe('2026-01-01')
  })

  it('counts per day and Project, takes off an Undo and never goes below 0 or keeps an empty day', () => {
    let log = countedActivity({}, '2026-12-07', 'a', 5)
    log = countedActivity(log, '2026-12-07', 'b', 2)
    expect(countedActivity(log, '2026-12-07', 'a', -2)).toEqual({ '2026-12-07': { a: 3, b: 2 } })
    expect(countedActivity(log, '2026-12-07', 'a', -9)).toEqual({ '2026-12-07': { b: 2 } })
    expect(countedActivity(countedActivity({}, '2026-12-07', 'a', 1), '2026-12-07', 'a', -1)).toEqual({})
    expect(countedActivity({}, '2026-12-07', 'a', -3)).toEqual({})
  })

  it('merges with the larger count per day and Project, so the same file twice changes nothing', () => {
    const held = { '2026-12-06': { a: 4 }, '2026-12-07': { a: 1 } }
    const file = { '2026-12-07': { a: 3, b: 2 }, '2026-12-05': { c: 1 } }
    const merged = mergedActivity(held, file)
    expect(merged).toEqual({ '2026-12-05': { c: 1 }, '2026-12-06': { a: 4 }, '2026-12-07': { a: 3, b: 2 } })
    expect(mergedActivity(merged, file)).toEqual(merged)
    expect(mergedActivity(held, {})).toBe(held)
  })

  it('keeps only some Projects for a file of them', () => {
    expect(activityOf({ '2026-12-07': { a: 1, b: 2 }, '2026-12-06': { b: 1 } }, new Set(['a']))).toEqual({ '2026-12-07': { a: 1 } })
  })

  it('reads only well-formed days, ids and counts', () => {
    expect(readActivity({ '2026-12-07': { a: 3, b: 0, c: 1.5, d: 'x' }, today: { a: 1 }, '2026-12-08': 4, '2026-12-09': { z: -1 } })).toEqual({ '2026-12-07': { a: 3 } })
    expect(readActivity(null)).toEqual({})
    expect(readActivity([1])).toEqual({})
  })

  it('lists the Projects of a day, the busiest first, and the years with data, the newest first', () => {
    expect(projectsOnDay({ '2026-12-07': { a: 1, b: 5 } }, '2026-12-07')).toEqual([['b', 5], ['a', 1]])
    expect(projectsOnDay({}, '2026-12-07')).toEqual([])
    expect(activityYears({ '2025-03-01': { a: 1 }, '2026-12-07': { a: 1 }, '2026-01-02': { a: 1 } })).toEqual([2026, 2025])
  })

  describe('the grid', () => {
    // 2026-12-07 is a Monday.
    const today = '2026-12-07'
    const days = (grid: ReturnType<typeof activityGrid>) => grid.weeks.flat().filter((day) => day !== null)
    const span = (grid: ReturnType<typeof activityGrid>) => [days(grid)[0]!.day, days(grid).at(-1)!.day, days(grid).length]

    it('is the 12 months from the first-open month until a year has passed, the days to come empty and upcoming', () => {
      const grid = activityGrid({ [today]: { a: 10 }, '2026-12-01': { a: 5 } }, 'last-year', today, today)
      expect(span(grid)).toEqual(['2026-12-01', '2027-11-30', 365])
      // 2026-12-01 is a Tuesday: the Monday before it is blank.
      expect(grid.weeks[0]![0]).toBeNull()
      expect(grid.weeks[0]![1]).toMatchObject({ day: '2026-12-01', count: 5, level: 2, upcoming: false })
      expect(grid.weeks[1]![0]).toMatchObject({ day: today, count: 10, level: 4, upcoming: false })
      expect(grid.weeks[1]![1]).toMatchObject({ day: '2026-12-08', count: 0, level: 0, upcoming: true })
      expect(grid.weeks).toHaveLength(53)
      expect(grid.weeks.every((week) => week.length === 7)).toBe(true)
      expect(grid.total).toBe(15)
      expect(grid.weekLevels[1]).toEqual({ count: 10, level: 4 })
      expect(grid.months.slice(0, 2)).toEqual([{ column: 0, month: 11 }, { column: 4, month: 0 }])
    })

    it('starts the month of the earliest day in the log when that is before the first open', () => {
      expect(span(activityGrid({ '2026-10-03': { a: 1 } }, 'last-year', today, today))).toEqual(['2026-10-01', '2027-09-30', 365])
    })

    it('starts this month when no first open is known', () => {
      expect(span(activityGrid({}, 'last-year', today))).toEqual(['2026-12-01', '2027-11-30', 365])
    })

    it('is the year of days ending today once a year has passed since the first-open month', () => {
      expect(span(activityGrid({}, 'last-year', '2027-11-30', '2026-12-07'))).toEqual(['2026-12-01', '2027-11-30', 365])
      expect(span(activityGrid({}, 'last-year', '2027-12-01', '2026-12-07'))).toEqual(['2026-12-02', '2027-12-01', 365])
      const later = activityGrid({}, 'last-year', today, '2025-03-15')
      expect(span(later)).toEqual(['2025-12-08', today, 365])
      expect(days(later).some((day) => day.upcoming)).toBe(false)
      expect(span(activityGrid({}, 'last-year', '2028-02-29', '2025-03-15'))).toEqual(['2027-03-01', '2028-02-29', 366])
    })

    it('puts the busiest day at level 4 and an empty day at 0', () => {
      const grid = activityGrid({ '2026-12-01': { a: 100 }, '2026-12-02': { a: 1 }, '2026-12-03': { a: 40 } }, 'last-year', today, today)
      expect(grid.weeks[0]!.map((day) => day?.level ?? null)).toEqual([null, 4, 1, 2, 0, 0, 0])
    })

    it('lays a calendar year from its first day to its last, the days before and after it blank', () => {
      const grid = activityGrid({ '2025-01-01': { a: 3 }, '2025-12-31': { a: 1 }, '2026-01-01': { a: 9 } }, 2025, today, today)
      expect(grid.weeks[0]!.map((day) => day?.day ?? null)).toEqual([null, null, '2025-01-01', '2025-01-02', '2025-01-03', '2025-01-04', '2025-01-05'])
      expect(span(grid)).toEqual(['2025-01-01', '2025-12-31', 365])
      expect(grid.total).toBe(4)
      expect(grid.months[0]).toEqual({ column: 0, month: 0 })
    })

    it('shows the whole of this calendar year, the days to come upcoming', () => {
      const grid = activityGrid({}, 2026, today, today)
      expect(span(grid)).toEqual(['2026-01-01', '2026-12-31', 365])
      expect(days(grid).filter((day) => day.upcoming).map((day) => day.day)[0]).toBe('2026-12-08')
    })

    it('is 54 weeks wide for a leap year that starts on a Sunday', () => {
      const grid = activityGrid({}, 2040, today, today)
      expect(span(grid)).toEqual(['2040-01-01', '2040-12-31', 366])
      expect(grid.weeks).toHaveLength(54)
      expect(grid.weekLevels).toHaveLength(54)
    })

    it('is empty for an empty log', () => {
      const grid = activityGrid({}, 'last-year', today, today)
      expect(grid.total).toBe(0)
      expect(grid.weeks.flat().every((day) => day === null || day.level === 0)).toBe(true)
    })
  })
})
