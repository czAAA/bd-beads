import { frameIdIn } from '../../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { changeFrame } from '../../domain/changeFrame'
import { colorAt } from '../../domain/canvas'
import { beadColorAt } from '../../domain/layerBeads'
import { deleteAll } from '../../domain/drawing'
import { createProject } from '../../domain/createProject'
import { moveToRow, rowProgressOf, rowProgressOn } from '../../domain/rowProgress'
import { replaceBead } from '../../domain/projectBead'
import type { Project } from '../../domain/project'
import { BEAD_CATALOG } from '../../domain/beads'
import { addedColorId } from '../../domain/palette'
import { editHarness } from '../../testUtils/editHarness'
import { paintAt } from '../../testUtils/layers'
import { beadsOfLayer, canvasOf, frameOf } from '../../domain/layerRecord'
import { coversOf } from '../../domain/sheets'
import { frameSheetOf, withLayers } from '../../testUtils/layerFields'

const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })
const frame = frameOf(base)!
// The Frame's own rectangle, which `set` is given in (its first row and column 0).
const own = { row: 0, column: 0, rows: frame.rows, columns: frame.columns }
// Where the Frame lies on the Canvas's positions (spec 1234).
const placed = coversOf(base)[0]!.frame
const inside = (row: number, column: number) => ({ row: placed.row + row, column: placed.column + column })
const marginCell = { row: placed.row - 1, column: placed.column }

function paint(project: Project, at: { row: number; column: number }, color: string | null = '#ff0000') {
  return paintAt(project, [at], color)
}

