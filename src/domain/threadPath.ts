import { colorAt } from './canvas'
import { frameGeometryOf } from './frameGeometryOf'
import type { FrameRef, GridPosition } from './grid'
import { beadsOfLayer, type Layered } from './layerRecord'
import { frameWeave } from './layerWeave'
import { pickUpOf } from './pickUp'
import { frameRowOrder } from './rowProgress'
import { loopThread, roundThread, strandThread, type LaidBead, type RowBeads, type ThreadWay } from './rowThread'
import { describeWeave } from './weave'

export interface ThreadPath extends ThreadWay {
  /** A bead of the pass and its middle, in the points' own units, to lay them on screen by. */
  from: { position: GridPosition; x: number; y: number }
}

/** The way the thread goes through the current pass; none where no needle stands. */
export function threadPathOf(project: Layered, ref: FrameRef): ThreadPath | undefined {
  const pickUp = pickUpOf(project, ref)
  if (!pickUp) return undefined
  const { pass, kind, positions } = pickUp
  const [order, geometry, colors] = [frameRowOrder(project, ref), frameGeometryOf(project, ref), beadsOfLayer(project, ref)!]
  const laid = (position: GridPosition): LaidBead => {
    const { box, angle } = geometry.place(position)!
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, width: box.width, height: box.height, angle, painted: colorAt(colors, position.row, position.column) !== null }
  }
  const beads = positions.map(laid)
  const painted = beads.filter((bead) => bead.painted)
  const first = painted[0]
  if (!first) return undefined
  const from = { position: positions[beads.indexOf(first)]!, x: first.x, y: first.y }
  if (kind === 'strand') return { ...strandThread(painted), from }
  if (kind === 'loop') return { ...loopThread(painted), from }

  const before = order.positionsOf(pass - 1).map(laid).filter((bead) => bead.painted)
  if (kind === 'round') return { ...roundThread(beads, before, order.faceOf?.(pass)?.map((stretch) => stretch.map(laid))), from }

  const ladder = order.isLadder?.(pass) ?? false
  const ends = beads.slice(beads.indexOf(first), beads.lastIndexOf(painted.at(-1)!) + 1)
  const stacks = order.stacksOf?.(pass)?.map((stack) => stack.map(laid)) ?? ends.map((bead) => [bead])
  // Read from the row beside it: the one before, or on the first row the next.
  const beside = ladder ? pass + 1 : pass - 1
  const other = (order.stepOf?.(beside)?.kind ?? 'row') === 'row' ? order.positionsOf(beside).map(laid) : []
  const grows = other.length > 0 ? between(ladder ? beads : other, ladder ? other : beads) : { x: Math.sin(first.angle), y: -Math.cos(first.angle) }
  const foundation = order.positionsOf(0).map(laid).filter((bead) => bead.painted)
  const row: RowBeads = { stacks, before, first: foundation, ladder, grows }
  return { ...describeWeave(frameWeave(project, ref)).rowThread(row), from }
}

function between(from: readonly LaidBead[], to: readonly LaidBead[]): { x: number; y: number } {
  const middle = (beads: readonly LaidBead[], way: 'x' | 'y') => beads.reduce((sum, bead) => sum + bead[way], 0) / beads.length
  return { x: middle(to, 'x') - middle(from, 'x'), y: middle(to, 'y') - middle(from, 'y') }
}
