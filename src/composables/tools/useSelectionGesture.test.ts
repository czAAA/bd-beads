import { frameIdIn, FRAME_ID } from '../../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { isProxy } from 'vue'
import { editHarness } from '../../testUtils/editHarness'
import { useSelectionGesture } from './useSelectionGesture'
import { BEAD_CATALOG } from '../../domain/beads'
import { createProject } from '../../domain/createProject'
import { withFrame } from '../../testUtils/withFrame'
import { paintAt } from '../../testUtils/layers'
import { beadCount } from '../../domain/canvas'
import { changeFrame } from '../../domain/changeFrame'
import { frameLayoutOf } from '../../domain/frameShape'
import { onLayer } from '../../domain/layers'
import { paintCells } from '../../domain/drawing'
import type { Project } from '../../domain/project'
import { stampCells, type PasteLoss } from '../../domain/selection'
import { frameGrid } from '../../testUtils/frameGrid'
import { beadsOfLayer, frameOf } from '../../domain/layerRecord'
import { withFrameSheet } from '../../domain/frameSheet'
import { withLayers } from '../../testUtils/layerFields'
import { MIRROR_OFF, type MirrorSetting } from '../../domain/mirror'

const cubeBeadId = BEAD_CATALOG[0]!.id
const RED = '#e63746'
const BLUE = '#2f6fed'

/** 4 columns x 4 rows, loom. */
function makeProject(): Project {
  return createProject({ technique: 'loom', beadId: cubeBeadId, size: { width: 6, height: 6, unit: 'mm' } })
}

function paintedProject(): Project {
  return paintAt(makeProject(), [{ row: 0, column: 0 }], RED)
}

function setup(project: Project | null = makeProject(), mirror: MirrorSetting = MIRROR_OFF) {
  const clipped: number[] = []
  const losses: PasteLoss[] = []
  const harness = editHarness(project ?? undefined)
  const gesture = useSelectionGesture(
    harness.currentProject,
    harness.edit,
    (count, loss) => {
      clipped.push(count)
      losses.push(loss)
    },
    () => mirror,
  )
  /** Counts the Edits that landed on the Project. */
  return { gesture, commitGridChange: harness.replaceProject, harness, clipped, losses }
}

/** A one-bead Selection the only way a press makes one (ticket 0868): a drag out to the next bead and back. */
function dragOneBead(gesture: ReturnType<typeof setup>['gesture'], row: number, column: number) {
  gesture.beginPress(row, column)
  gesture.extendPress(row, column + 1)
  gesture.extendPress(row, column)
  gesture.endPress()
}

/** Drags a Selection over the top-left cell and copies it, which arms paste mode (ticket 437). */
function copyTopLeft(gesture: ReturnType<typeof setup>['gesture']) {
  dragOneBead(gesture, 0, 0)
  gesture.copy()
}

