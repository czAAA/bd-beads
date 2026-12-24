// @vitest-environment node
import { frameIdIn, FRAME_ID } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { beadCount, colorAt, type FrameSheet, withColors } from './canvas'
import { changeFrame, type FrameChange } from './changeFrame'
import { cellOfBead, positionsInRectangle } from './customSelection'
import { customFrameSize, frameLayoutOf, type FrameShapeId } from './frameShape'
import { layerSheet, onLayer } from './layers'
import { parseProjectsFile, serializeProject } from './projectFile'
import { frameWeave } from './layerWeave'
import { createProject } from './createProject'
import { isInFinishedRow, keepFinishedRows, moveToRow, rowProgressStarted } from './rowProgress'
import { paintCells } from './drawing'
import type { Project } from './project'
import { rotateFrame, rotateLayerSelection } from './rotate'
import { copyLayerSelection, paintLayerSelection, pasteLostCount, pasteOnLayer, pastedCellsOnLayer, selectAllSelection, type Selection } from './selection'
import { beadsOfLayer, frameOf } from './layerRecord'
import { withFrameSheet } from './frameSheet'
import { withLayers } from '../testUtils/layerFields'

const RED = '#ff0000'
const BLUE = '#0000ff'

const open = (): Project => {
  const project = withFrameSheet(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })) })
  return project
}

function changed(project: Project, change: FrameChange): Project {
  const result = changeFrame(project, change, frameIdIn(project))
  if (result.kind !== 'changed') throw new Error(`expected a change, got ${JSON.stringify(result)}`)
  return result.project
}

const custom = (shape: FrameShapeId, size: number) => changed(open(), { custom: { shape, size, centre: { row: 20, column: 30 } } })

/** Paints Frame positions (round, place in round) as a press on the Frame does. */
const paintFrame = (project: Project, positions: { row: number; column: number }[], color: string | null) =>
  onLayer(project, FRAME_ID, (view) => paintCells(view, positions, color))

/** Every position of the Frame's layout, by name. */
const allPositions = (project: Project) => frameLayoutOf(frameOf(project)!)!.positions.map(({ row, column }) => ({ row, column }))

/** The Selection Select all makes over the Frame. */
const everything = (project: Project): Selection => selectAllSelection(beadsOfLayer(project, 'canvas'), { row: 0, column: 0, rows: frameOf(project)!.rows, columns: frameOf(project)!.columns }, frameIdIn(project))!

/** A Selection of the Frame's cells, by their own rows and columns. */
const ofFrame = (_project: Project, top: number, left: number, rows: number, columns: number): Selection => ({ top, left, rows, columns, layer: FRAME_ID })

/** The Canvas cell a Paste aims at to land its anchor on a bead of the Frame. */
const aimedAt = (project: Project, bead: { row: number; column: number }) => ({ ...cellOfBead(layerSheet(project, FRAME_ID), bead), layer: FRAME_ID })

describe('a Selection over a Custom frame (ticket 0594)', () => {
  it.each(['triangle', 'kite'] as const)('holds each bead of a %s in one cell alone, the shift\'s half bead in none (ticket 1467)', (shape) => {
    const project = custom(shape, 4)
    const sheet = layerSheet(project, FRAME_ID)
    const { rows, columns } = frameOf(project)!
    const held = Array.from({ length: rows * columns }, (_, index) => positionsInRectangle(sheet, { top: Math.floor(index / columns), left: index % columns, rows: 1, columns: 1 })).flat()

    const names = (positions: { row: number; column: number }[]) => positions.map(({ row, column }) => `${row}:${column}`).sort()
    expect(names(held)).toEqual(names(allPositions(project)))
  })

  it('fills and clears every bead of the shape when it holds the whole Frame, from any panel', () => {
    const project = custom('triangle', 4)
    const filled = paintLayerSelection(project, everything(project), RED)
    expect(beadCount(frameOf(filled)!.beads)).toBe(allPositions(project).length)
    expect(beadCount(frameOf(paintLayerSelection(filled, everything(project), null))!.beads)).toBe(0)
  })

  it('holds the beads whose centres lie in the rectangle on screen, and none outside it', () => {
    const project = custom('warpedSquare', 5)
    const { rows, columns } = frameOf(project)!
    const filled = paintLayerSelection(project, ofFrame(project, 0, 0, Math.floor(rows / 2), columns), RED)
    const layout = frameLayoutOf(frameOf(project)!)!
    const painted = layout.positions.filter(({ row, column }) => colorAt(frameOf(filled)!.beads, row, column) === RED)
    expect(painted.length).toBeGreaterThan(0)
    expect(painted.length).toBeLessThan(layout.positions.length)
    // The top half on screen: every painted bead above every bead left empty.
    const lowestPainted = Math.max(...painted.map(({ y }) => y))
    const highestEmpty = Math.min(...layout.positions.filter((position) => !painted.includes(position)).map(({ y }) => y))
    expect(lowestPainted).toBeLessThan(highestEmpty)
  })
})

