import { describe, expect, it } from 'vitest'
import { paintCells } from '../domain/drawing'
import { onLayer } from '../domain/layers'
import { projectFrame } from '../domain/projectExtent'
import { SECOND, twoFrames } from '../testUtils/twoFrames'
import { beadInSpace, spaceOf } from './space'

describe('a Frame bigger than the first one', () => {
  // The first Frame is 6 rows by 4 columns, the second 8 by 9, with a Canvas bead hidden under its far corner.
  const base = twoFrames(undefined, { rows: 8, columns: 9 })
  const { row, column } = projectFrame(base, SECOND)
  const corner = { row: row + 7, column: column + 8 }
  const project = onLayer(base, 'canvas', (canvas) => paintCells(canvas, [corner], '#ffff00'), { underFrame: () => true })

  it('is sized by its own rows and columns', () => {
    expect(spaceOf(project, false, SECOND)).toMatchObject({ rows: 8, columns: 9 })
    expect(spaceOf(project, true, SECOND)).toMatchObject({ rows: 8, columns: 9 })
  })

  it('shows none of the Canvas beads under it', () => {
    // The Canvas does hold the bead, so the null below is the Frame hiding it.
    expect(beadInSpace(project, spaceOf(project, true, SECOND), corner.row, corner.column, SECOND)).toBe('#ffff00')
    expect(beadInSpace(project, spaceOf(project, false, SECOND), 7, 8, SECOND)).toBeNull()
  })
})