describe('useEdit', () => {
  it('changes nothing, takes no Undo step and counts no bead while the Project is open in another tab (ticket 0937)', () => {
    const ctx = editHarness(base, { readOnly: () => true })
    expect(ctx.edit('drawing', (project) => paint(project, inside(0, 0)))).toEqual({ kind: 'unchanged' })
    ctx.editing.beginStroke()
    ctx.editing.strokeStep((project) => paint(project, inside(1, 0)))
    ctx.editing.endStroke()

    expect(ctx.replaceProject).not.toHaveBeenCalled()
    expect(ctx.history.canUndo.value).toBe(false)
    expect(ctx.counted.beads).toBe(0)
  })

  describe('a drawing edit', () => {
    it('adds a color its beads show and the Palette lacks (a Paste from another Project), in the same Undo step (ticket 1124)', () => {
      const ctx = editHarness(base)
      ctx.edit('drawing', (project) => paint(project, inside(0, 0), '#123456'))
      expect(ctx.project.palette).toContain(addedColorId('#123456'))
      expect(ctx.project.paletteLetters?.['#123456']).toBeDefined()
      ctx.history.onUndo()
      expect(ctx.project.palette).toEqual(base.palette)
    })

    it('lands on the Project, and Undo brings it back', () => {
      const ctx = editHarness(base)
      const outcome = ctx.edit('drawing', (project) => paint(project, inside(0, 0)))

      expect(outcome).toEqual({ kind: 'applied' })
      expect(beadColorAt(ctx.project, inside(0, 0).row, inside(0, 0).column)).toBe('#ff0000')

      ctx.history.onUndo()
      expect(frameOf(ctx.project)!.beads).toEqual(frameOf(base)!.beads)
      ctx.history.onRedo()
      expect(beadColorAt(ctx.project, inside(0, 0).row, inside(0, 0).column)).toBe('#ff0000')
    })

    it('is no Undo step when it leaves no effect', () => {
      const ctx = editHarness(base)
      expect(ctx.edit('drawing', (project) => project)).toEqual({ kind: 'unchanged' })
      expect(ctx.history.canUndo.value).toBe(false)
      expect(ctx.replaceProject).not.toHaveBeenCalled()
    })

    it('leaves finished rows alone and keeps the rest of the edit', () => {
      const woven = moveToRow(base, 1, frameIdIn(base))
      const ctx = editHarness(woven)
      ctx.edit('drawing', (project) => paintAt(project, [inside(0, 0), inside(1, 0)], '#ff0000'))

      expect(beadColorAt(ctx.project, inside(0, 0).row, inside(0, 0).column)).toBeNull()
      expect(beadColorAt(ctx.project, inside(1, 0).row, inside(1, 0).column)).toBe('#ff0000')
    })

    it('is refused when it only touched finished rows, and says why (ticket 0848)', () => {
      const ctx = editHarness(moveToRow(base, 1, frameIdIn(base)))
      expect(ctx.edit('drawing', (project) => paint(project, inside(0, 0)))).toEqual({ kind: 'unchanged' })
      expect(ctx.history.canUndo.value).toBe(false)
      expect(ctx.onRowsHeld).toHaveBeenCalledTimes(1)
    })

    it('says nothing of rows marked done when it keeps off them', () => {
      const ctx = editHarness(moveToRow(base, 1, frameIdIn(base)))
      ctx.edit('drawing', (project) => paint(project, inside(1, 0)))
      ctx.edit('drawing', (project) => paint(project, marginCell))
      expect(ctx.onRowsHeld).not.toHaveBeenCalled()
    })

    it('drops what lands in the margin, but erasing there still works', () => {
      const ctx = editHarness(base)
      expect(ctx.edit('drawing', (project) => paint(project, marginCell))).toEqual({ kind: 'unchanged' })

      const withMarginBead: Project = withLayers(base, { beads: beadsOfLayer(paint(base, marginCell), 'canvas') })
      const erasing = editHarness(withMarginBead)
      expect(erasing.edit('drawing', (project) => paint(project, marginCell, null))).toEqual({ kind: 'applied' })
      expect(colorAt(beadsOfLayer(erasing.project, 'canvas'), marginCell.row, marginCell.column)).toBeNull()
    })
  })

  describe('a frame change', () => {
    it('applies it once, resets the session once, and Undo restores the Frame', () => {
      const ctx = editHarness(base)
      const outcome = ctx.edit('frame', (project) => changeFrame(project, { set: { ...own, rows: frame.rows + 1 } }, frameIdIn(project)))

      expect(outcome).toEqual({ kind: 'applied' })
      expect(frameOf(ctx.project)).toMatchObject({ rows: frame.rows + 1, columns: frame.columns })
      expect(ctx.resetAfterFrameChange).toHaveBeenCalledTimes(1)

      ctx.history.onUndo()
      expect(frameOf(ctx.project)).toEqual(frame)
    })

    it('hands back the refusal and records nothing', () => {
      const ctx = editHarness(moveToRow(base, 1, frameIdIn(base)))
      expect(ctx.edit('frame', (project) => changeFrame(project, { set: { row: 0, column: 0, rows: 2, columns: 2 } }, frameIdIn(project)))).toEqual({ kind: 'refused', reason: 'locked' })
      expect(ctx.history.canUndo.value).toBe(false)
      expect(ctx.resetAfterFrameChange).not.toHaveBeenCalled()
    })

    it('Remove Frame with passes done is one Undo step that brings back the Frame and the passes (ticket 426)', () => {
      const woven = moveToRow(base, 2, frameIdIn(base))
      const ctx = editHarness(woven)
      expect(ctx.edit('frame', (project) => changeFrame(project, { remove: true }, frameIdIn(project)))).toEqual({ kind: 'applied' })
      expect(frameOf(ctx.project)).toBeUndefined()
      expect(rowProgressOn(ctx.project, frameIdIn(ctx.project))).toBe(false)
      expect(rowProgressOf(ctx.project, frameIdIn(ctx.project))).toBe(0)

      ctx.history.onUndo()
      expect(frameSheetOf(ctx.project)).toEqual(frameSheetOf(woven))
      expect(rowProgressOf(ctx.project, frameIdIn(ctx.project))).toEqual(rowProgressOf(woven, frameIdIn(woven)))
      expect(ctx.history.canUndo.value).toBe(false)
    })

    it('says unchanged when the Frame already is what was asked', () => {
      const ctx = editHarness(base)
      expect(ctx.edit('frame', (project) => changeFrame(project, { set: own }, frameIdIn(project)))).toEqual({ kind: 'unchanged' })
      expect(ctx.resetAfterFrameChange).not.toHaveBeenCalled()
    })
  })

  describe('a held frame change (ticket 0640)', () => {
    const grow = (by: number) => (project: Project) => changeFrame(project, { set: { ...own, rows: frame.rows + by } }, frameIdIn(project))

    it('lands at once each time, and is one Undo step once settled', () => {
      const ctx = editHarness(base)
      expect(ctx.editing.hold(grow(1))).toEqual({ kind: 'applied' })
      expect(ctx.editing.hold(grow(2))).toEqual({ kind: 'applied' })
      expect(frameOf(ctx.project)).toMatchObject({ rows: frame.rows + 2 })
      expect(ctx.replaceProject).toHaveBeenCalledTimes(2)
      expect(ctx.resetAfterFrameChange).toHaveBeenCalledTimes(2)
      expect(ctx.history.canUndo.value).toBe(false)

      ctx.editing.settle()
      ctx.history.onUndo()
      expect(frameOf(ctx.project)).toEqual(frame)
      expect(ctx.history.canUndo.value).toBe(false)
    })

    it('is settled first by another edit, a stroke, Undo and Redo, so the steps stay in order', () => {
      const ctx = editHarness(base)
      ctx.editing.hold(grow(1))
      ctx.edit('drawing', (project) => paint(project, inside(0, 0)))
      ctx.history.onUndo()
      expect(beadColorAt(ctx.project, inside(0, 0).row, inside(0, 0).column)).toBeNull()
      expect(frameOf(ctx.project)).toMatchObject({ rows: frame.rows + 1 })
      ctx.history.onUndo()
      expect(frameOf(ctx.project)).toEqual(frame)

      ctx.editing.hold(grow(1))
      ctx.editing.beginStroke()
      ctx.editing.endStroke()
      ctx.history.onUndo()
      expect(frameOf(ctx.project)).toEqual(frame)

      ctx.history.onRedo()
      ctx.editing.hold(grow(2))
      ctx.history.onUndo()
      expect(frameOf(ctx.project)).toMatchObject({ rows: frame.rows + 1 })
    })

    it('is no Undo step when it came back to where it began, or its Project is no longer open', () => {
      const ctx = editHarness(base)
      ctx.editing.hold(grow(1))
      ctx.editing.hold(grow(0))
      ctx.editing.settle()
      expect(ctx.history.canUndo.value).toBe(false)

      ctx.editing.hold(grow(1))
      ctx.replaceProject(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 2, height: 2, unit: 'beads' } }))
      ctx.editing.settle()
      expect(ctx.history.canUndo.value).toBe(false)
    })

    it('hands back a refusal and holds nothing', () => {
      const ctx = editHarness(moveToRow(base, 1, frameIdIn(base)))
      expect(ctx.editing.hold(grow(1))).toEqual({ kind: 'refused', reason: 'locked' })
      ctx.editing.settle()
      expect(ctx.history.canUndo.value).toBe(false)
    })
  })

  describe('a held exempt change (ticket 1470)', () => {
    const wear = (color: string) => (project: Project) => paintAt(project, [inside(0, 0)], color)

    it('lands at once each time, is one Undo step once settled, and leaves the Frame\'s session alone', () => {
      const ctx = editHarness(base)
      expect(ctx.editing.holdExempt(wear('#aaaaaa'))).toEqual({ kind: 'applied' })
      expect(ctx.editing.holdExempt(wear('#bbbbbb'))).toEqual({ kind: 'applied' })
      expect(beadColorAt(ctx.project, inside(0, 0).row, inside(0, 0).column)).toBe('#bbbbbb')
      expect(ctx.resetAfterFrameChange).not.toHaveBeenCalled()
      expect(ctx.history.canUndo.value).toBe(false)

      ctx.editing.settle()
      ctx.history.onUndo()
      expect(beadColorAt(ctx.project, inside(0, 0).row, inside(0, 0).column)).toBeNull()
      expect(ctx.history.canUndo.value).toBe(false)
    })

    it('is an Undo step when only the Palette changed', () => {
      const ctx = editHarness(base)
      ctx.editing.holdExempt((project) => ({ ...project, palette: project.palette.slice(1) }))
      ctx.editing.settle()
      ctx.history.onUndo()
      expect(ctx.project.palette).toEqual(base.palette)
    })
  })

  describe('an exempt edit', () => {
    it('Delete all clears finished rows too, as one Undo step', () => {
      const painted = paint(moveToRow(base, 1, frameIdIn(base)), inside(1, 0))
      const woven: Project = withLayers(painted, { frame: { ...frameOf(painted)!, beads: { ...frameOf(painted)!.beads, ...frameOf(paint(base, inside(0, 0)))!.beads } } })
      const ctx = editHarness(woven)
      expect(ctx.edit('exempt', deleteAll)).toEqual({ kind: 'applied' })
      expect(frameOf(ctx.project)!.beads).toEqual({})
      expect(rowProgressOf(ctx.project, frameIdIn(ctx.project))).toBe(0)

      ctx.history.onUndo()
      expect(frameOf(ctx.project)!.beads).toEqual(frameOf(woven)!.beads)
      expect(rowProgressOf(ctx.project, frameIdIn(ctx.project))).toEqual(rowProgressOf(woven, frameIdIn(woven)))
    })

    it('Replace Bead swaps only the Bead, and Undo swaps it back', () => {
      const other = BEAD_CATALOG.find((bead) => bead.id !== canvasOf(base).beadId)!
      const ctx = editHarness(base)
      ctx.edit('exempt', (project) => replaceBead(project, other))
      expect(frameOf(ctx.project)!.beadId).toBe(other.id)

      ctx.history.onUndo()
      expect(frameOf(ctx.project)!.beadId).toBe(canvasOf(base).beadId)
    })
  })

  describe('a cancelled stroke', () => {
    it('puts the baseline back with no Undo step, and keeps what Redo held', () => {
      const ctx = editHarness(base)
      ctx.edit('drawing', (project) => paint(project, inside(1, 1)))
      ctx.history.onUndo()
      expect(ctx.history.canRedo.value).toBe(true)

      ctx.editing.beginStroke()
      for (const column of [0, 1, 2]) {
        ctx.editing.strokeStep((project) => paint(project, inside(0, column)))
      }
      ctx.editing.cancelStroke()

      expect(frameOf(ctx.project)!.beads).toEqual(frameOf(base)!.beads)
      expect(ctx.history.canUndo.value).toBe(false)
      expect(ctx.history.canRedo.value).toBe(true)
      expect(ctx.flushPendingSave).toHaveBeenCalled()
    })

    it('is a no-op when no stroke is running, or when the stroke changed nothing', () => {
      const ctx = editHarness(base)
      ctx.editing.cancelStroke()
      ctx.editing.beginStroke()
      ctx.editing.cancelStroke()

      expect(ctx.replaceProject).not.toHaveBeenCalled()
      expect(ctx.history.canUndo.value).toBe(false)
    })

    it('leaves nothing for endStroke to record', () => {
      const ctx = editHarness(base)
      ctx.editing.beginStroke()
      ctx.editing.strokeStep((project) => paint(project, inside(0, 0)))
      ctx.editing.cancelStroke()
      ctx.editing.endStroke()

      expect(ctx.history.canUndo.value).toBe(false)
    })
  })

  describe('a stroke', () => {
    it('is one Undo step and one save however many cells it paints', () => {
      const ctx = editHarness(base)
      ctx.editing.beginStroke()
      for (const column of [0, 1, 2]) {
        ctx.editing.strokeStep((project) => paint(project, inside(0, column)))
      }
      expect(ctx.replaceProject).toHaveBeenCalledTimes(3)
      expect(ctx.replaceProject).toHaveBeenCalledWith(expect.anything(), { deferSave: true })
      expect(ctx.history.canUndo.value).toBe(false)
      expect(ctx.flushPendingSave).not.toHaveBeenCalled()

      ctx.editing.endStroke()
      expect(ctx.flushPendingSave).toHaveBeenCalledTimes(1)
      ctx.history.onUndo()
      expect(frameOf(ctx.project)!.beads).toEqual(frameOf(base)!.beads)
      expect(ctx.history.canUndo.value).toBe(false)
    })

    it('across finished rows leaves them alone', () => {
      const ctx = editHarness(moveToRow(base, 1, frameIdIn(base)))
      ctx.editing.beginStroke()
      ctx.editing.strokeStep((project) => paint(project, inside(0, 0)))
      ctx.editing.strokeStep((project) => paint(project, inside(1, 0)))
      ctx.editing.endStroke()

      expect(beadColorAt(ctx.project, inside(0, 0).row, inside(0, 0).column)).toBeNull()
      expect(beadColorAt(ctx.project, inside(1, 0).row, inside(1, 0).column)).toBe('#ff0000')
    })

    it('says once a stroke that rows marked done held it, however many of their beads it crossed (ticket 0848)', () => {
      const ctx = editHarness(moveToRow(base, 1, frameIdIn(base)))
      for (let stroke = 0; stroke < 2; stroke++) {
        ctx.editing.beginStroke()
        for (const column of [0, 1, 2]) ctx.editing.strokeStep((project) => paint(project, inside(0, column)))
        ctx.editing.endStroke()
      }
      expect(ctx.onRowsHeld).toHaveBeenCalledTimes(2)
    })

    it('that changed nothing is no Undo step, but still flushes', () => {
      const ctx = editHarness(base)
      ctx.editing.beginStroke()
      ctx.editing.strokeStep((project) => paint(project, marginCell))
      ctx.editing.endStroke()

      expect(ctx.history.canUndo.value).toBe(false)
      expect(ctx.flushPendingSave).toHaveBeenCalledTimes(1)
    })

    it('ending with none running only flushes', () => {
      const ctx = editHarness(base)
      ctx.editing.endStroke()
      expect(ctx.history.canUndo.value).toBe(false)
      expect(ctx.flushPendingSave).toHaveBeenCalledTimes(1)
    })
  })

  it('does nothing with no Project open', () => {
    const ctx = editHarness(undefined)
    expect(ctx.edit('drawing', (project) => project)).toEqual({ kind: 'unchanged' })
    ctx.editing.beginStroke()
    ctx.editing.strokeStep((project) => project)
    ctx.history.onUndo()
    expect(ctx.replaceProject).not.toHaveBeenCalled()
  })

  it('Undo replays history without the lock: it can restore a finished row', () => {
    const ctx = editHarness(base)
    ctx.edit('drawing', (project) => paint(project, inside(0, 0)))
    ctx.replaceProject(moveToRow(ctx.project, 2, frameIdIn(ctx.project)))

    ctx.history.onUndo()
    expect(frameOf(ctx.project)!.beads).toEqual(frameOf(base)!.beads)
  })
})