/** A Copy's anchor: its first painted bead in reading order on screen. */
function anchorOf(project: Project) {
  const layout = frameLayoutOf(frameOf(project)!)!
  return layout.positions.filter(({ row, column }) => colorAt(frameOf(project)!.beads, row, column)).sort((a, b) => a.y - b.y || a.x - b.x)[0]!
}

describe('Copy and Paste on a Custom frame (ticket 0594)', () => {
  /** A Star with a few beads of two colours on two of its arms. */
  const painted = () => paintFrame(paintFrame(custom('star', 4), [{ row: 3, column: 0 }, { row: 3, column: 1 }, { row: 1, column: 0 }], RED), [{ row: 3, column: 16 }, { row: 1, column: 8 }], BLUE)

  it('keeps each bead\'s place on screen: pasted back where it was, every bead lands on its own position', () => {
    const project = painted()
    const block = copyLayerSelection(project, everything(project))!
    expect(block.points).toHaveLength(5)
    const cleared = paintLayerSelection(project, everything(project), null)
    const pasted = pasteOnLayer(cleared, block, aimedAt(project, anchorOf(project)))
    expect(frameOf(pasted)!.beads).toEqual(frameOf(project)!.beads)
    expect(pasteLostCount(cleared, block, aimedAt(project, anchorOf(project)))).toEqual({ count: 0, loss: 'shape' })
  })

  it('lands a copy turned in paste mode by its places on screen, turned a quarter (ticket 1376)', () => {
    const block = copyLayerSelection(painted(), everything(painted()))!
    const places = (turned?: 1) => pastedCellsOnLayer(painted(), { ...block, ...(turned ? { turned } : {}) }, { row: 100, column: 100 })
    const tall = (cells: { row: number; column: number }[]) => Math.max(...cells.map(({ row }) => row)) - Math.min(...cells.map(({ row }) => row))
    const wide = (cells: { row: number; column: number }[]) => Math.max(...cells.map(({ column }) => column)) - Math.min(...cells.map(({ column }) => column))
    const onStar = pastedCellsOnLayer(painted(), { ...block, turned: 1 }, aimedAt(painted(), anchorOf(painted())))
    expect(onStar).not.toEqual(pastedCellsOnLayer(painted(), block, aimedAt(painted(), anchorOf(painted()))))
    // Onto the Canvas a Custom frame's block lands by its cells, which turn with it.
    expect([tall(places(1)), wide(places(1))]).toEqual([wide(places()), tall(places())])
  })

  it('drops the beads that land on a Seam or Off-shape, and counts them', () => {
    const project = painted()
    const block = copyLayerSelection(project, everything(project))!
    // Aimed at the Frame's top left corner, Off-shape: the block's beads reach past the shape.
    const corner = { row: 0, column: 0, layer: FRAME_ID }
    const lost = pasteLostCount(project, block, corner)
    expect(lost.loss).toBe('shape')
    expect(lost.count).toBeGreaterThan(0)
    const pasted = pasteOnLayer(paintLayerSelection(project, everything(project), null), block, corner)
    expect(beadCount(frameOf(pasted)!.beads)).toBe(5 - lost.count)
  })

  it('previews the beads a Paste would put down, by the Frame\'s own names', () => {
    const project = painted()
    const block = copyLayerSelection(project, everything(project))!
    const at = aimedAt(project, anchorOf(project))
    const preview = pastedCellsOnLayer(project, block, at)
    expect(preview).toHaveLength(5)
    expect(preview.every((cell) => cell.layer === FRAME_ID)).toBe(true)
  })

  it('pastes a Custom frame\'s copy onto the Canvas as a block of beads, and a Canvas block onto the shape', () => {
    const project = painted()
    const block = copyLayerSelection(project, everything(project))!
    const onCanvas = pasteOnLayer(project, block, { row: 100, column: 100 })
    expect(beadCount(beadsOfLayer(onCanvas, 'canvas'))).toBe(5)

    // Two beads side by side on the loom Canvas, pasted on a Warped Square's straight side away from its Seams.
    const square = custom('warpedSquare', 5)
    const canvasPainted = withLayers(square, { beads: withColors({}, [{ row: 100, column: 100, color: RED }, { row: 100, column: 101, color: BLUE }]) })
    const fromCanvas = copyLayerSelection(canvasPainted, { top: 100, left: 100, rows: 1, columns: 2, layer: 'canvas' })!
    const landed = pasteOnLayer(square, fromCanvas, aimedAt(square, { row: 3, column: 1 }))
    expect(beadCount(frameOf(landed)!.beads)).toBe(2)
    expect(colorAt(frameOf(landed)!.beads, 3, 1)).toBe(RED)
  })
})

