// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { FRAME_ID } from '../testUtils/frameId'
import { withFrame } from '../testUtils/withFrame'
import { withLayers } from '../testUtils/layerFields'
import { forEachBead, withColors, type BeadMap } from './canvas'
import { createProject } from './createProject'
import type { GridPosition } from './grid'
import { beadsOfLayer, heldWeave } from './layerRecord'
import { onLayer } from './layers'
import { moveLayerSelection, stepMove } from './moveSelection'
import type { Project } from './project'
import { copyLayerSelection, pasteOnLayer, pasteLostCount, pastedCellsOnLayer, pieceSelectionOnLayer, stampedCells, type CopiedBlock } from './selection'
import { motifBlock, motifOf } from './shelf'
import { blockOnGrid } from './pasteTurn'
import { restaggered } from './stagger'
import { describeWeave, type Technique, type Weave } from './weave'

const RED = '#aa0000'
/** A blob whose lines are all different, so a sheared one cannot pass for it: 5 rows, 4 columns. */
const BLOB = [
  [0, 0], [0, 1], [1, 1], [1, 2], [2, 0], [2, 1], [3, 1], [3, 3], [3, 2], [4, 0],
].map(([row, column]) => ({ row: row!, column: column! }))

const CASES = [
  ['brick', 1],
  ['brick', 2],
  ['peyote', 1],
  ['peyote', 2],
] as const

const weaveFor = (technique: Technique, drop: number): Weave => ({ technique, techniqueSettings: { [`${technique}Drop`]: drop } })

const at = (cells: readonly GridPosition[], row: number, column: number): GridPosition[] => cells.map((cell) => ({ row: cell.row + row, column: cell.column + column }))

/** Where the beads are drawn, from the first of them in screen reading order: equal for two sets that touch alike. */
function shape(weave: Weave, cells: readonly GridPosition[]): string[] {
  const centres = cells.map((cell) => describeWeave(weave).center(cell, 1, 1))
  const left = Math.min(...centres.map(({ x }) => x))
  const top = Math.min(...centres.map(({ y }) => y))
  return centres.map(({ x, y }) => `${x - left},${y - top}`).sort()
}

function positions(beads: BeadMap | undefined): GridPosition[] {
  const found: GridPosition[] = []
  forEachBead(beads ?? {}, (row, column) => found.push({ row, column }))
  return found
}

function canvas(technique: Technique, drop: number, cells: readonly GridPosition[]): Project {
  const base = createProject({ technique, techniqueSettings: { [`${technique}Drop`]: drop }, beadId: 'toho-cube-1.5mm' })
  return withLayers(base, { beads: withColors({}, cells.map((cell) => ({ ...cell, color: RED }))) })
}

const copyAll = (project: Project, row: number, column: number): CopiedBlock =>
  copyLayerSelection(project, { top: row, left: column, rows: 5, columns: 4, layer: 'canvas' })!

describe.each(CASES)('a Paste keeps the shape (spec 1374), %s with a Drop of %i', (technique, drop) => {
  const weave = weaveFor(technique, drop)
  const OFFSETS = [-3, -2, -1, 0, 1, 2, 3, 4, 5]

  it.each([0, 1, 2, 3])('copied from line %i, at odd and even offsets', (from) => {
    const cells = at(BLOB, 10 + from, 10 + from)
    const block = copyAll(canvas(technique, drop, cells), 10 + from, 10 + from)
    for (const row of OFFSETS) {
      for (const column of OFFSETS) {
        const pasted = pastedCellsOnLayer(canvas(technique, drop, []), block, { row: 40 + row, column: 40 + column })
        expect(shape(weave, pasted), `${row},${column}`).toEqual(shape(weave, cells))
      }
    }
  })

  it('puts the anchor bead on the pointer, or with a Drop on the nearest line the shape can take', () => {
    const block = copyAll(canvas(technique, drop, at(BLOB, 10, 10)), 10, 10)
    const line = technique === 'brick' ? 'row' : 'column'
    for (const offset of OFFSETS) {
      const aim = { row: 40 + offset, column: 40 + offset }
      const pasted = pastedCellsOnLayer(canvas(technique, drop, []), block, aim)
      const landed = { ...aim, [line]: 10 + Math.round((aim[line] - 10) / drop) * drop }
      expect(pasted).toContainEqual(expect.objectContaining(landed))
    }
  })

  it('lands on its own beads where it was copied, and stamps what it previews', () => {
    const cells = at(BLOB, 11, 11)
    const project = canvas(technique, drop, cells)
    const block = copyAll(project, 11, 11)
    const anchor = { row: 11 + block.anchor.row, column: 11 + block.anchor.column }
    expect(pasteOnLayer(project, block, anchor)).toEqual(project)
    const aim = { row: 30 + drop, column: 30 + drop }
    const stamped = pasteOnLayer(canvas(technique, drop, []), block, aim)
    const preview = pastedCellsOnLayer(canvas(technique, drop, []), block, aim)
    const keys = (cells: readonly GridPosition[]) => cells.map(({ row, column }) => `${row},${column}`).sort()
    expect(keys(positions(beadsOfLayer(stamped, 'canvas')))).toEqual(keys(preview))
  })

  it('keeps the shape as a Motif, saved from an odd line', () => {
    const cells = at(BLOB, 10 + drop, 10 + drop)
    const project = canvas(technique, drop, cells)
    const motif = motifOf(project, 'canvas', copyAll(project, 10 + drop, 10 + drop), { id: 'm', name: 'M', addedAt: 0 })
    // Its first line is an unshifted one, so the cells alone say the shape (a Motif saved before stores them so too).
    expect(shape(weave, motif.cells)).toEqual(shape(weave, cells))
    for (const offset of OFFSETS) {
      const pasted = pastedCellsOnLayer(canvas(technique, drop, []), motifBlock(motif), { row: 40 + offset, column: 40 + offset })
      expect(shape(weave, pasted)).toEqual(shape(weave, cells))
    }
  })

  it('lands row for row on another Drop', () => {
    const block = copyAll(canvas(technique, drop, at(BLOB, 10, 10)), 10, 10)
    const other = weaveFor(technique, drop + 1)
    const landed = restaggered(block, other, { row: 1, column: 1 })
    expect(landed).toEqual({ block, at: { row: 1, column: 1 } })
  })
})

