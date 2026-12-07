import { describe, expect, it } from 'vitest'
import { crowded, offeredProjects } from './storageNudge'
import type { SealedProject } from './sealedProject'

const row = (id: string, updatedAt: number) => ({ id, updatedAt }) as SealedProject

describe('crowded (ticket 1319)', () => {
  it('is true over 80% of the quota, false under it or when the browser can not say', () => {
    expect(crowded({ usage: 81, quota: 100 })).toBe(true)
    expect(crowded({ usage: 80, quota: 100 })).toBe(false)
    expect(crowded({ usage: 10, quota: 100 })).toBe(false)
    expect(crowded({ usage: 10 })).toBe(false)
    expect(crowded(undefined)).toBe(false)
  })
})

describe('offeredProjects (ticket 1319)', () => {
  const rows = [row('a', 50), row('b', 10), row('c', 40), row('d', 30), row('e', 20)]
  const bytes = new Map([['a', 5], ['b', 1], ['c', 9], ['d', 7], ['e', 2]])

  it('offers the two biggest, then the oldest untouched of the rest', () => {
    expect(offeredProjects(rows, bytes).map((each) => each.id)).toEqual(['c', 'd', 'b'])
  })

  it('never offers the open Project', () => {
    expect(offeredProjects(rows, bytes, 'c').map((each) => each.id)).toEqual(['d', 'a', 'b'])
  })

  it('offers what there is when the library is small', () => {
    expect(offeredProjects([row('a', 1)], bytes).map((each) => each.id)).toEqual(['a'])
    expect(offeredProjects([], bytes)).toEqual([])
  })
})
