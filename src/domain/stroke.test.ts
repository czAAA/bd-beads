import { describe, expect, it } from 'vitest'
import type { GridPosition } from './grid'
import { strokeTo, type Stroke } from './stroke'

/** Beads of 10 px in one row, with no bead over `gap`. */
function row(gap: number[] = []) {
  return ({ x }: { x: number }): GridPosition | undefined => {
    const column = Math.floor(x / 10)
    return gap.includes(column) ? undefined : { row: 0, column }
  }
}

const columns = (beads: GridPosition[]) => beads.map((bead) => bead.column)
const onFirst: Stroke = { from: { x: 5, y: 5 }, last: { row: 0, column: 0 } }

describe('strokeTo', () => {
  it('misses no bead in a fast stroke', () => {
    const { crossed, start } = strokeTo(onFirst, { x: 95, y: 5 }, row())
    expect(columns(crossed)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(start).toBeUndefined()
  })

  it('goes on past a gap', () => {
    expect(columns(strokeTo(onFirst, { x: 45, y: 5 }, row([2])).crossed)).toEqual([1, 3, 4])
  })

  it('does not repeat a bead the stroke comes back to from a gap', () => {
    const inGap = strokeTo(onFirst, { x: 15, y: 5 }, row([1]))
    expect(inGap.crossed).toEqual([])
    expect(strokeTo(inGap.stroke, { x: 5, y: 5 }, row([1])).crossed).toEqual([])
  })

  it('starts a stroke begun on empty background at its first bead', () => {
    const { start, crossed, stroke } = strokeTo({ from: { x: 5, y: 5 }, last: undefined }, { x: 35, y: 5 }, row([0]))
    expect(start).toEqual({ row: 0, column: 1 })
    expect(columns(crossed)).toEqual([2, 3])
    expect(stroke).toEqual({ from: { x: 35, y: 5 }, last: { row: 0, column: 3 } })
  })
})
