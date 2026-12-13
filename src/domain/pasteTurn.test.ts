// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { FRAME_ID } from '../testUtils/frameId'
import { withFrame } from '../testUtils/withFrame'
import { BEAD_CATALOG } from './beads'
import { withColors } from './canvas'
import { createProject } from './createProject'
import { frameGeometryOf } from './frameGeometryOf'
import type { GridPosition } from './grid'
import { canvasOf, frameById } from './layerRecord'
import { onLayer } from './layers'
import { rotateCanvas, rotateFrame } from './rotate'
import { copyLayerSelection, paintLayerSelection, frameSelectionArea, pasteLostCount, pasteOnLayer, pastedCellsOnLayer, type CopiedBlock, type Selection } from './selection'
import { turnedKind, type BlockTurn } from './pasteTurn'
import { tablePointOf } from './sheets'
import type { Project } from './project'
import type { Technique } from './weave'

const bead = BEAD_CATALOG.find((each) => each.id === 'toho/cube/1.5mm')!
const TECHNIQUES: Technique[] = ['loom', 'peyote', 'brick']
const QUARTERS = [0, 1, 2, 3]
const RED = '#ff0000'
const RUN = [0, 1, 2, 3, 4, 5].map((row) => ({ row, column: 2, color: RED }))

/** A Project with a 10x10 Frame holding a run of 6 beads, its layers lying at the given quarter turns. */
function turned(technique: Technique, canvasTurns: number, frameTurns: number): Project {
  let project = createProject({ technique, beadId: bead.id, size: { width: 30, height: 30, unit: 'mm' } })
  project = { ...project, layers: [{ ...canvasOf(project), orientation: 0 }] }
  project = withFrame(project, { row: 0, column: 0, rows: 10, columns: 10 }, FRAME_ID)
  project = onLayer(project, FRAME_ID, ({ beads }) => withColors(beads, RUN))
  for (let turn = 0; turn < canvasTurns; turn++) project = rotateCanvas(project)
  while (frameById(project, FRAME_ID)!.angle / 90 !== frameTurns) project = rotateFrame(project, FRAME_ID)!
  return project
}

const whole = (project: Project): Selection => ({ top: 0, left: 0, rows: frameSelectionArea(project, FRAME_ID)!.rows, columns: frameSelectionArea(project, FRAME_ID)!.columns, layer: FRAME_ID })

type Point = { x: number; y: number }

function direction(points: Point[]): 'vertical' | 'horizontal' {
  const span = (values: number[]) => Math.max(...values) - Math.min(...values)
  return span(points.map(({ y }) => y)) > span(points.map(({ x }) => x)) ? 'vertical' : 'horizontal'
}

/** Which way the Frame's beads at `cells` run on screen. */
const onFrame = (project: Project, cells: GridPosition[]) => direction(cells.map((cell) => frameGeometryOf(project, FRAME_ID).place(cell)!.box))
const onCanvas = (project: Project, cells: GridPosition[]) => direction(cells.map((cell) => tablePointOf(project, cell)))

describe.each(TECHNIQUES)('a Paste keeps the direction seen, in %s (ticket 1272)', (technique) => {
  describe.each(QUARTERS)('Canvas turned %i', (canvasTurns) => {
    it.each(QUARTERS)('from the Frame turned %i onto the Canvas', (frameTurns) => {
      const project = turned(technique, canvasTurns, frameTurns)
      const block = copyLayerSelection(project, whole(project))!
      const pasted = pastedCellsOnLayer(project, block, { row: 100, column: 100 })
      expect(pasted).toHaveLength(RUN.length)
      expect(onCanvas(project, pasted)).toBe(onFrame(project, RUN))
      expect(pasteLostCount(project, block, { row: 100, column: 100 }).count).toBe(0)
    })

    it.each(QUARTERS)('from the Canvas onto the Frame turned %i', (frameTurns) => {
      const base = turned(technique, canvasTurns, frameTurns)
      // Four beads, so they fit the Frame whichever end the anchor bead ends up at.
      const cells = RUN.slice(0, 4).map(({ row }) => ({ row: row + 100, column: 100 }))
      const painted = onLayer(base, 'canvas', ({ beads }) => withColors(beads, cells.map((cell) => ({ ...cell, color: RED }))))
      const block = copyLayerSelection(painted, { top: 100, left: 100, rows: 4, columns: 1, layer: 'canvas' })!
      const empty = paintLayerSelection(painted, whole(painted), null)
      const { rows, columns } = frameSelectionArea(empty, FRAME_ID)!
      const at = { row: Math.floor(rows / 2), column: Math.floor(columns / 2), layer: FRAME_ID }
      const pasted = pastedCellsOnLayer(empty, block, at)
      expect(pasted).toHaveLength(cells.length)
      expect(onFrame(empty, pasted)).toBe(onCanvas(painted, cells))
    })
  })

  // Odd origins: a staggered block's beads keep their half-bead shifts, which a block trimmed to its box can't say.
  const ORIGINS = [[0, 0], [2, 3], [3, 2], [3, 3]]
  describe.each(ORIGINS)('a scattered copy from row %i, column %i', (top, left) => {
    it.each(QUARTERS)('lands back on its own beads, the Frame turned %i', (frameTurns) => {
      const beads = [[0, 0], [0, 1], [1, 2], [2, 0], [3, 3], [4, 1]].map(([row, column]) => ({ row: top + row!, column: left + column!, color: RED }))
      const base = turned(technique, 1, frameTurns)
      const project = onLayer(base, FRAME_ID, (sheet) => withColors(withColors(sheet.beads, RUN.map((cell) => ({ ...cell, color: null }))), beads))
      const block = copyLayerSelection(project, whole(project))!
      const cleared = paintLayerSelection(project, whole(project), null)
      const at = { row: top + block.anchor.row, column: left + block.anchor.column, layer: FRAME_ID }
      expect(frameById(pasteOnLayer(cleared, block, at), FRAME_ID)!.beads).toEqual(frameById(project, FRAME_ID)!.beads)
    })
  })

  it('turns a Custom frame\'s copy, upright on screen, onto a turned Canvas without turning it twice', () => {
    const project = turned(technique, 1, 0)
    const copied = copyLayerSelection(project, whole(project))!
    // A Custom frame's block: cells as they lie on screen, with their places, and no turn.
    const asSeen = { ...copied, points: RUN.map(({ row }) => ({ x: 0, y: row, color: RED })) }
    expect(asSeen.turn).toBeUndefined()
    expect(onCanvas(project, pastedCellsOnLayer(project, asSeen, { row: 100, column: 100 }))).toBe('vertical')
  })
})

