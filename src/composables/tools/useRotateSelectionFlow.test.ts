import { frameIdIn, FRAME_ID } from '../../testUtils/frameId'
import { describe, expect, it, vi } from 'vitest'
import { shallowRef } from 'vue'
import { colorAt, forEachBead, withColors, type BeadMap } from '../../domain/canvas'
import { createProject } from '../../domain/createProject'
import { moveToRow } from '../../domain/rowProgress'
import type { Project } from '../../domain/project'
import type { Selection } from '../../domain/selection'
import { en } from '../../i18n/en'
import { editHarness } from '../../testUtils/editHarness'
import { useRotateSelectionFlow } from './useRotateSelectionFlow'
import { useSelectionGesture } from './useSelectionGesture'
import { beadsOfLayer, frameOf } from '../../domain/layerRecord'
import { frameSheetOf, withLayers } from '../../testUtils/layerFields'

const GREEN = '#00aa00'
const RED = '#e63746'
const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 2, unit: 'beads' } })
/** A 1 x 3 strip of red beads at row 10, in a Frame all round it: the Frame\'s own beads, since it lies over the Canvas. */
const strip: Selection = { top: 10, left: 10, rows: 1, columns: 3 }
/** The same strip as the Frame's own cells (its first row and column are 0, 0 wherever it lies). */
const frameStrip: Selection = { ...strip, layer: FRAME_ID }
const framed: Project = withLayers(base, {
// And one bead above the strip, so the rows from the Frame's first are woven too.
  frame: { technique: 'loom' as const, row: 0, column: 0, rows: 40, columns: 40, beads: withColors({}, [{ row: 0, column: 30, color: RED }, ...[10, 11, 12].map((column) => ({ row: 10, column, color: RED }))]) },
  beads: {},
})

function setup(project: Project | null = framed, selection: Selection | null = strip) {
  const harness = editHarness(project ?? undefined)
  const deps = {
    edit: harness.edit,
    currentProject: harness.currentProject,
    selection: shallowRef<Selection | undefined>(selection ?? undefined),
    announce: vi.fn(),
    showToast: vi.fn(),
    onUndo: vi.fn(),
    messages: () => en,
    locale: () => 'en' as const,
  }
  return { deps, harness, ...useRotateSelectionFlow(deps) }
}

/** Where the beads are drawn, from the leftmost and topmost: the lines along `staggered` sit half a bead along. */
function seen(beads: BeadMap, staggered: 'rows' | 'columns'): string[] {
  const points: [number, number][] = []
  forEachBead(beads, (row, column) => points.push(staggered === 'rows' ? [column + (row % 2) / 2, row] : [column, row + (column % 2) / 2]))
  const left = Math.min(...points.map(([x]) => x))
  const top = Math.min(...points.map(([, y]) => y))
  return points.map(([x, y]) => `${x - left},${y - top}`).sort()
}

