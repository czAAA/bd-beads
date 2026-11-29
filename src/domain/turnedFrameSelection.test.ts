import { FRAME_ID } from '../testUtils/frameId'
import { withFrame } from '../testUtils/withFrame'
import { describe, expect, it } from 'vitest'
import { createProject } from './createProject'
import { ownStep, seenMm } from './frameOrientation'
import { withFrameSheet } from './frameSheet'
import { frameById, beadsOfLayer } from './layerRecord'
import { layerSheet } from './layers'
import { selectableOn, frameSelectionArea, selectAllSelection, selectionBetween, selectionCells, copyLayerSelection, paintLayerSelection } from './selection'
import { moveLayerSelection } from './moveSelection'
import { colorAt } from './canvas'
import type { QuarterTurns } from './frameShape'

describe.each([1, 2, 3] as const)('a Selection on a peyote Frame turned %i quarters (ticket 1279)', (quarterTurns: QuarterTurns) => {
  const base = withFrame(createProject({ technique: 'peyote', beadId: 'toho-cube-1.5mm', size: { width: 20, height: 20, unit: 'beads' } }), { row: 0, column: 0, rows: 8, columns: 8 }, FRAME_ID)
  const ref = FRAME_ID
  const project = withFrameSheet(base, { ...frameById(base, ref)!, quarterTurns }, { frame: ref })
  const line = (column: number) => ({ ...selectionBetween({ row: 0, column }, { row: 7, column }), layer: ref })
  const sheet = layerSheet(project, ref)

  it('holds exactly one line of beads, whichever line it is, and one more per step', () => {
    for (let column = 0; column < 8; column += 1) {
      const cells = selectionCells(sheet, line(column), selectableOn(project, sheet))
      expect(cells).toHaveLength(8)
      expect(new Set(cells.map((cell) => cell.column))).toEqual(new Set([column]))
    }
  })

  it('paints, copies and moves that line alone', () => {
    const painted = paintLayerSelection(project, line(3), '#ff0000')
    expect(copyLayerSelection(painted, line(3))).toMatchObject({ rows: 8, columns: 1, turn: quarterTurns })
    expect(copyLayerSelection(painted, line(2))).toBeUndefined()
    const moved = moveLayerSelection(painted, line(3), 0, 2)!
    expect(colorAt(beadsOfLayer(moved.project, ref)!, 0, 5)).toBe('#ff0000')
    expect(colorAt(beadsOfLayer(moved.project, ref)!, 0, 3)).toBeNull()
  })

  it('selects all the Frame by its own rows and columns', () => {
    const frame = frameById(project, ref)
    expect(selectAllSelection({}, frameSelectionArea(project, ref), ref)).toMatchObject({ top: 0, left: 0, rows: frame?.rows, columns: frame?.columns })
  })
})

describe('what is seen on a turned Frame (ticket 1279)', () => {
  const frame = { quarterTurns: 1 as const }

  it('steps a Selection the way an arrow points: down the screen is along its own columns', () => {
    expect(ownStep(frame, 1, 0)).toEqual([0, 1])
    expect(ownStep(frame, 0, 1)).toEqual([-1, 0])
    expect(ownStep({ quarterTurns: 3 }, 1, 0)).toEqual([0, -1])
    expect(ownStep(undefined, 1, 0)).toEqual([1, 0])
  })

  it('measures width and height as seen', () => {
    expect(seenMm(frame, { widthMm: 3, heightMm: 5 })).toEqual({ widthMm: 5, heightMm: 3 })
  })
})
