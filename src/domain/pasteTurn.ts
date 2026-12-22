import { nearestQuarterTurn } from './canvasOrientation'
import { turnedGrid } from './frameShape'
import type { LayoutPoint } from './frameLayout'
import type { Layer } from './grid'
import { canvasOf, type Layered } from './layerRecord'
import type { BeadKind } from './partGrid'
import type { LayerSheet } from './layers'
import type { CopiedBlock } from './selection'
import { turnedStagger } from './stagger'
import { describeWeave, type Weave } from './weave'

// A Paste lies the way the copied beads looked: a block remembers the turn of the rows and columns it holds and is
// turned to the layer it lands on.

/** Clockwise from upright. */
export type BlockTurn = 0 | 1 | 2 | 3

export const quarters = (turns: number): BlockTurn => (((turns % 4) + 4) % 4) as BlockTurn

/** A Custom frame's beads are copied and landed by their places on screen, so it counts as upright. */
export function layerTurn(project: Layered, layer: Layer, { frame }: LayerSheet): BlockTurn {
  if (layer === 'canvas') return quarters(nearestQuarterTurn(canvasOf(project).orientation) / 90)
  return frame && turnedGrid(frame) ? quarters(frame.quarterTurns ?? 0) : 0
}

/** Its stagger turns with it, its anchor stays the same bead. Always turn the block as copied or first selected,
 * then `restaggered` it where it lands. Its screen places are left behind: only a grid reads a turned block. */
export function turnedBlock(block: CopiedBlock, turns: number, weave: Weave): CopiedBlock {
  const description = describeWeave(weave)
  let { rows, columns, colors, anchor, stagger } = block
  for (let step = 0; step < turns; step += 1) {
    const next: (string | null)[][] = Array.from({ length: columns }, () => Array.from({ length: rows }, () => null))
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const to = description.turned({ row, column }, { rows, columns })
        next[to.row]![to.column] = colors[row]![column] ?? null
      }
    }
    stagger = stagger && turnedStagger(stagger, rows)
    ;[rows, columns, colors, anchor] = [columns, rows, next, description.turned(anchor, { rows, columns })]
  }
  return { rows, columns, colors, anchor, ...(stagger ? { stagger } : {}) }
}

// A hover asks for the same turned block at every bead, so each is turned once (ticket 0675).
const laid = new WeakMap<CopiedBlock, Map<string, CopiedBlock>>()

/** `turn` is the layer's; adds what the maker asked in Paste mode. The same block where its rows and columns lie as
 * the ones it was copied from. */
export function blockOnGrid(block: CopiedBlock, turn: BlockTurn, weave: Weave): CopiedBlock {
  const turns = quarters((block.onGrid ? 0 : (block.turn ?? 0) - turn) + (block.turned ?? 0))
  if (turns === 0) return block
  const key = `${turns} ${weave.technique} ${JSON.stringify(weave.techniqueSettings ?? {})}`
  const known = laid.get(block) ?? new Map<string, CopiedBlock>()
  laid.set(block, known)
  const found = known.get(key) ?? turnedBlock(block, turns, weave)
  known.set(key, found)
  return found
}

/** An odd quarter in Paste mode turns their thread. */
export function turnedKind({ kind, turned = 0 }: CopiedBlock): BeadKind | undefined {
  return kind && turned % 2 ? { ...kind, direction: kind.direction === 'down' ? 'across' : 'down' } : kind
}

/** From the anchor bead, in a block's own rows and columns. */
export function onScreen<P extends LayoutPoint>(points: readonly P[], turn: BlockTurn = 0): P[] {
  // A quarter turn clockwise with y down: right becomes down.
  return points.map((point) => {
    let { x, y } = point
    for (let step = 0; step < turn; step += 1) [x, y] = [-y, x]
    return { ...point, x, y }
  })
}