describe('useSelectionGesture', () => {
  it('starts with no Selection', () => {
    expect(setup().gesture.selection.value).toBeUndefined()
  })

  describe('a Select press', () => {
    it('marks nothing while the press stays on its bead, a wobble on it included (ticket 0868)', () => {
      const { gesture } = setup()

      gesture.beginPress(1, 2)
      expect(gesture.extendPress(1, 2)).toBe(false)

      expect(gesture.selection.value).toBeUndefined()
    })

    it('a tap beside the Selection drops it and selects nothing (ticket 0868)', () => {
      const { gesture } = setup()
      gesture.beginPress(0, 0)
      gesture.extendPress(1, 1)
      gesture.endPress()

      gesture.beginPress(3, 3)
      gesture.extendPress(3, 3)
      gesture.endPress()

      expect(gesture.selection.value).toBeUndefined()
    })

    it('a press the first finger of a pinch began is forgotten, the Selection kept (ticket 0868)', () => {
      const { gesture } = setup()
      gesture.beginPress(0, 0)
      gesture.extendPress(1, 1)
      gesture.endPress()
      const before = gesture.selection.value

      gesture.beginPress(3, 3)
      gesture.cancelPress()
      gesture.endPress()

      expect(gesture.selection.value).toBe(before)
    })

    it('a tap with no Selection does nothing (ticket 0868)', () => {
      const { gesture, commitGridChange } = setup(paintedProject())

      gesture.beginPress(0, 0)
      gesture.endPress()

      expect(gesture.selection.value).toBeUndefined()
      expect(commitGridChange).not.toHaveBeenCalled()
    })

    it('a drag beside the Selection starts a new one from the press\'s bead (ticket 0868)', () => {
      const { gesture } = setup()
      gesture.beginPress(0, 0)
      gesture.extendPress(1, 1)
      gesture.endPress()

      gesture.beginPress(3, 3)
      gesture.extendPress(3, 4)
      gesture.endPress()

      expect(gesture.selection.value).toMatchObject({ top: 3, left: 3, rows: 1, columns: 2 })
    })

    it('a drag out and back to the press\'s bead selects that one bead (ticket 0868)', () => {
      const { gesture } = setup()

      dragOneBead(gesture, 2, 1)

      expect(gesture.selection.value).toMatchObject({ top: 2, left: 1, rows: 1, columns: 1 })
      expect(gesture.resume('mark')).toBe(true)
    })

    it('grows the Selection to wherever the drag has reached, in either direction', () => {
      const { gesture } = setup()

      gesture.beginPress(2, 2)
      gesture.extendPress(0, 1)

      expect(gesture.selection.value).toMatchObject({ top: 0, left: 1, rows: 3, columns: 2 })
    })

    it('does nothing with no Project open', () => {
      const { gesture } = setup(null)

      gesture.beginPress(0, 0)
      gesture.extendPress(1, 1)

      expect(gesture.selection.value).toBeUndefined()
    })

    it('a drag ending commits nothing', () => {
      const { gesture, commitGridChange } = setup()

      gesture.beginPress(0, 0)
      gesture.extendPress(1, 1)
      gesture.endPress()

      expect(commitGridChange).not.toHaveBeenCalled()
    })

    it('in Mirror mode marks out the Area with the same drag, refused on the Frame and leaving the clipboard alone (ADR 0082)', () => {
      const { gesture } = setup(paintedProject())
      copyTopLeft(gesture)
      gesture.dismissPaste()

      gesture.beginPress(0, 0, undefined, true)
      expect(gesture.selection.value).toBeUndefined()
      gesture.beginPress(20, 1, undefined, true)
      gesture.extendPress(22, 4)
      expect(gesture.selection.value).toMatchObject({ top: 20, left: 1, rows: 3, columns: 4 })
      expect(gesture.hasClipboard()).toBe(true)
      gesture.beginPress(20, 1)
      gesture.extendPress(21, 1)
      expect(gesture.hasClipboard()).toBe(false)
    })

    it('in Mirror mode sticks the Area to Fitting sizes for the kept settings, the pressed corner kept, and tells the shell what was asked (ticket 1028)', () => {
      const kept: MirrorSetting = { ...MIRROR_OFF, mode: 'repeat', axes: { ...MIRROR_OFF.axes, leftRight: true }, counts: { leftRight: 2, topBottom: 1 }, place: null }
      const { gesture } = setup({ ...makeProject(), mirror: kept })
      gesture.beginPress(20, 5, undefined, true)
      gesture.extendPress(21, 2)
      expect(gesture.selection.value).toMatchObject({ top: 20, left: 0, rows: 2, columns: 6 })
      gesture.extendPress(21, 0)
      expect(gesture.selection.value).toMatchObject({ top: 20, left: 0, rows: 2, columns: 6 })
      gesture.endPress()
      expect(gesture.lastMarked()).toEqual({ asked: { row: 20, column: 0, rows: 2, columns: 6 }, from: { leftRight: 'last', topBottom: 'first' } })
      gesture.beginPress(20, 1)
      gesture.extendPress(21, 3)
      gesture.endPress()
      expect(gesture.selection.value).toMatchObject({ columns: 3 })
      expect(gesture.lastMarked()).toBeUndefined()
    })

    it('ignores a move or an end with no press in progress', () => {
      const { gesture, commitGridChange } = setup()

      gesture.extendPress(1, 1)
      gesture.endPress()

      expect(gesture.selection.value).toBeUndefined()
      expect(commitGridChange).not.toHaveBeenCalled()
    })
  })

  describe('Copy and Paste by click', () => {
    it('Copy clears the Selection and arms paste mode at once (ticket 437)', () => {
      const project = paintedProject()
      const { gesture } = setup(project)
      dragOneBead(gesture, 0, 0)

      expect(gesture.copy()).toBe(true)

      expect(gesture.selection.value).toBeUndefined()
      expect(gesture.hasClipboard()).toBe(true)
      expect(gesture.pasteProjectionActive.value).toBe(true)
      expect(stampCells(gesture.pastePreviewStamp(project, { row: 2, column: 2 })!)).toEqual([{ row: 2, column: 2, color: RED, layer: FRAME_ID }])
      expect(gesture.pastePreviewCells(project, { row: 2, column: 2 })).toEqual([])
    })

    it('Copy of a Selection with no drawn bead copies nothing and keeps the Selection', () => {
      const { gesture } = setup(paintedProject())
      dragOneBead(gesture, 3, 3)

      expect(gesture.copy()).toBe(false)

      expect(gesture.hasClipboard()).toBe(false)
      expect(gesture.pasteProjectionActive.value).toBe(false)
      expect(gesture.selection.value).toBeDefined()
    })

    it('Cut copies, clears the Selection and arms paste mode, as Copy does (ticket 447)', () => {
      const { gesture } = setup(paintedProject())
      dragOneBead(gesture, 0, 0)

      expect(gesture.cut()).toBe(true)

      expect(gesture.hasClipboard()).toBe(true)
      expect(gesture.pasteProjectionActive.value).toBe(true)
      expect(gesture.selection.value).toBeUndefined()
    })

    it('armPaste turns paste mode back on without stamping, and refuses with an empty clipboard (ticket 447)', () => {
      const { gesture, harness } = setup(paintedProject())
      expect(gesture.armPaste()).toBe(false)
      dragOneBead(gesture, 0, 0)
      gesture.copy()
      gesture.dismissPaste()
      expect(gesture.pasteProjectionActive.value).toBe(false)
      const before = harness.project

      expect(gesture.armPaste()).toBe(true)

      expect(gesture.pasteProjectionActive.value).toBe(true)
      expect(harness.project).toBe(before)
    })

    it('Copy with no Selection does nothing', () => {
      const project = paintedProject()
      const { gesture } = setup(project)

      gesture.copy()

      expect(gesture.pastePreviewCells(project, { row: 0, column: 0 })).toEqual([])
    })

    it('a click that never moved stamps the copied block as an Edit', () => {
      const project = paintedProject()
      const { gesture, commitGridChange, harness } = setup(project)
      copyTopLeft(gesture)

      gesture.beginPress(2, 3)
      gesture.endPress()

      expect(commitGridChange).toHaveBeenCalledTimes(1)
      expect(frameGrid(harness.project)[2]![3]!.color).toBe(RED)

      harness.history.onUndo()
      expect(frameGrid(harness.project)[2]![3]!.color).toBeNull()
    })

    it('does not start a Selection on a click while a projection is armed', () => {
      const { gesture } = setup(paintedProject())
      copyTopLeft(gesture)

      gesture.beginPress(1, 1)

      expect(gesture.selection.value).toBeUndefined()
    })

    it('a drag in paste mode is one stamp at the press point and never selects (ticket 437)', () => {
      const { gesture, commitGridChange, harness } = setup(paintedProject())
      copyTopLeft(gesture)

      gesture.beginPress(1, 1)
      gesture.extendPress(2, 2)
      gesture.extendPress(3, 3)
      gesture.endPress()

      expect(gesture.selection.value).toBeUndefined()
      expect(commitGridChange).toHaveBeenCalledTimes(1)
      expect(frameGrid(harness.project)[1]![1]!.color).toBe(RED)
      expect(gesture.pasteProjectionActive.value).toBe(true)
    })

    it('after leaving paste mode a drag selects again and drops the clipboard', () => {
      const { gesture, commitGridChange } = setup(paintedProject())
      copyTopLeft(gesture)
      gesture.dismissPaste()

      gesture.beginPress(1, 1)
      gesture.extendPress(2, 2)
      gesture.endPress()

      expect(commitGridChange).not.toHaveBeenCalled()
      expect(gesture.selection.value).toMatchObject({ top: 1, left: 1, rows: 2, columns: 2 })
      expect(gesture.hasClipboard()).toBe(false)
    })

    it('leaving paste mode keeps the clipboard, and pasteAt re-arms it', () => {
      const { gesture } = setup(paintedProject())
      copyTopLeft(gesture)

      gesture.dismissPaste()
      expect(gesture.pasteProjectionActive.value).toBe(false)
      expect(gesture.hasClipboard()).toBe(true)

      expect(gesture.pasteAt({ row: 2, column: 2 })).toBe(true)
      expect(gesture.pasteProjectionActive.value).toBe(true)
    })

    it('can stamp the same block again without copying again', () => {
      const { gesture, commitGridChange } = setup(paintedProject())
      copyTopLeft(gesture)

      gesture.beginPress(1, 1)
      gesture.endPress()
      gesture.beginPress(3, 3)
      gesture.endPress()

      expect(commitGridChange).toHaveBeenCalledTimes(2)
    })
  })

  describe('Cut and Fill (ticket 415)', () => {
    it('Cut copies the Selection and empties it as one Undo step, then clears the Selection', () => {
      const { gesture, harness } = setup(paintedProject())
      dragOneBead(gesture, 0, 0)

      gesture.cut()

      expect(gesture.hasClipboard()).toBe(true)
      expect(gesture.selection.value).toBeUndefined()
      expect(frameGrid(harness.project)[0]![0]!.color).toBeNull()

      harness.history.onUndo()
      expect(frameGrid(harness.project)[0]![0]!.color).toBe(RED)
    })

    it('Fill gives every position in the Selection the colour, empty ones too, as one Undo step', () => {
      const { gesture, harness } = setup(paintedProject())
      gesture.beginPress(0, 0)
      gesture.extendPress(1, 1)
      gesture.endPress()

      gesture.fill('#00ff00')

      for (const [row, column] of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
        expect(frameGrid(harness.project)[row!]![column!]!.color).toBe('#00ff00')
      }
      harness.history.onUndo()
      expect(frameGrid(harness.project)[0]![0]!.color).toBe(RED)
      expect(frameGrid(harness.project)[1]![1]!.color).toBeNull()
    })

    it('Fill with no Selection does nothing', () => {
      const { gesture, commitGridChange } = setup(paintedProject())
      gesture.fill('#00ff00')
      expect(commitGridChange).not.toHaveBeenCalled()
    })
  })

  describe('pastePreviewCells', () => {
    it('is empty with nothing copied', () => {
      const project = makeProject()
      const { gesture } = setup(project)

      expect(gesture.pastePreviewCells(project, { row: 0, column: 0 })).toEqual([])
      expect(gesture.pastePreviewStamp(project, { row: 0, column: 0 })).toBeUndefined()
    })

    it('holds the Selection and the copied block as they are, outside Vue\'s proxy, so a big one is quick to read (ticket 0675)', () => {
      const project = paintedProject()
      const { gesture } = setup(project)
      gesture.tapPiece(0, 0)
      expect(isProxy(gesture.selection.value)).toBe(false)

      gesture.copy()

      expect(isProxy(gesture.pastePreviewStamp(project, { row: 1, column: 1 })!.colors)).toBe(false)
    })
  })

  describe('cancel (Escape, once the app shell has given precedence to nothing else)', () => {
    it('dismisses an armed paste projection first, leaving the block pasteable by keyboard', () => {
      const project = paintedProject()
      const { gesture, commitGridChange } = setup(project)
      copyTopLeft(gesture)

      expect(gesture.cancel()).toBe(true)
      expect(gesture.cancel()).toBe(false)

      expect(gesture.pastePreviewCells(project, { row: 0, column: 0 })).toEqual([])
      expect(gesture.pasteAt({ row: 1, column: 1 })).toBe(true)
      expect(commitGridChange).toHaveBeenCalledTimes(1)
    })

    it('a click after cancelling stamps nothing, and a drag marks a Selection again', () => {
      const { gesture, commitGridChange } = setup(paintedProject())
      copyTopLeft(gesture)
      gesture.cancel()

      gesture.beginPress(1, 1)
      gesture.endPress()
      expect(gesture.selection.value).toBeUndefined()
      dragOneBead(gesture, 1, 1)

      expect(gesture.selection.value).toMatchObject({ top: 1, left: 1, rows: 1, columns: 1 })
      expect(commitGridChange).not.toHaveBeenCalled()
    })

    it('clears the Selection when no projection is armed', () => {
      const { gesture } = setup()
      dragOneBead(gesture, 0, 0)

      gesture.cancel()

      expect(gesture.selection.value).toBeUndefined()
    })

    it('does not revive a Selection while cancelling a projection', () => {
      const { gesture } = setup(paintedProject())
      copyTopLeft(gesture)

      gesture.cancel()

      expect(gesture.selection.value).toBeUndefined()
    })
  })

  describe('pasteAt (Ctrl/Cmd+V)', () => {
    it('stamps at the given cell through commitGridChange and reports it pasted', () => {
      const project = paintedProject()
      const { gesture, harness } = setup(project)
      copyTopLeft(gesture)

      expect(gesture.pasteAt({ row: 3, column: 3 })).toBe(true)

      expect(frameGrid(harness.project)[3]![3]!.color).toBe(RED)
    })

    it('stamps at the counterparts too under Mirror, as one Undo step, and the preview shows them (ticket 0703)', () => {
      const mirror: MirrorSetting = { ...MIRROR_OFF, mode: 'mirror', axes: { ...MIRROR_OFF.axes, leftRight: true }, place: { layer: 'frame' } }
      const { gesture, harness } = setup(paintedProject(), mirror)
      copyTopLeft(gesture)

      expect(gesture.pastePreviewCells(harness.project, { row: 3, column: 0 }).map(({ row, column }) => [row, column])).toEqual([
        [3, 0],
        [3, 3],
      ])
      expect(gesture.pasteAt({ row: 3, column: 0 })).toBe(true)
      expect(frameGrid(harness.project)[3]!.map((cell) => cell.color)).toEqual([RED, null, null, RED])
      harness.history.onUndo()
      expect(frameGrid(harness.project)[3]!.map((cell) => cell.color)).toEqual([null, null, null, null])
    })

    it('stamps a Canvas Paste inside a Canvas Area, the preview listing both, and aims it as a stamp while the Mirror is the whole Frame\'s (ADR 0082)', () => {
      const wholeFrame: MirrorSetting = { ...MIRROR_OFF, mode: 'mirror', axes: { ...MIRROR_OFF.axes, leftRight: true }, place: { layer: 'frame' } }
      const onFrame = setup(paintedProject(), wholeFrame)
      copyTopLeft(onFrame.gesture)
      expect(onFrame.gesture.pastePreviewStamp(onFrame.harness.project, { row: 20, column: 0 })).toBeDefined()

      const { gesture, harness } = setup(paintedProject(), { ...wholeFrame, place: { layer: 'canvas', area: { row: 18, column: 0, rows: 5, columns: 5 } } })
      copyTopLeft(gesture)
      expect(gesture.pastePreviewStamp(harness.project, { row: 20, column: 0 })).toBeUndefined()
      expect(gesture.pastePreviewCells(harness.project, { row: 20, column: 0 }).map(({ row, column }) => [row, column])).toEqual([
        [20, 0],
        [20, 4],
      ])
      expect(gesture.pasteAt({ row: 20, column: 0 })).toBe(true)
      expect(beadsOfLayer(harness.project, 'canvas')[20]).toEqual({ 0: RED, 4: RED })
    })

    it('is a no-op with nothing copied', () => {
      const { gesture, commitGridChange } = setup()

      expect(gesture.pasteAt({ row: 0, column: 0 })).toBe(false)
      expect(commitGridChange).not.toHaveBeenCalled()
    })

    it('is a no-op with the pointer off the grid', () => {
      const { gesture, commitGridChange } = setup(paintedProject())
      copyTopLeft(gesture)

      expect(gesture.pasteAt(undefined)).toBe(false)
      expect(commitGridChange).not.toHaveBeenCalled()
    })

    it('is a no-op with no Project open', () => {
      const { gesture, commitGridChange } = setup(null)

      expect(gesture.pasteAt({ row: 0, column: 0 })).toBe(false)
      expect(commitGridChange).not.toHaveBeenCalled()
    })
  })

  describe('leaveSelectTool', () => {
    it('forgets the Selection and dismisses the projection, but keeps the clipboard for keyboard paste', () => {
      const project = paintedProject()
      const { gesture } = setup(project)
      copyTopLeft(gesture)
      gesture.beginPress(2, 2)
      gesture.endPress()
      gesture.cancel()
      gesture.beginPress(1, 1)

      gesture.leaveSelectTool()

      expect(gesture.selection.value).toBeUndefined()
      expect(gesture.pastePreviewCells(project, { row: 0, column: 0 })).toEqual([])
      expect(gesture.pasteAt({ row: 0, column: 0 })).toBe(true)
    })
  })

  describe('deleteSelection', () => {
    it('clears the selected cells as one commit, leaving the Selection in place', () => {
      const project = paintAt(makeProject(), [{ row: 0, column: 0 }, { row: 1, column: 1 }, { row: 3, column: 3 }], RED)
      const { gesture, commitGridChange, harness } = setup(project)
      gesture.beginPress(0, 0)
      gesture.extendPress(1, 1)

      gesture.deleteSelection()

      expect(commitGridChange).toHaveBeenCalledTimes(1)
      expect(frameGrid(harness.project)[0]![0]!.color).toBeNull()
      expect(frameGrid(harness.project)[1]![1]!.color).toBeNull()
      expect(frameGrid(harness.project)[3]![3]!.color).toBe(RED)
      expect(gesture.selection.value).toMatchObject({ top: 0, left: 0, rows: 2, columns: 2 })
    })

    it('does nothing without a Selection', () => {
      const { gesture, commitGridChange } = setup(paintedProject())

      gesture.deleteSelection()

      expect(commitGridChange).not.toHaveBeenCalled()
    })
  })

  describe('clearSelection', () => {
    it('clears the Selection but leaves the clipboard armed, as on a Project switch (ADR 0016)', () => {
      const project = paintedProject()
      const { gesture } = setup(project)
      copyTopLeft(gesture)
      gesture.beginPress(1, 1)
      gesture.extendPress(2, 2)
      gesture.copy()
      gesture.beginPress(3, 3)
      gesture.cancel()

      gesture.clearSelection()

      expect(gesture.selection.value).toBeUndefined()
      expect(gesture.pasteAt({ row: 0, column: 0 })).toBe(true)
    })

    it('clears a marked Selection', () => {
      const { gesture } = setup()
      gesture.beginPress(1, 1)
      gesture.extendPress(2, 2)

      gesture.clearSelection()

      expect(gesture.selection.value).toBeUndefined()
    })
  })

  describe('Piece and Select all (ticket 414)', () => {
    /** Two Pieces: a pair at the top left and a lone bead at (3, 3), on a 4 x 4 loom. */
    function twoPieces() {
      let project = makeProject()
      project = paintAt(project, [{ row: 0, column: 0 }, { row: 1, column: 1 }, { row: 3, column: 3 }], RED)
      return setup(project)
    }

    it('a tap on a bead selects its Piece\'s rectangle', () => {
      const { gesture } = twoPieces()

      gesture.tapPiece(1, 1)

      expect(gesture.selection.value).toMatchObject({ top: 0, left: 0, rows: 2, columns: 2 })
    })

    it('a Piece tap whose press is dropped (a pinch, a hold for the Radial toolbox) gives back the Selection it replaced (ticket 1065)', () => {
      const { gesture } = twoPieces()
      gesture.tapPiece(1, 1)
      gesture.endPress()
      const before = gesture.selection.value

      gesture.tapPiece(3, 3)
      gesture.cancelPress()
      expect(gesture.selection.value).toEqual(before)

      // Once a tap's press has ended it is kept: a later dropped press takes nothing back.
      gesture.tapPiece(3, 3)
      gesture.endPress()
      gesture.cancelPress()
      expect(gesture.selection.value?.cells).toEqual([{ row: 3, column: 3 }])
    })

    it('the tap gives the Piece\'s exact cells, a Piece tap elsewhere replaces them, and Select all is a rectangle again (ticket 547)', () => {
      const { gesture } = twoPieces()

      gesture.tapPiece(1, 1)
      expect(gesture.selection.value?.cells).toEqual(expect.arrayContaining([{ row: 0, column: 0 }, { row: 1, column: 1 }]))
      expect(gesture.selection.value?.cells).toHaveLength(2)

      gesture.tapPiece(3, 3)
      expect(gesture.selection.value?.cells).toEqual([{ row: 3, column: 3 }])

      gesture.selectAll()
      expect(gesture.selection.value?.cells).toBeUndefined()
    })

    it('Clear selection and Fill act on the shape\'s cells, not the empty cells of its rectangle', () => {
      const { gesture, harness } = twoPieces()
      gesture.tapPiece(1, 1)

      gesture.fill(BLUE)
      const frame = frameOf(harness.currentProject())!
      expect(frame.beads[0]?.[1]).toBeUndefined()
      expect(frame.beads[0]?.[0]).toBe(BLUE)

      gesture.deleteSelection()
      expect(frameOf(harness.currentProject())!.beads[0]?.[0]).toBeUndefined()
      expect(frameOf(harness.currentProject())!.beads[3]?.[3]).toBe(RED)
    })

    it('a tap on empty space clears the Selection', () => {
      const { gesture } = twoPieces()
      gesture.tapPiece(0, 0)

      gesture.tapPiece(2, 0)

      expect(gesture.selection.value).toBeUndefined()
    })

    it('a new Piece Selection drops what was copied', () => {
      const { gesture } = twoPieces()
      gesture.tapPiece(0, 0)
      gesture.copy()
      expect(gesture.hasClipboard()).toBe(true)

      gesture.tapPiece(3, 3)

      expect(gesture.hasClipboard()).toBe(false)
    })

    it('Select all selects the rectangle round every bead without a Frame, and does nothing on an empty canvas', () => {
      const { gesture, harness } = twoPieces()
      const framed = harness.currentProject()!
      harness.replaceProject(withLayers(framed, { beads: frameOf(framed)!.beads, frame: undefined }))
      expect(gesture.selectAll()).toBe(true)
      expect(gesture.selection.value).toMatchObject({ top: 0, left: 0, rows: 4, columns: 4 })

      const empty = setup(withFrame(makeProject(), undefined, frameIdIn(makeProject())))
      expect(empty.gesture.selectAll()).toBe(false)
      expect(empty.gesture.selection.value).toBeUndefined()
    })

    it('Select all selects the Frame\'s inside when there is a Frame (ticket 428)', () => {
      const framed = withFrame(makeProject(), { row: 5, column: 6, rows: 7, columns: 8 }, frameIdIn(makeProject()))
      const { gesture } = setup(framed)
      expect(gesture.selectAll()).toBe(true)
      expect(gesture.selection.value).toMatchObject({ top: 0, left: 0, rows: 7, columns: 8, layer: FRAME_ID })
    })

    it('Select all on the Canvas with no Frame is on the Canvas layer (ticket 491)', () => {
      const { gesture } = setup(paintAt(withFrame(makeProject(), undefined, frameIdIn(makeProject())), [{ row: 0, column: 0 }], RED))
      gesture.selectAll()
      expect(gesture.selection.value).toMatchObject({ layer: 'canvas' })
    })
  })

  describe('Copy and Paste between the layers (ticket 491)', () => {
    const frame = { row: 10, column: 10, rows: 3, columns: 3 }
    const sketch = () => {
      const project = withFrame(makeProject(), frame, frameIdIn(makeProject()))
      return setup(withLayers(project, { beads: { 0: { 0: RED, 1: RED, 2: RED, 3: RED } }, frame: { ...frameOf(project)!, beads: { 0: { 0: RED } } } }))
    }

    it('pastes Canvas beads into the Frame cell by cell, clipped to it, with the count in one Message and one Undo step', () => {
      const { gesture, harness, clipped } = sketch()
      gesture.beginPress(0, 0)
      gesture.extendPress(0, 3)
      gesture.endPress()
      gesture.copy()
      expect(gesture.pasteAt({ row: 1, column: 1, layer: FRAME_ID })).toBe(true)
      expect(frameOf(harness.currentProject())!.beads[1]).toEqual({ 1: RED, 2: RED })
      expect(beadsOfLayer(harness.currentProject()!, 'canvas')[11]).toBeUndefined()
      expect(clipped).toEqual([2])
      harness.history.onUndo()
      expect(frameOf(harness.currentProject())!.beads[1]).toBeUndefined()
      expect(harness.history.canUndo.value).toBe(false)
    })

    it('pastes Frame beads onto the Canvas without a Message', () => {
      const { gesture, harness, clipped } = sketch()
      gesture.selectAll()
      gesture.copy()
      gesture.pasteAt({ row: 20, column: 20 })
      expect(beadsOfLayer(harness.currentProject()!, 'canvas')[20]?.[20]).toBe(RED)
      expect(clipped).toEqual([])
    })

    it('says nothing when the whole block fits', () => {
      const { gesture, clipped } = sketch()
      gesture.beginPress(0, 0)
      gesture.extendPress(0, 1)
      gesture.endPress()
      gesture.copy()
      gesture.pasteAt({ row: 10, column: 10 })
      expect(clipped).toEqual([])
    })
  })

  describe('a drag draws any rectangle and selects only the layer it began on (ticket 0659)', () => {
    const frame = { row: 10, column: 10, rows: 4, columns: 6 }
    const framed = () => setup(withFrame(makeProject(), frame, frameIdIn(makeProject())))
    /** A Canvas bead clear of the Frame, one in its margin, one hidden under it, and one Frame bead. */
    const layered = () => {
      const project = withFrame(makeProject(), frame, frameIdIn(makeProject()))
      return setup(withLayers(project, { beads: { 2: { 11: RED }, 8: { 11: RED }, 11: { 11: BLUE } }, frame: { ...frameOf(project)!, beads: { 1: { 1: RED } } } }))
    }

    it('a drag that begins in the Frame reaches past its edge and stays the Frame\'s', () => {
      const { gesture } = framed()
      gesture.beginPress(1, 1, FRAME_ID)
      expect(gesture.extendPress(-2, 20)).toBe(true)
      expect(gesture.selection.value).toMatchObject({ top: -2, left: 1, rows: 4, columns: 20, layer: FRAME_ID })
    })

    it('a drag that begins on the Canvas crosses the margin and the Frame and stays the Canvas\'s', () => {
      const { gesture } = framed()
      gesture.beginPress(2, 11)
      expect(gesture.extendPress(30, 12)).toBe(true)
      expect(gesture.selection.value).toMatchObject({ top: 2, left: 11, rows: 29, columns: 2, layer: 'canvas' })
    })

    it('a drag may begin in the margin, on the Canvas', () => {
      const { gesture } = framed()
      gesture.beginPress(8, 11)
      expect(gesture.extendPress(12, 12)).toBe(true)
      expect(gesture.selection.value).toMatchObject({ top: 8, left: 11, rows: 5, columns: 2, layer: 'canvas' })
    })

    it('Copy of a Canvas Selection across the Frame takes only the Canvas beads clear of the Frame and its margin', () => {
      const { gesture, harness } = layered()
      gesture.beginPress(2, 2)
      gesture.extendPress(30, 30)
      gesture.endPress()
      expect(gesture.copy()).toBe(true)
      expect(stampCells(gesture.pastePreviewStamp(harness.currentProject()!, { row: 40, column: 40 })!)).toEqual([{ row: 40, column: 40, color: RED }])
    })

    it('Cut of a Canvas Selection across the Frame leaves the margin, what the Frame hides and the Frame alone', () => {
      const { gesture, harness } = layered()
      gesture.beginPress(2, 2)
      gesture.extendPress(30, 30)
      gesture.endPress()
      gesture.cut()
      expect(beadsOfLayer(harness.currentProject()!, 'canvas')).toEqual({ 8: { 11: RED }, 11: { 11: BLUE } })
      expect(frameOf(harness.currentProject())!.beads[1]?.[1]).toBe(RED)
    })

    it('Fill on a Frame Selection reaching past its edge paints only the Frame', () => {
      const { gesture, harness } = framed()
      gesture.beginPress(1, 1, FRAME_ID)
      gesture.extendPress(-2, -2)
      gesture.endPress()
      gesture.fill(RED)
      expect(frameOf(harness.currentProject())!.beads).toEqual({ 0: { 0: RED, 1: RED }, 1: { 0: RED, 1: RED } })
      expect(beadsOfLayer(harness.currentProject()!, 'canvas')).toEqual({})
    })

    /** A 2 x 2 Selection in the Frame, at its own row 1, column 1. */
    const frameSelected = () => {
      const made = framed()
      made.gesture.beginPress(1, 1, FRAME_ID)
      made.gesture.extendPress(2, 2)
      made.gesture.endPress()
      return made.gesture
    }

    it('a resize handle is not stopped by the Frame\'s edge or its margin', () => {
      const gesture = frameSelected()
      gesture.beginAdjust({ kind: 'handle', edges: ['bottom', 'right'] }, { row: 2, column: 2 }, 'select')
      gesture.dragAdjust({ row: 30, column: 30 })
      gesture.endAdjust()
      expect(gesture.selection.value).toMatchObject({ top: 1, left: 1, rows: 30, columns: 30, layer: FRAME_ID })
    })

    it('a press inside dropped for the Radial toolbox leaves the Selection where it was, with no tap and no move (ticket 1084)', () => {
      const gesture = frameSelected()
      const before = gesture.selection.value
      gesture.beginAdjust({ kind: 'inside' }, { row: 1, column: 1 }, 'select')
      gesture.dropAdjust()
      gesture.endAdjust()
      expect(gesture.selection.value).toEqual(before)

      // A wobble of a bead before the hold was up is taken back too.
      gesture.beginAdjust({ kind: 'inside' }, { row: 1, column: 1 }, 'select')
      gesture.dragAdjust({ row: 2, column: 1 })
      gesture.dropAdjust()
      gesture.endAdjust()
      expect(gesture.selection.value).toEqual(before)
    })

    it('a move is not stopped by the Frame\'s edge or its margin', () => {
      const gesture = frameSelected()
      gesture.beginAdjust({ kind: 'inside' }, { row: 1, column: 1 }, 'select')
      gesture.dragAdjust({ row: -9, column: -8 })
      gesture.endAdjust()
      expect(gesture.selection.value).toMatchObject({ top: -9, left: -8, rows: 2, columns: 2, layer: FRAME_ID })
    })

    it('a Piece tap selects the tapped bead\'s side only, and a tap in the margin is refused with the cue (ticket 433)', () => {
      const inFrame = [{ row: 11, column: 11 }, { row: 11, column: 12 }]
      const onCanvas = [{ row: 2, column: 2 }, { row: 2, column: 3 }, { row: 8, column: 11 }]
      const { gesture } = setup(paintAt(paintAt(withFrame(makeProject(), frame, frameIdIn(makeProject())), inFrame, RED), onCanvas, RED))
      gesture.tapPiece(1, 1, FRAME_ID)
      expect(gesture.selection.value).toMatchObject({ top: 1, left: 1, rows: 1, columns: 2, layer: FRAME_ID })
      gesture.tapPiece(2, 2)
      expect(gesture.selection.value).toMatchObject({ top: 2, left: 2, rows: 1, columns: 2 })
      const before = gesture.refusals.value
      gesture.tapPiece(8, 11)
      expect(gesture.selection.value).toMatchObject({ top: 2, left: 2, rows: 1, columns: 2 })
      expect(gesture.refusals.value).toBe(before + 1)
    })

    it('Cut and Clear selection leave a margin bead alone, while Erase still clears it', () => {
      const { gesture, harness } = layered()
      gesture.selectAll()
      gesture.cut()
      expect(beadsOfLayer(harness.currentProject()!, 'canvas')[8]?.[11]).toBe(RED)
      expect(frameOf(harness.currentProject())!.beads[1]?.[1]).toBeUndefined()
    })
  })

  describe('handles (ticket 414)', () => {
    function selected() {
      const harness = setup()
      harness.gesture.beginPress(1, 1)
      harness.gesture.extendPress(2, 2)
      harness.gesture.endPress()
      return harness.gesture
    }

    it('a tap on a handle, a top one included, grabs it and keeps the Selection (tickets 0833, 0868)', () => {
      const gesture = selected()
      const before = gesture.selection.value

      gesture.beginAdjust({ kind: 'handle', edges: ['top'] }, { row: 1, column: 1 }, 'select')
      gesture.endAdjust()

      expect(gesture.selection.value).toBe(before)
    })

    it('dragging a handle resizes the Selection by the sides it stands on', () => {
      const gesture = selected()

      gesture.beginAdjust({ kind: 'handle', edges: ['bottom', 'right'] }, { row: 2, column: 2 }, 'select')
      gesture.dragAdjust({ row: 3, column: 3 })
      gesture.endAdjust()

      expect(gesture.selection.value).toMatchObject({ top: 1, left: 1, rows: 3, columns: 3 })
    })

    it('dragging inside moves the outline and leaves the beads alone', () => {
      const { gesture, harness } = (() => {
        const made = setup(paintedProject())
        made.gesture.beginPress(0, 0)
        made.gesture.extendPress(1, 1)
        made.gesture.endPress()
        return made
      })()
      const before = beadsOfLayer(harness.currentProject()!, 'canvas')

      gesture.beginAdjust({ kind: 'inside' }, { row: 0, column: 0 }, 'select')
      gesture.dragAdjust({ row: 1, column: 2 })
      gesture.endAdjust()

      expect(gesture.selection.value).toMatchObject({ top: 1, left: 2, rows: 2, columns: 2 })
      expect(beadsOfLayer(harness.currentProject()!, 'canvas')).toBe(before)
    })

    it('a press inside that never moves is a tap: it drops the Selection under Select (ticket 0868), selects the bead\'s Piece under Piece', () => {
      const gesture = selected()
      gesture.beginAdjust({ kind: 'inside' }, { row: 2, column: 1 }, 'select')
      gesture.endAdjust()
      expect(gesture.selection.value).toBeUndefined()

      const piece = selected()
      piece.beginAdjust({ kind: 'inside' }, { row: 2, column: 1 }, 'piece')
      piece.endAdjust()
      expect(piece.selection.value).toBeUndefined()
    })

    it('a press of the area bar\'s move grip names no tool: it moves the Selection, and never taps (ticket 0808)', () => {
      const gesture = selected()
      const before = gesture.selection.value
      gesture.beginAdjust({ kind: 'inside' }, { row: 2, column: 1 })
      gesture.endAdjust()
      expect(gesture.selection.value).toBe(before)

      gesture.beginAdjust({ kind: 'inside' }, { row: 9, column: 9 })
      gesture.dragAdjust({ row: 10, column: 8 })
      gesture.endAdjust()
      expect(gesture.selection.value).toMatchObject({ top: before!.top + 1, left: before!.left - 1, rows: before!.rows, columns: before!.columns })
    })

    it('an arrow on the move grip moves the Selection a bead that way (ticket 0808)', () => {
      const gesture = selected()
      const before = gesture.selection.value!
      gesture.moveSelectionBy(0, 1)
      expect(gesture.selection.value).toMatchObject({ top: before.top, left: before.left + 1, rows: before.rows, columns: before.columns })
      gesture.moveSelectionBy(-1, 0)
      expect(gesture.selection.value).toMatchObject({ top: before.top - 1, left: before.left + 1 })
    })
  })

  describe('moving a Piece by its move grip (ticket 1013)', () => {
    /** A Canvas with no Frame holding two Pieces: two RED beads at (5, 5) and (5, 6), tapped, and a BLUE one at (5, 9). */
    function pieceSelected(technique: 'loom' | 'peyote' = 'loom') {
      const bare = createProject({ technique, beadId: cubeBeadId })
      const drawn = paintAt(paintAt(bare, [{ row: 5, column: 5 }, { row: 5, column: 6 }], RED), [{ row: 5, column: 9 }], BLUE)
      const made = setup(drawn)
      made.gesture.tapPiece(5, 5)
      return made
    }
    const canvasBeads = (project: Project | undefined) => beadsOfLayer(project!, 'canvas')

    it('a drag of the grip carries the Piece: the Selection follows, the canvas shows the Project with the Piece lifted out and the Piece to move by so many beads, and the Project waits for the release (ticket 1151)', () => {
      const { gesture, harness } = pieceSelected()
      const before = harness.currentProject()

      gesture.beginAdjust({ kind: 'inside' }, { row: 9, column: 9 })
      gesture.dragAdjust({ row: 11, column: 8 })

      expect(gesture.selection.value).toMatchObject({ top: 7, left: 4, cells: [{ row: 7, column: 4 }, { row: 7, column: 5 }] })
      expect(canvasBeads(gesture.carriedProject.value)[5]).toEqual({ 9: BLUE })
      expect(canvasBeads(gesture.carriedProject.value)[7]).toBeUndefined()
      expect(canvasBeads(gesture.carriedPiece.value?.project)[5]).toEqual({ 5: RED, 6: RED })
      expect(gesture.carriedPiece.value).toMatchObject({ rows: 2, columns: -1, from: { row: 5, column: 5 } })
      expect(harness.currentProject()).toBe(before)

      gesture.endAdjust()

      expect(gesture.carriedProject.value).toBeUndefined()
      expect(canvasBeads(harness.currentProject())[7]).toEqual({ 4: RED, 5: RED })
      expect(canvasBeads(harness.currentProject())[5]).toEqual({ 9: BLUE })
      expect(gesture.selection.value).toMatchObject({ top: 7, left: 4 })
    })

    it('a Piece-tool tap on one of its beads keeps it selected and changes nothing', () => {
      const { gesture, harness } = pieceSelected()
      const before = harness.currentProject()
      const selection = gesture.selection.value

      gesture.beginAdjust({ kind: 'inside' }, { row: 5, column: 6 }, 'piece')
      gesture.endAdjust()

      expect(gesture.selection.value).toEqual(selection)
      expect(harness.currentProject()).toBe(before)
    })

    it('a press of the grip that goes nowhere, or comes back, changes nothing', () => {
      const { gesture, harness } = pieceSelected()
      const before = harness.currentProject()
      const selection = gesture.selection.value

      gesture.beginAdjust({ kind: 'inside' }, { row: 9, column: 9 })
      gesture.dragAdjust({ row: 10, column: 9 })
      gesture.dragAdjust({ row: 9, column: 9 })
      expect(gesture.carriedPiece.value).toMatchObject({ rows: 0, columns: 0 })
      gesture.endAdjust()
      expect(gesture.carriedProject.value).toBeUndefined()

      expect(harness.currentProject()).toBe(before)
      expect(gesture.selection.value).toBe(selection)
    })

    it('waits at the last place it could lie while the pointer is in one it can\'t, and goes on from there (ticket 1151)', () => {
      const bare = createProject({ technique: 'loom', beadId: cubeBeadId })
      const framed = withFrame(paintAt(bare, [{ row: 5, column: 5 }, { row: 5, column: 6 }], RED), { row: 4, column: 30, rows: 10, columns: 10 }, frameIdIn(bare))
      const { gesture } = setup(framed)
      gesture.tapPiece(5, 5)

      gesture.beginAdjust({ kind: 'inside' }, { row: 9, column: 9 })
      gesture.dragAdjust({ row: 9, column: 10 })
      // Into the Frame's keep-out margin, twice (the second asks nothing more of the Piece).
      gesture.dragAdjust({ row: 9, column: 30 })
      gesture.dragAdjust({ row: 9, column: 30 })
      expect(gesture.carriedPiece.value).toMatchObject({ rows: 0, columns: 1 })
      expect(gesture.selection.value).toMatchObject({ top: 5, left: 6 })

      gesture.dragAdjust({ row: 10, column: 10 })
      expect(gesture.carriedPiece.value).toMatchObject({ rows: 1, columns: 1 })
    })

    it('carries on over another Piece, which shows again once it has passed (ticket 1162)', () => {
      const { gesture, harness } = pieceSelected()

      gesture.beginAdjust({ kind: 'inside' }, { row: 9, column: 9 })
      // Three to the right puts its second bead on the BLUE one: it is shown on top.
      gesture.dragAdjust({ row: 9, column: 12 })
      expect(gesture.selection.value).toMatchObject({ top: 5, left: 8 })
      expect(gesture.carriedPiece.value).toMatchObject({ rows: 0, columns: 3 })
      gesture.dragAdjust({ row: 9, column: 14 })
      // The BLUE bead was never taken out of what is shown under the Piece, so it shows again once the Piece has passed.
      expect(canvasBeads(gesture.carriedProject.value)[5]).toEqual({ 9: BLUE })
      expect(gesture.carriedPiece.value).toMatchObject({ rows: 0, columns: 5 })
      gesture.endAdjust()

      expect(canvasBeads(harness.currentProject())[5]).toEqual({ 9: BLUE, 10: RED, 11: RED })
    })

    it('let go over another Piece, covers its beads, one Undo bringing them back (ticket 1162)', () => {
      const { gesture, harness } = pieceSelected()

      gesture.beginAdjust({ kind: 'inside' }, { row: 9, column: 9 })
      gesture.dragAdjust({ row: 9, column: 12 })
      gesture.endAdjust()

      expect(canvasBeads(harness.currentProject())[5]).toEqual({ 8: RED, 9: RED })
      expect(gesture.selection.value).toMatchObject({ top: 5, left: 8 })
      harness.history.onUndo()
      expect(canvasBeads(harness.currentProject())[5]).toEqual({ 5: RED, 6: RED, 9: BLUE })
    })

    it('goes one column on peyote, its other column sliding a bead so the Piece keeps its shape (spec 1374)', () => {
      const { gesture, harness } = pieceSelected('peyote')

      gesture.beginAdjust({ kind: 'inside' }, { row: 9, column: 9 })
      gesture.dragAdjust({ row: 9, column: 8 })
      // The line of the Selection's left goes straight, which is what the carried bitmap is laid by.
      expect(gesture.carriedPiece.value).toMatchObject({ rows: 0, columns: -1, from: { row: 5, column: 5 } })
      gesture.endAdjust()

      expect(canvasBeads(harness.currentProject())[5]).toEqual({ 4: RED, 9: BLUE })
      expect(canvasBeads(harness.currentProject())[4]).toEqual({ 5: RED })
      expect(gesture.selection.value).toMatchObject({ top: 4, left: 4, rows: 2, columns: 2 })
    })

    it('an arrow on the grip moves the Piece a bead with its beads, and shows the cue where it can\'t go', () => {
      const { gesture, harness } = pieceSelected()

      gesture.moveSelectionBy(1, 0)
      expect(canvasBeads(harness.currentProject())[6]).toEqual({ 5: RED, 6: RED })
      expect(gesture.selection.value).toMatchObject({ top: 6, left: 5 })

      gesture.moveSelectionBy(-1, 0)
      gesture.moveSelectionBy(0, 1)
      gesture.moveSelectionBy(0, 1)
      const refused = gesture.refusals.value
      gesture.moveSelectionBy(0, 1)
      expect(gesture.refusals.value).toBe(refused + 1)
      expect(gesture.selection.value).toMatchObject({ top: 5, left: 7 })
    })
  })

  describe('picking a drag back up, a finger come back from the bezel (ticket 0805)', () => {
    function marked(project = makeProject()) {
      const { gesture } = setup(project)
      gesture.beginPress(1, 1)
      gesture.extendPress(2, 2)
      gesture.endPress()
      return gesture
    }

    it('a marquee picked back up keeps its anchor', () => {
      const gesture = marked()

      expect(gesture.resume('mark')).toBe(true)
      gesture.extendPress(3, 3)
      gesture.endPress()

      expect(gesture.selection.value).toMatchObject({ top: 1, left: 1, rows: 3, columns: 3 })
    })

    it('a resize picked back up keeps the handle it had', () => {
      const gesture = marked()
      gesture.beginAdjust({ kind: 'handle', edges: ['bottom', 'right'] }, { row: 2, column: 2 }, 'select')
      gesture.dragAdjust({ row: 3, column: 3 })
      gesture.endAdjust()

      expect(gesture.resume('resize')).toBe(true)
      gesture.dragAdjust({ row: 3, column: 2 })
      gesture.endAdjust()

      expect(gesture.selection.value).toMatchObject({ top: 1, left: 1, rows: 3, columns: 2 })
    })

    it('picks up nothing once the Selection has changed, after a tap or a move, or of the other kind', () => {
      const cancelled = marked()
      cancelled.cancel()
      expect(cancelled.resume('mark')).toBe(false)

      const copied = marked(paintAt(makeProject(), [{ row: 1, column: 1 }], RED))
      expect(copied.copy()).toBe(true)
      expect(copied.resume('mark')).toBe(false)

      expect(marked().resume('resize')).toBe(false)

      const { gesture: tapped } = setup()
      tapped.beginPress(1, 1)
      tapped.endPress()
      expect(tapped.resume('mark')).toBe(false)

      const moved = marked()
      moved.beginAdjust({ kind: 'inside' }, { row: 1, column: 1 }, 'select')
      moved.dragAdjust({ row: 2, column: 2 })
      moved.endAdjust()
      expect(moved.resume('resize')).toBe(false)
      expect(moved.resume('mark')).toBe(false)
    })
  })
})