describe('useEdit and Beads since last file (ticket 0796)', () => {
  it('reports each Undo step with the state it led to: an Edit and a stroke add, Undo takes off, Redo puts back', () => {
    const ctx = editHarness(base)
    ctx.edit('drawing', (project) => paintAt(project, [inside(0, 0), inside(0, 1)], '#ff0000'))
    ctx.editing.beginStroke()
    ctx.editing.strokeStep((project) => paint(project, inside(1, 0)))
    ctx.editing.strokeStep((project) => paint(project, inside(1, 1)))
    ctx.editing.endStroke()
    expect(ctx.counted.beads).toBe(4)

    ctx.history.onUndo()
    expect(ctx.counted.beads).toBe(2)
    ctx.history.onRedo()
    expect(ctx.counted.beads).toBe(4)
  })

  it('counts Clear all beads, but not Replace bead or a cancelled stroke', () => {
    const ctx = editHarness(paint(base, inside(0, 0)))
    ctx.editing.beginStroke()
    ctx.editing.strokeStep((project) => paint(project, inside(2, 2)))
    ctx.editing.cancelStroke()
    ctx.edit('exempt', (project) => replaceBead(project, BEAD_CATALOG.find((bead) => bead.id !== canvasOf(project).beadId)!))
    expect(ctx.counted.beads).toBe(0)

    ctx.edit('exempt', deleteAll)
    expect(ctx.counted.beads).toBe(1)
  })
})