/** The beads as pairs that touch, named by colour: what a turn or a Paste keeps when it keeps the shape. */
function touching(project: Project, cells: (GridPosition & { color: string })[]): string[] {
  const at = cells.map((cell) => ({ color: cell.color, box: frameGeometryOf(project, FRAME_ID).place(cell)!.box }))
  const gap = (a: (typeof at)[number], b: (typeof at)[number]) => Math.hypot(a.box.x + a.box.width / 2 - b.box.x - b.box.width / 2, a.box.y + a.box.height / 2 - b.box.y - b.box.height / 2)
  const reach = 1.2 * Math.max(...at.map(({ box }) => Math.max(box.width, box.height)))
  return at.flatMap((a) => at.filter((b) => a.color < b.color && gap(a, b) < reach).map((b) => `${a.color}${b.color}`)).sort()
}

// A scatter with a different colour a bead, spread over lines of both shifts.
const SCATTER = [[0, 0], [0, 1], [1, 1], [2, 0], [3, 1], [3, 2]].map(([row, column], index) => ({ row: row! + 4, column: column! + 4, color: `#00000${index + 1}` }))

describe('a copy turned in paste mode (ticket 1376)', () => {
  const painted = (technique: Technique, frameTurns: number) => {
    const base = turned(technique, 0, frameTurns)
    return onLayer(base, FRAME_ID, (sheet) => withColors(withColors(sheet.beads, RUN.map((cell) => ({ ...cell, color: null }))), SCATTER))
  }
  const copyOf = (project: Project) => copyLayerSelection(project, whole(project))!
  const stamped = (project: Project, block: CopiedBlock, row = 4) => pastedCellsOnLayer(project, block, { row, column: 4, layer: FRAME_ID })

  it.each(TECHNIQUES)('four turns are the copy as taken, in %s', (technique) => {
    const project = painted(technique, 0)
    const block = copyOf(project)
    expect(stamped(project, { ...block, turned: 0 })).toEqual(stamped(project, block))
    const beads = (turns: BlockTurn) => stamped(project, { ...block, turned: turns }).map(({ color }) => color).sort()
    for (const turns of [1, 2, 3] as const) expect(beads(turns)).toEqual(SCATTER.map(({ color }) => color))
  })

  it.each([4, 5])('brick keeps its beads touching as copied through a half turn, on row %i', (row) => {
    const project = painted('brick', 0)
    const taken = touching(project, SCATTER)
    expect(taken).not.toHaveLength(0)
    expect(touching(project, stamped(project, { ...copyOf(project), turned: 2 }, row))).toEqual(taken)
  })

  it.each([1, 3] as const)('brick turned %i quarters lands exactly on a quarter-turned brick Frame and on peyote', (turns) => {
    const project = painted('brick', 0)
    const block = { ...copyOf(project), turned: turns }
    const taken = touching(project, SCATTER)
    for (const row of [4, 5]) {
      // Each lies with its stagger crosswise to the copy's, so only the turned copy can keep the shape.
      const quarterTurned = turned('brick', 0, 1)
      expect(touching(quarterTurned, stamped(quarterTurned, block, row))).toEqual(taken)
      expect(touching(quarterTurned, stamped(quarterTurned, copyOf(project), row))).not.toEqual(taken)
      const peyote = turned('peyote', 0, 0)
      expect(touching(peyote, stamped(peyote, block, row))).toEqual(taken)
    }
  })

  it('turns a Custom frame\'s copy by its places on screen, and a Motif in its own rows and columns', () => {
    const project = turned('loom', 0, 0)
    const copied = copyOf(project)
    const asSeen = { ...copied, points: RUN.map(({ row }) => ({ x: 0, y: row, color: RED })) }
    const motif = { ...copied, onGrid: true }
    for (const block of [asSeen, motif]) {
      expect(onCanvas(project, pastedCellsOnLayer(project, block, { row: 100, column: 100 }))).toBe('vertical')
      expect(onCanvas(project, pastedCellsOnLayer(project, { ...block, turned: 1 }, { row: 100, column: 100 }))).toBe('horizontal')
    }
  })

  it('turns the kind of the beads with an odd quarter, for a Custom frame\'s parts', () => {
    const block = { ...copyOf(painted('brick', 0)), kind: { technique: 'brick', direction: 'across' } as const }
    expect(turnedKind({ ...block, turned: 1 })!.direction).toBe('down')
    expect(turnedKind({ ...block, turned: 2 })!.direction).toBe('across')
  })
})
