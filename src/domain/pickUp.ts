import { colorAt } from './canvas'
import type { FrameRef, GridPosition } from './grid'
import { beadsOfLayer, frameById, type Layered } from './layerRecord'
import { frameWeave } from './layerWeave'
import { frameRowOrder, rowProgressOf } from './rowProgress'
import { describeWeave } from './weave'

/** Beads of one color picked up one after another, the first of them first; a null color is empty positions. */
interface ColorGroup {
  color: string | null
  positions: readonly GridPosition[]
}

export interface PickUp {
  pass: number
  kind: 'row' | 'round' | 'strand' | 'loop'
  /** In the order they go on the needle, empty positions too: as the Word chart lists the pass, but a loom row from its
   * other end. A Star's round has a face bead twice, once for each side. */
  positions: readonly GridPosition[]
  /** `positions` runs from the other end than the Word chart's line. */
  fromChartEnd?: boolean
  groups: readonly ColorGroup[]
  /** On a brick stitch Drop's block alone: the painted beads each stitch picks up. */
  stitches?: readonly (readonly GridPosition[])[]
}

/** The current pass as it goes on the needle; none for a join, or once every pass is done. */
export function pickUpOf(project: Layered, ref: FrameRef): PickUp | undefined {
  if (!frameById(project, ref)) return undefined
  const order = frameRowOrder(project, ref)
  const pass = rowProgressOf(project, ref)
  const kind = order.stepOf?.(pass)?.kind ?? 'row'
  if (pass >= order.count || kind === 'join') return undefined
  const beads = beadsOfLayer(project, ref)!
  const colorOf = ({ row, column }: GridPosition) => colorAt(beads, row, column)
  const listed = order.wordsOf?.(pass) ?? order.positionsOf(pass)
  // A brick Drop's block is picked up stack by stack, not row by row.
  const stacks = order.stacksOf?.(pass, listed)
  const fromChartEnd = kind === 'row' && describeWeave(frameWeave(project, ref)).needleFromChartEnd === true
  const positions = stacks?.flat() ?? (fromChartEnd ? [...listed].reverse() : listed)
  const groups = runsBy(positions, colorOf).map((run) => ({ color: colorOf(run[0]!), positions: run }))
  if (!stacks) return { pass, kind, positions, fromChartEnd, groups }
  const strung = stacks.map((stack) => stack.filter((position) => colorOf(position) !== null)).filter((stack) => stack.length > 0)
  // A row starts with two stacks in one stitch, but the ladder.
  const stitches = order.isLadder?.(pass) || strung.length < 2 ? strung : [strung.slice(0, 2).flat(), ...strung.slice(2)]
  return { pass, kind, positions, fromChartEnd, groups, stitches }
}

/** Cut where what `of` says changes. */
export function runsBy<T>(items: readonly T[], of: (item: T) => unknown): T[][] {
  const runs: T[][] = []
  for (const item of items) {
    const last = runs.at(-1)
    if (last && of(last[0]!) === of(item)) last.push(item)
    else runs.push([item])
  }
  return runs
}
