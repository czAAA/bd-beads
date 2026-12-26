import { describe, expect, it } from 'vitest'
import { CHART, CHART_COLUMNS, CHART_ROWS, PROMISE_BEADS, chartBeads } from './coffeeChart'

describe("The pattern sheet's cup (ticket 1485)", () => {
  it('is 32 beads wide and 28 rows tall, every row whole', () => {
    expect([CHART_COLUMNS, CHART_ROWS]).toEqual([32, 28])
    expect(CHART.filter((row) => row.length !== CHART_COLUMNS)).toEqual([])
  })

  it('has exactly one promise for each of its colors', () => {
    expect(Object.values(PROMISE_BEADS).map(({ letter }) => letter).sort()).toEqual([...chartBeads.keys()].sort())
  })

  it("counts 458 beads among the seven promises", () => {
    const letters = Object.values(PROMISE_BEADS).map(({ letter }) => letter)
    expect(letters).toHaveLength(7)
    expect(letters.reduce((sum, letter) => sum + chartBeads.get(letter)!.length, 0)).toBe(458)
  })
})
