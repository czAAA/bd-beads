import { describe, expect, it } from 'vitest'
import { beadsFromColors } from '../domain/canvas'
import { createProject } from '../domain/createProject'
import { firstFrameId, layerOf, withLayer } from '../domain/layerRecord'
import { frameRowOrder } from '../domain/rowProgress'
import { fillOrder, filledTo } from './demoFill'

/** A peyote Frame 4 wide and 3 tall, every bead but its first row's last two. */
function demo() {
  const project = createProject({ technique: 'peyote', beadId: 'miyuki/delica/11-0', size: { unit: 'beads', width: 4, height: 3 } })
  const rows = [
    ['#111111', '#222222', null, null],
    ['#333333', '#444444', '#555555', '#666666'],
    ['#777777', '#888888', '#999999', '#aaaaaa'],
  ]
  return withLayer(project, firstFrameId(project), { beads: beadsFromColors(rows) })
}

describe('a live demo’s fill (ticket 1397)', () => {
  it('fills every bead of the Frame once, pass by pass in the order they are woven, skipping empty positions', () => {
    const project = demo()
    const order = fillOrder(project)
    const passes = frameRowOrder(project, firstFrameId(project))
    expect(order).toHaveLength(10)
    expect(new Set(order.map(({ row, column }) => `${row},${column}`)).size).toBe(10)
    expect(order.map((position) => passes.passAt(position))).toEqual([...order.map((position) => passes.passAt(position))].sort((a, b) => a - b))
  })

  it('shows only the first beads of the order, then the whole Frame', () => {
    const project = demo()
    const order = fillOrder(project)
    const beadsAt = (count: number) => layerOf(filledTo(project, order, count), firstFrameId(project))!.beads
    expect(beadsAt(0)).toEqual({})
    const [first] = order
    expect(beadsAt(1)).toEqual({ [first!.row]: { [first!.column]: layerOf(project, firstFrameId(project))!.beads[first!.row]![first!.column] } })
    expect(beadsAt(order.length)).toEqual(layerOf(project, firstFrameId(project))!.beads)
  })
})
