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

    it('is 53 weeks of 7 days Monday to Sunday ending with this week, and nothing after today', () => {
      const grid = activityGrid({ [today]: { a: 10 }, '2026-12-01': { a: 5 } }, 'last-year', today)
      expect(grid.weeks).toHaveLength(53)
      expect(grid.weeks.every((week) => week.length === 7)).toBe(true)
      expect(grid.weeks[0]![0]!.day).toBe('2025-12-08')
      const last = grid.weeks[52]!
      expect(last[0]).toMatchObject({ day: today, count: 10, level: 4 })
      expect(last.slice(1)).toEqual(Array(6).fill(null))
      expect(grid.weeks[51]![1]).toMatchObject({ day: '2026-12-01', count: 5, level: 2 })
      expect(grid.total).toBe(15)
      expect(grid.weekLevels[52]).toEqual({ count: 10, level: 4 })
    })

    it('puts the busiest day at level 4 and an empty day at 0', () => {
      const grid = activityGrid({ '2026-12-01': { a: 100 }, '2026-12-02': { a: 1 }, '2026-12-03': { a: 40 } }, 'last-year', today)
      const levels = grid.weeks[51]!.map((day) => day?.level)
      expect(levels).toEqual([0, 4, 1, 2, 0, 0, 0])
    })

    it('lays a calendar year from its first day, with the days before it blank', () => {
      const grid = activityGrid({ '2025-01-01': { a: 3 }, '2025-12-31': { a: 1 }, '2026-01-01': { a: 9 } }, 2025, today)
      expect(grid.weeks[0]!.map((day) => day?.day ?? null)).toEqual([null, null, '2025-01-01', '2025-01-02', '2025-01-03', '2025-01-04', '2025-01-05'])
      expect(grid.total).toBe(4)
      expect(grid.months[0]).toEqual({ column: 1, month: 0 })
    })

    it('is empty for an empty log', () => {
      const grid = activityGrid({}, 'last-year', today)
      expect(grid.total).toBe(0)
      expect(grid.weeks.flat().every((day) => day === null || day.level === 0)).toBe(true)
    })
  })
})