describe('useRotateSelectionFlow', () => {
  it('turns the Selection as one drawing step, leaves the Frame, and Undo brings the old beads back', () => {
    const { deps, harness, onRotate } = setup(framed, frameStrip)
    onRotate()

    expect(deps.selection.value).toMatchObject({ top: 9, left: 11, rows: 3, columns: 1, layer: FRAME_ID })
    expect(frameOf(harness.project)).toMatchObject({ rows: 40, columns: 40, centre: frameOf(framed)!.centre, angle: frameOf(framed)!.angle })
    expect(harness.resetAfterFrameChange).not.toHaveBeenCalled()
    expect(colorAt(frameOf(harness.project)!.beads, 10, 10)).toBeNull()
    expect(colorAt(frameOf(harness.project)!.beads, 9, 11)).toBe(RED)
    expect(beadsOfLayer(harness.project, 'canvas')).toBe(beadsOfLayer(framed, 'canvas'))

    harness.history.onUndo()
    expect(frameSheetOf(harness.project)).toEqual(frameSheetOf(framed))
    expect(harness.history.canUndo.value).toBe(false)
  })

  it('only announces it when it covered no bead', () => {
    const { deps, onRotate } = setup(framed, frameStrip)
    onRotate()
    expect(deps.announce).toHaveBeenCalledWith('Selection rotated')
    expect(deps.showToast).not.toHaveBeenCalled()
  })

  it('says so once when it covered beads, with an Undo that undoes the one step', () => {
    const covering: Project = withLayers(framed, { frame: { ...frameOf(framed)!, beads: withColors(frameOf(framed)!.beads, [{ row: 9, column: 11, color: GREEN }, { row: 11, column: 11, color: GREEN }]) } })
    const { deps, harness, onRotate } = setup(covering, frameStrip)
    onRotate()

    expect(deps.showToast).toHaveBeenCalledTimes(1)
    const [id, text, tone, action] = deps.showToast.mock.calls[0]!
    expect(id).toBe('selection-rotated')
    expect(text).toBe(en.frame.rotateCoveredMessage)
    expect(tone).toBe('info')
    action.run()
    expect(deps.onUndo).toHaveBeenCalledTimes(1)

    harness.history.onUndo()
    expect(frameSheetOf(harness.project)).toEqual(frameSheetOf(covering))
  })

  it('drops what the turn would put outside the Frame, and says nothing for it', () => {
    // The Frame\'s top edge is row 10: the turn\'s top bead would stand on row 9, which the Frame does not hold.
    const edge: Project = withLayers(framed, { frame: { technique: 'loom' as const, row: 10, column: 0, rows: 30, columns: 40, beads: withColors({}, [0, 1, 2].map((column) => ({ row: 0, column: 10 + column, color: RED }))) } })
    const { deps, harness, onRotate } = setup(edge, { ...frameStrip, top: 0 })
    onRotate()
    expect(Object.values(frameOf(harness.project)!.beads).flatMap((row) => Object.keys(row))).toHaveLength(2)
    expect(deps.showToast).not.toHaveBeenCalled()
  })

  it('turns the Canvas\'s beads for a Selection that begins on the Canvas, and leaves the Frame', () => {
    const sketch: Project = withLayers(framed, { frame: { technique: 'loom' as const, row: 30, column: 30, rows: 4, columns: 4, beads: {} }, beads: withColors({}, [10, 11, 12].map((column) => ({ row: 10, column, color: RED }))) })
    const { harness, onRotate } = setup(sketch)
    onRotate()
    expect(colorAt(beadsOfLayer(harness.project, 'canvas'), 9, 11)).toBe(RED)
    expect(frameOf(harness.project)).toBe(frameOf(sketch))
  })

  it('turns a Selection clear of finished passes once rows are marked done, on the Frame or the Canvas (ticket 0647)', () => {
    const { harness, onRotate } = setup(moveToRow(framed, 1, frameIdIn(framed)), frameStrip)
    onRotate()
    expect(colorAt(frameOf(harness.project)!.beads, 9, 11)).toBe(RED)

    const sketch: Project = moveToRow(withLayers(framed, { frame: { technique: 'loom' as const, row: 30, column: 30, rows: 4, columns: 4, beads: {} }, beads: withColors({}, [10, 11, 12].map((column) => ({ row: 10, column, color: RED }))) }), 4, frameIdIn(withLayers(framed, { frame: { technique: 'loom' as const, row: 30, column: 30, rows: 4, columns: 4, beads: {} }, beads: withColors({}, [10, 11, 12].map((column) => ({ row: 10, column, color: RED }))) })))
    const onCanvas = setup(sketch)
    onCanvas.onRotate()
    expect(colorAt(beadsOfLayer(onCanvas.harness.project, 'canvas'), 9, 11)).toBe(RED)
  })

  it('does nothing with no Selection, no Project, or a Selection that reaches into finished rows (ticket 0647)', () => {
    const reached = moveToRow(framed, 11, frameIdIn(framed))
    for (const [project, selection] of [[framed, null], [null, frameStrip], [reached, frameStrip]] as const) {
      const { harness, onRotate } = setup(project, selection)
      onRotate()
      expect(harness.replaceProject).not.toHaveBeenCalled()
      expect(harness.history.canUndo.value).toBe(false)
    }
  })

  it('makes an exact half turn on brick stitch, the second turn going on from the beads first selected (spec 1374)', () => {
    const beads = [[0, 0], [1, 0], [2, 0], [2, 1]].map(([row, column]) => ({ row: 10 + row!, column: 10 + column!, color: RED }))
    const brick = withLayers(base, { technique: 'brick', frame: undefined, beads: withColors({}, beads) })
    const start: Selection = { top: 10, left: 10, rows: 3, columns: 2 }
    const { deps, harness, onRotate } = setup(brick, start)
    onRotate()
    onRotate()

    // As seen: (0,0) (0.5,1) (0,2) (1,2), half turned.
    expect(seen(beadsOfLayer(harness.project, 'canvas')!, 'rows')).toEqual(['0,0', '0.5,1', '1,0', '1,2'])

    onRotate()
    onRotate()
    expect(beadsOfLayer(harness.project, 'canvas')).toEqual(beadsOfLayer(brick, 'canvas'))
    expect(deps.selection.value).toMatchObject(start)
  })

  it('turns a piece pasted from brick stitch onto peyote into the shape it was copied with (spec 1374)', () => {
    const beads = [[0, 0], [0, 1], [1, 0], [2, 0]].map(([row, column]) => ({ row: 10 + row!, column: 10 + column!, color: RED }))
    const brick = withLayers(base, { technique: 'brick', frame: undefined, beads: withColors({}, beads) })
    const peyote = withLayers(base, { technique: 'peyote', orientation: 0, frame: undefined, beads: {} })
    const harness = editHarness(brick)
    const gesture = useSelectionGesture(harness.currentProject, harness.edit, () => {})
    gesture.selection.value = { top: 10, left: 10, rows: 3, columns: 2 }
    gesture.copy()
    harness.replaceProject(peyote)
    gesture.pasteAt({ row: 20, column: 21 })
    const selection = shallowRef<Selection | undefined>({ top: 19, left: 20, rows: 5, columns: 4 })
    const { onRotate } = useRotateSelectionFlow({ ...setup().deps, edit: harness.edit, currentProject: harness.currentProject, selection, pasted: gesture.pasted })
    onRotate()

    // A quarter turn clockwise of the brick shape. As seen on brick: (0,0) (1,0) (0.5,1) (0,2), turned: (2,0) (2,1) (1,0.5) (0,0).
    expect(seen(beadsOfLayer(harness.project, 'canvas')!, 'columns')).toEqual(['0,0', '1,0.5', '2,0', '2,1'])
  })
})