describe('a Selection, Copy and Paste on a Kite (ticket 0874)', () => {
  it('selects the whole Kite, and pastes it back onto itself, every bead on its own position and none lost', () => {
    const kite = custom('kite', 9)
    const project = paintFrame(paintFrame(kite, allPositions(kite).filter(({ column }) => column % 2 === 0), RED), allPositions(kite).filter(({ column }) => column % 2 === 1), BLUE)
    expect(beadCount(frameOf(project)!.beads)).toBe(50)
    const block = copyLayerSelection(project, everything(project))!
    expect(block.points).toHaveLength(50)
    const cleared = paintLayerSelection(project, everything(project), null)
    expect(beadCount(frameOf(cleared)!.beads)).toBe(0)
    const at = aimedAt(project, anchorOf(project))
    expect(frameOf(pasteOnLayer(cleared, block, at))!.beads).toEqual(frameOf(project)!.beads)
    expect(pasteLostCount(cleared, block, at)).toEqual({ count: 0, loss: 'shape' })
  })
})

describe('Rotate on a Custom frame (ticket 0594)', () => {
  it('turns a Warped Square\'s beads a quarter onto its own positions, each round onto itself, none dropped', () => {
    const project = paintFrame(custom('warpedSquare', 4), [{ row: 3, column: 0 }, { row: 3, column: 1 }, { row: 1, column: 2 }], RED)
    const turned = rotateLayerSelection(project, everything(project))
    expect(turned.dropped).toBe(0)
    expect(beadCount(frameOf(turned.project)!.beads)).toBe(3)
    const rounds = (beads: FrameSheet | undefined) => allPositions(project).filter(({ row, column }) => colorAt(beads!.beads, row, column)).map(({ row }) => row).sort()
    expect(rounds(frameOf(turned.project))).toEqual([1, 3, 3])
    expect(frameOf(turned.project)!.beads).not.toEqual(frameOf(project)!.beads)
    expect(turned.selection.layer).toBe(FRAME_ID)
  })

  it('counts what a turn drops on a Seam or Off-shape, and what it lands on', () => {
    const project = paintFrame(custom('triangle', 6), allPositions(custom('triangle', 6)).filter(({ row }) => row >= 4), RED)
    const turned = rotateLayerSelection(project, everything(project))
    expect(turned.dropped).toBeGreaterThan(0)
    expect(beadCount(frameOf(turned.project)!.beads) + turned.dropped).toBe(beadCount(frameOf(project)!.beads))
  })
})

describe('Rotate Frame on a Custom frame (ticket 0594)', () => {
  it('turns the layout a quarter with its beads, swapping its sides round the same centre', () => {
    const project = paintFrame(custom('kite', 12), [{ row: 4, column: 0 }], RED)
    const turned = rotateFrame(project, frameIdIn(project))!
    const before = frameOf(project)!
    const after = frameOf(turned)!
    expect(after).toMatchObject({ shape: 'kite', quarterTurns: 1, beads: before.beads })
    // Laid by its layer's Bead, a Cube here (ticket 0874).
    expect({ rows: after.rows, columns: after.columns }).toEqual(customFrameSize('kite', { rows: 12 }, 1, {}, frameWeave(project, frameIdIn(project)).cell))
    const turnedLayout = frameLayoutOf(after)!
    const layout = frameLayoutOf(before)!
    expect(turnedLayout.width).toBeCloseTo(layout.height)
    expect(turnedLayout.positions[0]!.angle).toBeCloseTo(layout.positions[0]!.angle + Math.PI / 2)
    // It turns about its own centre, which stays where it is on the Table (spec 1234).
    expect(after.centre).toEqual(before.centre)
  })

  it('comes back as it was after four turns, and keeps its turn through the Project file', () => {
    const project = custom('star', 3)
    const once = rotateFrame(project, frameIdIn(project))!
    expect(parseProjectsFile(serializeProject(once)).projects).toEqual([once])
    const four = [1, 2, 3].reduce((turned) => rotateFrame(turned, frameIdIn(turned))!, once)
    expect(frameOf(four)!.quarterTurns).toBeUndefined()
    expect({ rows: frameOf(four)!.rows, columns: frameOf(four)!.columns }).toEqual({ rows: frameOf(project)!.rows, columns: frameOf(project)!.columns })
  })
})

describe('Row progress on a Custom frame (ticket 0594)', () => {
  it('locks the finished rounds against drawing, and holds the Frame still once a pass is done', () => {
    const project = moveToRow(custom('triangle', 4), 1, frameIdIn(custom('triangle', 4)))
    expect(rowProgressStarted(project, frameIdIn(project))).toBe(true)
    expect(isInFinishedRow(project, { row: 0, column: 2, layer: FRAME_ID }, frameIdIn(project))).toBe(true)
    expect(isInFinishedRow(project, { row: 1, column: 2, layer: FRAME_ID }, frameIdIn(project))).toBe(false)
    // A place past the Frame's columns is still a bead of round 3.
    expect(isInFinishedRow(moveToRow(project, 4, frameIdIn(project)), { row: 3, column: 11, layer: FRAME_ID }, frameIdIn(project))).toBe(true)
    const painted = paintFrame(project, [{ row: 0, column: 1 }, { row: 2, column: 1 }], RED)
    const kept = keepFinishedRows(project, painted)
    expect(colorAt(frameOf(kept)!.beads, 0, 1)).toBeNull()
    expect(colorAt(frameOf(kept)!.beads, 2, 1)).toBe(RED)
  })
})