describe('brick and peyote with the same Drop (spec 1374)', () => {
  /** The cells' screen shape turned `quarters` clockwise. */
  function turnedShape(weave: Weave, cells: readonly GridPosition[], quarters: number): string[] {
    let points = cells.map((cell) => describeWeave(weave).center(cell, 1, 1))
    for (let step = 0; step < quarters; step += 1) points = points.map(({ x, y }) => ({ x: -y, y: x }))
    const left = Math.min(...points.map(({ x }) => x))
    const top = Math.min(...points.map(({ y }) => y))
    return points.map(({ x, y }) => `${x - left},${y - top}`).sort()
  }

  describe.each([1, 2])('a Drop of %i', (drop) => {
    it.each([
      ['brick', 'peyote', 1], ['brick', 'peyote', 3], ['peyote', 'brick', 1], ['peyote', 'brick', 3],
      ['brick', 'brick', 2], ['peyote', 'peyote', 2],
    ] as const)('from %s onto %s after %i quarter turns, exactly', (from, to, quarters) => {
      for (const line of [10, 11, 12, 13]) {
        const cells = at(BLOB, line, line)
        const block = copyAll(canvas(from, drop, cells), line, line)
        const weave = weaveFor(to, drop)
        // The layer lies `quarters` turns short of the block's, so the block is turned that far to be seen as it was.
        const turned = blockOnGrid({ ...block, turn: quarters }, 0, weave)
        for (const aim of [40, 41, 42, 43]) {
          const landed = restaggered(turned, weave, { row: aim, column: aim })
          expect(shape(weave, stampedCells(landed.block, landed.at))).toEqual(turnedShape(weaveFor(from, drop), cells, quarters))
        }
      }
    })
  })
})

describe.each(CASES)('a Piece move keeps the shape (spec 1374), %s with a Drop of %i', (technique, drop) => {
  const weave = weaveFor(technique, drop)
  // A Piece: every bead of it touches another, whatever the stagger.
  const PIECE = [0, 1, 2, 3, 4].flatMap((row) => [0, 1].map((column) => ({ row, column }))).concat({ row: 4, column: 2 }, { row: 2, column: 2 })

  it.each([10, 11])('from line %i, every step there and back', (from) => {
    const project = canvas(technique, drop, at(PIECE, from, from))
    const selection = pieceSelectionOnLayer(project, { row: from, column: from })!
    expect(heldWeave(project, 'canvas').technique).toBe(technique)
    for (const [down, across] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const step = stepMove(project, selection, down, across)
      const moved = moveLayerSelection(project, selection, step.rows, step.columns)!
      expect(Math.abs(step.rows) + Math.abs(step.columns)).toBeLessThanOrEqual(drop)
      expect(shape(weave, positions(beadsOfLayer(moved.project, 'canvas')))).toEqual(shape(weave, at(PIECE, from, from)))
      expect(moved.selection.cells!.length).toBe(selection.cells!.length)
      expect(shape(weave, moved.selection.cells!)).toEqual(shape(weave, selection.cells!))
      const back = moveLayerSelection(moved.project, moved.selection, -step.rows, -step.columns)!
      expect(back.project.layers).toEqual(project.layers)
      expect(back.selection).toEqual(selection)
    }
  })

  it('takes no step along the stagger that would split a Drop', () => {
    const project = canvas(technique, drop, at(PIECE, 10, 10))
    const selection = pieceSelectionOnLayer(project, { row: 10, column: 10 })!
    const along = technique === 'brick' ? [1, 0] : [0, 1]
    expect(moveLayerSelection(project, selection, along[0]!, along[1]!) !== undefined).toBe(drop === 1)
  })
})

describe('a move or Paste whose drift leaves the Frame (spec 1374)', () => {
  // A 5x5 brick Frame with two beads against its left edge, the upper one on a shifted row.
  const base = createProject({ technique: 'brick', beadId: 'toho-cube-1.5mm' })
  const project = withFrame(base, { row: 0, column: 0, rows: 5, columns: 5 }, FRAME_ID)
  const framed = onLayer(project, FRAME_ID, ({ beads }) => withColors(beads, [1, 2].map((row) => ({ row, column: 0, color: RED }))))

  it('refuses the move', () => {
    const selection = pieceSelectionOnLayer(framed, { row: 1, column: 0, layer: FRAME_ID })!
    // One row down, the lower bead, leaving its unshifted row, drifts left off the Frame.
    expect(moveLayerSelection(framed, selection, 1, 0)).toBeUndefined()
    expect(moveLayerSelection(framed, selection, 1, 1)).toBeDefined()
  })

  it('clips the Paste', () => {
    const block = copyLayerSelection(framed, { top: 1, left: 0, rows: 2, columns: 1, layer: FRAME_ID })!
    const aim = { row: 2, column: 0, layer: FRAME_ID }
    expect(pastedCellsOnLayer(framed, block, aim)).toHaveLength(1)
    expect(pasteLostCount(framed, block, aim)).toEqual({ count: 1, loss: 'edge' })
  })
})