describe('useSelectionGesture on a Custom frame (ticket 0594)', () => {
  /** A peyote Star on a loom Canvas, its first two squares' round 3 painted. */
  function star(): Project {
    const open = withFrameSheet(makeProject(), undefined, { frame: frameIdIn(makeProject()) })
    const placed = changeFrame(open, { custom: { shape: 'star', size: 4, centre: { row: 20, column: 20 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error('expected a Star')
    const arm = frameLayoutOf(frameOf(placed.project)!)!.positions.filter(({ row, column }) => row === 2 && column < 12)
    return onLayer(placed.project, FRAME_ID, (view) => paintCells(view, arm, RED))
  }

  it('selects all of it, clears it in one Undo step, and Undo brings every bead back', () => {
    const { gesture, harness } = setup(star())
    expect(gesture.selectAll()).toBe(true)
    expect(gesture.selection.value).toMatchObject({ layer: FRAME_ID })
    gesture.deleteSelection()
    expect(beadCount(frameOf(harness.project)!.beads)).toBe(0)
    harness.history.onUndo()
    expect(beadCount(frameOf(harness.project)!.beads)).toBe(12)
  })

  it('pastes into the shape and says how many beads its Seams and Off-shape dropped, in one Undo step', () => {
    const { gesture, harness, clipped, losses } = setup(star())
    gesture.selectAll()
    expect(gesture.copy()).toBe(true)
    // Aimed at the Frame's top left corner, Off-shape: some of the arm lands past the shape.
    expect(gesture.pasteAt({ row: 0, column: 0, layer: FRAME_ID })).toBe(true)
    expect(losses).toEqual(['shape'])
    expect(clipped[0]).toBeGreaterThan(0)
    harness.history.onUndo()
    expect(frameOf(harness.project)!.beads).toEqual(frameOf(star())!.beads)
  })

  it('refuses the Piece tool on it: its beads make no Pieces of a Grid', () => {
    const { gesture } = setup(star())
    gesture.tapPiece(5, 5, FRAME_ID)
    expect(gesture.selection.value).toBeUndefined()
    expect(gesture.refusals.value).toBe(1)
  })
})

describe('a turned Frame (ticket 1279)', () => {
  const turnedProject = (): Project => {
    const base = withFrame(createProject({ technique: 'peyote', beadId: cubeBeadId, size: { width: 30, height: 30, unit: 'mm' } }), { row: 0, column: 0, rows: 8, columns: 8 }, FRAME_ID)
    const turned = withFrameSheet(base, { ...frameOf(base)!, quarterTurns: 1 }, { frame: FRAME_ID })
    return onLayer(turned, FRAME_ID, (sheet) => paintCells(sheet, [{ row: 2, column: 2 }], RED))
  }

  it('selects the tapped bead\'s Piece, as on an upright one', () => {
    const { gesture } = setup(turnedProject())
    gesture.tapPiece(2, 2, FRAME_ID)
    expect(gesture.selection.value).toMatchObject({ top: 2, left: 2, rows: 1, columns: 1, layer: FRAME_ID })
    expect(gesture.refusals.value).toBe(0)
  })

  it('moves the Selection the way an arrow points: down the screen is along its own columns', () => {
    const { gesture } = setup(turnedProject())
    gesture.beginPress(2, 2, FRAME_ID)
    gesture.extendPress(3, 3)
    gesture.endPress()
    gesture.moveSelectionBy(1, 0)
    expect(gesture.selection.value).toMatchObject({ top: 2, left: 3 })
  })
})

describe('a Paste onto a Fringe earring part of another Technique (ticket 1370)', () => {
  it('makes no Edit and says why', () => {
    const made = createProject({ technique: 'loom', beadId: BEAD_CATALOG[0]!.id, size: { width: 4, height: 4, unit: 'beads' } })
    const open = withFrameSheet(made, undefined, { frame: frameIdIn(made) })
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 6, topRows: 6, fringeStyle: 'straight', fringeLength: 9 }, centre: { row: 20, column: 30 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error(placed.kind)
    const positions = frameLayoutOf(frameOf(placed.project)!)!.positions
    const project = onLayer(placed.project, FRAME_ID, (view) => paintCells(view, positions.filter(({ row }) => row >= 1000), '#e63746'))
    const { gesture, harness, losses } = setup(project)
    // The fringe's grid is its first part but one, the top's its first.
    const [top, fringe] = [10_000, 20_000]
    gesture.beginPress(0, fringe, FRAME_ID)
    gesture.extendPress(1, fringe + 1)
    gesture.endPress()
    expect(gesture.copy()).toBe(true)

    gesture.beginPress(0, top, FRAME_ID)
    gesture.endPress()

    expect(losses).toEqual(['kind'])
    expect(beadsOfLayer(harness.currentProject()!, FRAME_ID)).toEqual(beadsOfLayer(project, FRAME_ID))
  })
})

describe('turning the copy in paste mode (ticket 1376)', () => {
  const at = { row: 2, column: 2 }

  function copied() {
    const { gesture, harness } = setup(paintAt(makeProject(), [{ row: 0, column: 0 }, { row: 0, column: 1 }], RED))
    const copy = () => {
      // In paste mode a drag stamps, so leave it before selecting again.
      gesture.cancel()
      gesture.beginPress(0, 0)
      gesture.extendPress(0, 1)
      gesture.endPress()
      gesture.copy()
    }
    copy()
    return { gesture, copy, preview: () => stampCells(gesture.pastePreviewStamp(harness.currentProject()!, at)!).map(({ row, column }) => ({ row, column })) }
  }

  it('turns what is previewed, four turns giving the copy as taken', () => {
    const { gesture, preview } = copied()
    const asTaken = preview()
    expect(gesture.turnCopy()).toBe(1)
    expect(preview()).toEqual([at, { row: 3, column: 2 }])
    gesture.turnCopy()
    gesture.turnCopy()
    expect(gesture.turnCopy()).toBe(0)
    expect(preview()).toEqual(asTaken)
  })

  it('starts a new Copy unturned', () => {
    const { gesture, copy, preview } = copied()
    const asTaken = preview()
    gesture.turnCopy()
    copy()
    expect(preview()).toEqual(asTaken)
  })
})
