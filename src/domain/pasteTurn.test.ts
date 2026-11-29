// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { FRAME_ID } from '../testUtils/frameId'
import { withFrame } from '../testUtils/withFrame'
import { BEAD_CATALOG } from './beads'
import { withColors } from './canvas'
import { createProject } from './createProject'
import { frameGeometryOf } from './frameGeometryOf'
import { laidFrame } from './frameOrientation'
import type { GridPosition } from './grid'
import { canvasOf, frameById } from './layerRecord'
import { onLayer } from './layers'
import { rotateCanvas, rotateFrame } from './rotate'
import { copyLayerSelection, paintLayerSelection, pasteAimAtBead, pasteLostCount, pasteOnLayer, pastedCellsOnLayer, type Selection } from './selection'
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
  while (frameById(project, FRAME_ID)!.angle / 90 !== frameTurns) project = rotateFrame(project, 'keep', FRAME_ID)!
  return project
}

const whole = (project: Project): Selection => ({ top: 0, left: 0, rows: laidFrame(project, FRAME_ID)!.rows, columns: laidFrame(project, FRAME_ID)!.columns, layer: FRAME_ID })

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
      const { rows, columns } = laidFrame(empty, FRAME_ID)!
      // Aimed at the Frame's own cell: laid cells on a turned Frame, which a turned grid reads as screen places.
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
      // The block's anchor is the first bead as seen: aimed at its cell, every bead goes back where it was.
      const seen = (cell: GridPosition) => frameGeometryOf(project, FRAME_ID).place(cell)!.box
      const anchor = [...beads].sort((a, b) => seen(a).y - seen(b).y || seen(a).x - seen(b).x)[0]!
      const at = frameTurns ? pasteAimAtBead(project, { ...anchor, layer: FRAME_ID }) : { row: top + block.anchor.row, column: left + block.anchor.column, layer: FRAME_ID }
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
