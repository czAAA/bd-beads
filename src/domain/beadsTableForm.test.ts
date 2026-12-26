import { describe, expect, it } from 'vitest'
import { beadsTableBlocks, beadsTableFolds } from './beadsTableForm'

const all = { codes: true, grams: true, actions: 1 }
const rows = (count: number) => Array.from({ length: count }, (_, at) => at)
const sizes = (count: number, width: number) => beadsTableBlocks(rows(count), width, all).map((block) => block.length)

describe('the Beads needed table by its width (ticket 1505)', () => {
  it('stands in one block until two fit unfolded', () => {
    expect(sizes(9, 0)).toEqual([9])
    expect(sizes(9, 256)).toEqual([9])
    expect(sizes(9, 743)).toEqual([9])
    expect(sizes(9, 744)).toEqual([5, 4])
  })

  it('reads down each block, and makes none for fewer than three rows', () => {
    expect(beadsTableBlocks(rows(7), 1200, all)).toEqual([[0, 1, 2], [3, 4, 5], [6]])
    expect(sizes(3, 1700)).toEqual([3])
    expect(sizes(24, 1700)).toEqual([6, 6, 6, 6])
    expect(sizes(0, 1700)).toEqual([])
  })

  it('folds only once it is measured narrow', () => {
    expect([0, 359, 360].map((width) => beadsTableFolds(width, all))).toEqual([false, true, false])
  })

  it('needs less room without codes, and more for the picture\'s color', () => {
    expect([303, 304].map((width) => beadsTableFolds(width, { ...all, codes: false }))).toEqual([true, false])
    expect([447, 448].map((width) => beadsTableFolds(width, { ...all, actions: 2, fromPicture: true }))).toEqual([true, false])
  })
})
