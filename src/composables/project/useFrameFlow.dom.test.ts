import { frameIdIn, FRAME_ID } from '../../testUtils/frameId'
import { describe, expect, it, vi } from 'vitest'
import { withColors, type Rect } from '../../domain/canvas'
import { changeFrame } from '../../domain/changeFrame'
import type { FrameShapeId } from '../../domain/frameShape'
import { createProject } from '../../domain/createProject'
import { moveToRow, rowProgressOf, rowProgressStarted } from '../../domain/rowProgress'
import { coversOf } from '../../domain/sheets'
import type { FrameRef, GridPosition } from '../../domain/grid'
import type { Motif } from '../../domain/shelf'
import { MAX_FRAMES } from '../../domain/frameLimit'
import { frameMet } from '../../domain/frameSpacing'
import { withFrameSheet } from '../../domain/frameSheet'
import { withFrame } from '../../testUtils/withFrame'
import { laidFrame, seenSize } from '../../domain/frameOrientation'
import { rotateFrame } from '../../domain/rotate'
import type { Project } from '../../domain/project'
import { MIRROR_OFF, mirrorSettingOf } from '../../domain/mirror'
import { starterById } from '../../domain/starters'
import { en } from '../../i18n/en'
import { editHarness } from '../../testUtils/editHarness'
import { firstOf, SECOND, twoFrames } from '../../testUtils/twoFrames'
import { useFrameFlow } from './useFrameFlow'
import { useDialogs } from '../shell/useDialogs'
import { beadsOfLayer, canvasOf, frameById, frameIdOf, frameOf, framesOf, withLayer } from '../../domain/layerRecord'
import { frameSheetOf, layersView, withLayers } from '../../testUtils/layerFields'

const sized = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 3, unit: 'beads' } })
const open = withFrame(sized, undefined, frameIdIn(sized))
/** The rectangle of the Frame `sized` has. */
const sizedRect = { row: 0, column: 0, rows: 3, columns: 4 }

function setup(project: Project | null = sized) {
  const harness = editHarness(project ?? undefined)
  const deps = {
    currentProject: harness.currentProject,
    edit: harness.edit,
    hold: harness.editing.hold,
    settle: harness.editing.settle,
    announce: vi.fn(),
    showToast: vi.fn(),
    onUndo: vi.fn(),
    messages: () => en,
    locale: () => 'en' as const,
    centreOn: vi.fn(),
    visibleCentre: vi.fn(() => ({ row: 20, column: 30 })),
    dialogs: useDialogs(),
  }
  const flow = useFrameFlow(deps)
  function dragFrame(target: Parameters<typeof flow.press>[0], from: GridPosition, to: GridPosition, altHeld?: boolean) {
    flow.press(target, from)
    flow.drag(to, undefined, altHeld)
    flow.release()
  }
  return { deps: { ...deps, replaceProject: harness.replaceProject, harness }, ...flow, dragFrame }
}

/** A flow whose handles the weaver has turned on with the edit pencil. */
function setupEditing(project: Project | null = sized) {
  const flow = setup(project)
  flow.toggleHandles()
  return flow
}

/** A Frame\'s rectangle alone, without its Weave. */
const rect = ({ technique: _technique, ...rectangle }: Rect & { technique: string }) => rectangle

/** The Canvas positions a Frame covers (spec 1234): where it lies on the Canvas, as a rectangle of them. */
function placedOf(project: Project, ref: FrameRef = frameIdIn(project)): Rect | undefined {
  return coversOf(project).find((cover) => cover.ref === ref)?.frame
}

/** The rectangle of Canvas positions the Frame the last change left covers. */
function lastFrame(deps: ReturnType<typeof setup>['deps']) {
  const last = deps.replaceProject.mock.calls.at(-1)?.[0]
  return last && placedOf(last)
}

describe('useFrameFlow', () => {
  it('moves the Frame with its own beads by dragging the Move handle, and leaves the Canvas as it is (ticket 452, ADR 0066)', () => {
    const drawn = withLayers(sized, { frame: { ...frameOf(sized)!, beads: withColors({}, [{ row: 0, column: 0, color: '#ff0000' }]) }, beads: { 5: { 5: '#00ff00' } } })
    const { deps, dragFrame } = setup(drawn)
    dragFrame({ kind: 'move' }, { row: 1, column: 1 }, { row: 2, column: 3 })
    expect(lastFrame(deps)).toEqual({ row: 1, column: 2, rows: 3, columns: 4 })
    expect(deps.announce).toHaveBeenCalledWith('Frame moved with its beads')
  })

  it('previews a Move drag with the beads carried too, and clears the preview on release', () => {
    const { deps, draftProject, press, drag, release } = setup(sized)
    press({ kind: 'move' }, { row: 1, column: 1 })
    drag({ row: 2, column: 3 })
    expect(placedOf(draftProject.value!)).toEqual({ ...sizedRect, row: 1, column: 2 })
    expect(frameOf(draftProject.value!)!.beads).toEqual({})
    release()
    expect(draftProject.value).toBe(deps.harness.project)
  })

  describe('a Move drag over another Frame (ticket 1476)', () => {
    /** The second Frame, at row 20 column 20, held by its Move handle and carried by whole Canvas beads. */
    const held = () => {
      const flow = setup(twoFrames())
      const [first, start] = [firstOf(flow.deps.harness.project), placedOf(flow.deps.harness.project, SECOND)!]
      flow.press({ kind: 'move' }, { row: 0, column: 0 }, SECOND)
      const carry = (rows: number, columns: number) => flow.drag({ row: rows, column: columns })
      const shown = () => placedOf(flow.draftProject.value!, SECOND)
      return { ...flow, first, start, carry, shown }
    }

    it('carries the Frame with the pointer over the other and past it, saying which it meets and where it will land', () => {
      const { first, carry, shown, heldFrame } = held()
      expect(heldFrame.value).toBeUndefined()
      carry(-10, 0)
      expect(heldFrame.value).toEqual({ frame: SECOND, met: [] })
      carry(-18, -15)
      expect(shown()).toMatchObject({ row: 2, column: 5 })
      expect(heldFrame.value).toMatchObject({ frame: SECOND, met: [first], landing: { x: expect.any(Number), y: expect.any(Number) } })
      carry(-20, -40)
      expect(shown()).toMatchObject({ row: 0, column: -20 })
      expect(heldFrame.value).toEqual({ frame: SECOND, met: [] })
    })

    it('lands where the outline showed, as one announced Undo step', () => {
      const { deps, carry, release, heldFrame, start } = held()
      carry(-19, -15)
      const { landing } = heldFrame.value!
      release()
      expect(frameById(deps.harness.project, SECOND)!.centre).toEqual(landing)
      expect(frameMet(deps.harness.project, SECOND)).toBeUndefined()
      expect(heldFrame.value).toBeUndefined()
      expect(deps.announce).toHaveBeenCalledExactlyOnceWith('Frame moved with its beads')
      deps.harness.history.onUndo()
      expect(placedOf(deps.harness.project, SECOND)).toEqual(start)
    })

    it('puts the Frame back where it was when a second finger cancels the drag', () => {
      const { deps, carry, cancel, release, heldFrame, shown, start } = held()
      carry(-19, -15)
      cancel()
      expect(heldFrame.value).toBeUndefined()
      expect(shown()).toEqual(start)
      release()
      expect(deps.replaceProject).not.toHaveBeenCalled()
    })

    it('shows nothing of it for the only Frame, or while a handle resizes one', () => {
      const alone = setup(sized)
      alone.press({ kind: 'move' }, { row: 1, column: 1 })
      alone.drag({ row: 2, column: 3 })
      expect(alone.heldFrame.value).toBeUndefined()
      const { toggleHandles, press, drag, heldFrame } = setup(twoFrames())
      toggleHandles(SECOND)
      press({ kind: 'handle', edges: ['right'] }, { row: 2, column: 3 }, SECOND)
      drag({ row: 2, column: 5 })
      expect(heldFrame.value).toBeUndefined()
    })
  })

  it('does not move the Frame by a press inside it, so the tool gets it (ticket 452)', () => {
    const { deps, dragFrame } = setup()
    dragFrame({ kind: 'inside' }, { row: 1, column: 1 }, { row: 2, column: 3 })
    expect(deps.replaceProject).not.toHaveBeenCalled()
  })

  it('moves the Frame after Row progress has started, the pointer staying with it (ticket 452)', () => {
    const { deps, dragFrame } = setup(moveToRow(sized, 1, frameIdIn(sized)))
    dragFrame({ kind: 'move' }, { row: 0, column: 0 }, { row: 0, column: 2 })
    expect(lastFrame(deps)).toEqual({ ...sizedRect, column: 2 })
    expect((rowProgressOf(deps.harness.project, frameIdIn(deps.harness.project)))).toBe(1)
  })

  it('resizes the Frame by the edges of the handle it grabbed, only while the bar is open', () => {
    const closed = setup()
    closed.dragFrame({ kind: 'handle', edges: ['bottom', 'right'] }, { row: 2, column: 3 }, { row: 5, column: 6 })
    expect(closed.deps.replaceProject).not.toHaveBeenCalled()

    const { deps, dragFrame } = setupEditing()
    dragFrame({ kind: 'handle', edges: ['bottom', 'right'] }, { row: 2, column: 3 }, { row: 5, column: 6 })
    expect(lastFrame(deps)).toEqual({ ...sizedRect, rows: 6, columns: 7 })
  })

  describe('a corner keeps where it was pressed (ticket 0977)', () => {
    const wide = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 24, height: 14, unit: 'beads' } })
    // The corner is drawn on the line past the last bead, so a press on it lands on the bead beyond.
    const corner = { row: 14, column: 24 }

    it('changes nothing by a press alone', () => {
      const { deps, dragFrame } = setupEditing(wide)
      dragFrame({ kind: 'handle', edges: ['bottom', 'right'] }, corner, corner)
      expect(deps.replaceProject).not.toHaveBeenCalled()
    })

    it('resizes by as many beads as it is dragged: 3 columns and 2 rows in give 21 by 12', () => {
      const { deps, dragFrame } = setupEditing(wide)
      dragFrame({ kind: 'handle', edges: ['bottom', 'right'] }, corner, { row: corner.row - 2, column: corner.column - 3 })
      expect(lastFrame(deps)).toEqual({ row: 0, column: 0, rows: 12, columns: 21 })
    })

    it('moves a side handle by the beads dragged across it, whichever row it was pressed on', () => {
      const { deps, dragFrame } = setupEditing(wide)
      dragFrame({ kind: 'handle', edges: ['right'] }, { row: 7, column: 24 }, { row: 9, column: 22 })
      expect(lastFrame(deps)).toEqual({ row: 0, column: 0, rows: 14, columns: 22 })
    })
  })

  it('keeps where the top-left corner was pressed too, inside its first bead (ticket 0977)', () => {
    const wide = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 24, height: 14, unit: 'beads' } })
    const { deps, dragFrame } = setupEditing(wide)
    dragFrame({ kind: 'handle', edges: ['top', 'left'] }, { row: -1, column: -1 }, { row: 1, column: 2 })
    expect(lastFrame(deps)).toEqual({ row: 2, column: 3, rows: 12, columns: 21 })
  })

  it('reads a top or left handle drag against the Frame as shown mid-drag, so a move does not undo the one before', () => {
    const wide = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 24, height: 14, unit: 'beads' } })
    const { deps, press, drag, release } = setupEditing(wide)
    press({ kind: 'handle', edges: ['top', 'left'] }, { row: -1, column: -1 })
    drag({ row: -4, column: -5 })
    // The same pointer, now measured on the Frame grown 3 rows and 4 columns.
    drag({ row: -1, column: -1 })
    release()
    expect(lastFrame(deps)).toEqual({ row: -3, column: -4, rows: 17, columns: 28 })
  })

  it('grows the Frame about its centre by an Alt corner drag, reading the next move on the Frame as shown (ticket 1347)', () => {
    const wide = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 24, height: 14, unit: 'beads' } })
    const { deps, press, drag, release } = setupEditing(wide)
    press({ kind: 'handle', edges: ['bottom', 'right'] }, { row: 14, column: 24 })
    drag({ row: 16, column: 27 }, undefined, true)
    // The same pointer, now measured on the Frame whose top and left moved out 2 rows and 3 columns.
    drag({ row: 18, column: 30 }, undefined, true)
    release()
    expect(lastFrame(deps)).toEqual({ row: -2, column: -3, rows: 18, columns: 30 })
  })

  it('reads a round shape\'s drag against its shown Frame, which grows about its centre (ticket 1347)', () => {
    const open = withFrameSheet(sized, undefined, { frame: FRAME_ID })
    const placed = changeFrame(open, { custom: { shape: 'triangle', size: 9, centre: { row: 20, column: 20 } } }, FRAME_ID)
    if (placed.kind !== 'changed') throw new Error('expected a Triangle')
    const { rows, columns } = frameOf(placed.project)!
    const flow = setupEditing(placed.project)
    flow.press({ kind: 'handle', edges: ['bottom', 'right'] }, { row: rows, column: columns })
    flow.drag({ row: rows + 6, column: columns + 6 })
    const shown = frameOf(flow.draftProject.value!)!
    // The same pointer, now measured on the shown Frame, whose top and left moved out half of what it grew.
    flow.drag({ row: rows + 6 + Math.round((shown.rows - rows) / 2), column: columns + 6 + Math.round((shown.columns - columns) / 2) })
    expect(frameOf(flow.draftProject.value!)!.settings).toEqual(shown.settings)
  })

  it('moves one edge only by an Alt side handle drag (ticket 1347)', () => {
    const wide = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 24, height: 14, unit: 'beads' } })
    const { deps, dragFrame } = setupEditing(wide)
    dragFrame({ kind: 'handle', edges: ['right'] }, { row: 7, column: 24 }, { row: 7, column: 26 }, true)
    expect(lastFrame(deps)).toEqual({ row: 0, column: 0, rows: 14, columns: 26 })
  })

  it('folds what a shrinking handle drag gives up once, on release, as one Undo step, the Canvas untouched (tickets 513, 1215)', () => {
    const own = withColors({}, [{ row: 0, column: 0, color: '#e63746' }, { row: 2, column: 3, color: '#2a9d8f' }])
    const start = withLayer(sized, FRAME_ID, { beads: own })
    const { deps, draftProject, press, drag, release } = setupEditing(start)
    press({ kind: 'handle', edges: ['bottom', 'right'] }, { row: 2, column: 3 })
    drag({ row: 2, column: 2 })
    expect(deps.replaceProject).not.toHaveBeenCalled()
    expect(frameOf(draftProject.value!)!.folded).toEqual(withColors({}, [{ row: 2, column: 3, color: '#2a9d8f' }]))
    release()
    expect(deps.replaceProject).toHaveBeenCalledTimes(1)
    expect(beadsOfLayer(deps.harness.project, 'canvas')).toEqual({})
    deps.harness.history.onUndo()
    expect(frameSheetOf(deps.harness.project)).toEqual(frameSheetOf(start))
  })

  it('folds what a shrinking handle drag gives up on a Frame woven unlike the Canvas, and one Undo unfolds it (ticket 0638)', () => {
    const own = withColors({}, [{ row: 0, column: 0, color: '#e63746' }, { row: 2, column: 3, color: '#2a9d8f' }])
    const start = withLayers(sized, { beads: { 1: { 3: '#999999' } }, frame: { ...frameOf(sized)!, technique: 'peyote' as const, beads: own } })
    const { deps, dragFrame } = setupEditing(start)
    dragFrame({ kind: 'handle', edges: ['right'] }, { row: 1, column: 3 }, { row: 1, column: 2 })
    expect(deps.replaceProject).toHaveBeenCalledTimes(1)
    expect(frameOf(deps.harness.project)!.folded).toBeDefined()
    deps.harness.history.onUndo()
    expect(deps.harness.project.layers).toEqual(start.layers)
    expect(frameOf(deps.harness.project)!.folded).toBeUndefined()
  })

  it('takes no Canvas bead a growing handle drag covers, which stay hidden under the Frame, and one Undo undoes the growth (tickets 0639, 1215)', () => {
    const start = withLayers(sized, { beads: withColors({}, [{ row: 3, column: 1, color: '#e63746' }]) })
    const { deps, draftProject, press, drag, release } = setupEditing(start)
    press({ kind: 'handle', edges: ['bottom'] }, { row: 2, column: 1 })
    drag({ row: 4, column: 1 })
    expect(frameOf(draftProject.value)!.beads).toEqual({})
    expect(deps.replaceProject).not.toHaveBeenCalled()
    release()
    expect(deps.replaceProject).toHaveBeenCalledTimes(1)
    expect(beadsOfLayer(deps.harness.project, 'canvas')).toEqual(beadsOfLayer(start, 'canvas'))
    deps.harness.history.onUndo()
    expect(deps.harness.project.layers).toEqual(start.layers)
  })

  it('changes no bead and is no step when the Frame did not change', () => {
    const { deps, dragFrame } = setup()
    dragFrame({ kind: 'move' }, { row: 1, column: 1 }, { row: 1, column: 1 })
    expect(deps.harness.history.canUndo.value).toBe(false)
    expect(deps.replaceProject).not.toHaveBeenCalled()
  })

  it('resizing is refused once Row progress is on and a pass is done (ticket 411)', () => {
    const locked = moveToRow(sized, 1, frameIdIn(sized))
    const { deps, frameLocked, settingFrame, dragFrame, stepEdge, toggleHandles, remove } = setup(locked)
    expect(frameLocked.value).toBe(true)
    dragFrame({ kind: 'handle', edges: ['bottom', 'right'] }, { row: 0, column: 0 }, { row: 1, column: 1 })
    stepEdge('right', 1)
    toggleHandles()
    expect(settingFrame.value).toBe(false)
    expect(deps.replaceProject).not.toHaveBeenCalled()
    // Remove Frame is the way out: it asks first, and does nothing until confirmed (ticket 426).
    remove()
    expect(deps.replaceProject).not.toHaveBeenCalled()
  })

  it('asks before removing the Frame once a pass is done, and removes it with the passes on confirm (ticket 426)', () => {
    const { deps, remove, removeConfirmOpen, cancelRemove, confirmRemove } = setup(moveToRow(sized, 1, frameIdIn(sized)))
    remove()
    expect(removeConfirmOpen.value).toBe(true)
    cancelRemove()
    expect(removeConfirmOpen.value).toBe(false)
    expect(deps.replaceProject).not.toHaveBeenCalled()

    remove()
    confirmRemove()
    expect(removeConfirmOpen.value).toBe(false)
    expect(frameOf(deps.harness.project)).toBeUndefined()
  })

  it('merges the Frame into the Canvas once a pass is done, its passes going with it (ticket 1326)', () => {
    const { deps, remove, confirmMerge } = setup(moveToRow(sized, 1, frameIdIn(sized)))
    remove()
    confirmMerge()
    expect(frameOf(deps.harness.project)).toBeUndefined()
    expect(deps.announce).toHaveBeenCalledWith(en.frame.announceMerged)
  })

  it('asks before removing the Frame even while no pass is done, and says so once confirmed', () => {
    const { removeConfirmOpen, remove, confirmRemove, deps } = setup()
    remove()
    expect(removeConfirmOpen.value).toBe(true)
    expect(deps.replaceProject).not.toHaveBeenCalled()
    confirmRemove()
    expect(frameOf(deps.harness.project)).toBeUndefined()
    expect(deps.announce).toHaveBeenCalledWith('Frame removed')
  })

  it('names Row progress in the Remove question once a pass is done, and not before', () => {
    expect(setup().removeFramePrompt.value?.message).toBe(en.frame.removeConfirmMessage)
    expect(setup(moveToRow(sized, 1, frameIdIn(sized))).removeFramePrompt.value?.message).toBe(en.frame.removeConfirmMessageDone)
  })

  it('removes the Frame with all its beads, Folded ones too, and drops nothing on the Canvas (ticket 1215)', () => {
    const canvas = { 9: { 9: '#00ff00' } }
    const held = withLayers(sized, { frame: { ...frameOf(sized)!, beads: { 0: { 0: '#ff0000' } }, folded: { 7: { 7: '#0000ff' } } }, beads: canvas })
    const { deps, remove, confirmRemove } = setup(held)
    remove()
    confirmRemove()
    expect(frameOf(deps.harness.project)).toBeUndefined()
    expect(beadsOfLayer(deps.harness.project, 'canvas')).toEqual(canvas)
    deps.harness.history.onUndo()
    expect(frameOf(deps.harness.project)).toMatchObject({ beads: { 0: { 0: '#ff0000' } }, folded: { 7: { 7: '#0000ff' } } })
  })

  it('removes and copies: the Frame goes and its beads wait on the clipboard for a paste (ticket 1215)', () => {
    const held = withLayers(sized, { frame: { ...frameOf(sized)!, beads: { 1: { 2: '#ff0000' } } } })
    const harness = setup(held)
    const copyToClipboard = vi.fn()
    const flow = useFrameFlow({ ...harness.deps, copyToClipboard })
    flow.remove()
    flow.confirmRemoveAndCopy()
    expect(frameOf(harness.deps.harness.project)).toBeUndefined()
    expect(copyToClipboard).toHaveBeenCalledTimes(1)
    expect(copyToClipboard.mock.calls[0]![0]).toMatchObject({ colors: [['#ff0000']] })
  })

  it('takes every bead of a turned Frame longer than it is wide onto the clipboard (ticket 1272)', () => {
    const tall = withLayers(sized, { frame: { ...frameOf(sized)!, rows: 6, columns: 2, beads: { 0: { 0: '#ff0000' }, 5: { 1: '#0000ff' } } } })
    const turned = rotateFrame(tall, frameIdIn(tall))!
    const harness = setup(turned)
    const copyToClipboard = vi.fn()
    const flow = useFrameFlow({ ...harness.deps, copyToClipboard })
    flow.remove()
    flow.confirmRemoveAndCopy()
    expect(copyToClipboard.mock.calls[0]![0]).toMatchObject({ rows: 6, columns: 2, turn: 1 })
  })

  it('fits the Frame to what is drawn, or says there is nothing to fit', () => {
    const empty = setup(open)
    empty.fit()
    expect(empty.deps.replaceProject).not.toHaveBeenCalled()
    expect(empty.deps.announce).toHaveBeenCalledWith('Nothing drawn yet to fit the Frame to')

    const drawn: Project = withLayers(open, { beads: { 4: { 6: '#ff0000', 8: '#00ff00' }, 7: { 5: '#0000ff' } } })
    const { deps, fit } = setup(drawn)
    fit()
    expect(lastFrame(deps)).toEqual({ row: 4, column: 5, rows: 4, columns: 4 })
    // Fit copies the beads into the Frame, which hides them; the Canvas keeps them (ticket 1215).
    expect(beadsOfLayer(deps.harness.project, 'canvas')).toEqual(beadsOfLayer(drawn, 'canvas'))
    expect(frameOf(deps.harness.project)!.beads).toEqual({ 0: { 1: '#ff0000', 3: '#00ff00' }, 3: { 0: '#0000ff' } })
  })

  it('sets the Frame to a Selection\'s rectangle as one undo step, and leaves the bar closed (tickets 415, 473)', () => {
    const { deps, settingFrame, setTo } = setup(open)
    setTo({ row: 2, column: 3, rows: 4, columns: 5 })
    expect(lastFrame(deps)).toEqual({ row: 2, column: 3, rows: 4, columns: 5 })
    expect(settingFrame.value).toBe(false)
  })

  it('adds a Frame round the reference image, a second beside the first, one Undo step each (tickets 0883, 1222)', () => {
    const { deps, setAround } = setup(open)
    setAround({ row: 2, column: 3, rows: 4, columns: 5 })
    expect({ ...placedOf(deps.harness.project), name: frameOf(deps.harness.project)!.name }).toMatchObject({ row: 2, column: 3, rows: 4, columns: 5, name: 'Frame 1' })
    setAround({ row: 30, column: 3, rows: 6, columns: 6 })
    expect(framesOf(deps.harness.project).map((frame) => ({ ...placedOf(deps.harness.project, frameIdOf(frame)), name: frame.name }))).toMatchObject([{ row: 2, column: 3 }, { row: 30, column: 3, rows: 6, columns: 6, name: 'Frame 2' }])
    deps.harness.history.onUndo()
    expect(framesOf(deps.harness.project)).toHaveLength(1)
  })

  it('refuses a Frame that would meet another Frame\'s margin, naming that Frame (ticket 1222)', () => {
    const { deps, setAround, setTo } = setup(open)
    setAround({ row: 2, column: 3, rows: 4, columns: 5 })
    const calls = deps.replaceProject.mock.calls.length
    setTo({ row: 2, column: 10, rows: 4, columns: 5 })
    setAround({ row: 8, column: 3, rows: 4, columns: 5 })
    expect(deps.replaceProject).toHaveBeenCalledTimes(calls)
    expect(deps.showToast).toHaveBeenCalledWith('frame-meets', 'Too close to Frame 1. Frames and their margins can’t meet.', 'warning')
  })

  describe('Frame from Selection starts where it was picked (ticket 1403)', () => {
    const woven = (technique: 'brick') =>
      withFrame(createProject({ technique, beadId: 'toho-cube-1.5mm', size: { width: 12, height: 12, unit: 'beads' } }), undefined, frameIdIn(createProject({ technique, beadId: 'toho-cube-1.5mm', size: { width: 12, height: 12, unit: 'beads' } })))

    it('makes a Loom Frame of the rectangle, with no start', () => {
      const { deps, setTo } = setup(open)
      setTo({ row: 1, column: 1, rows: 3, columns: 3 })
      expect(deps.showToast).not.toHaveBeenCalled()
    })

    it('makes a brick stitch Frame of exactly the rows picked, holding that its first row is a shifted one, and says nothing', () => {
      const { deps, setTo } = setup(woven('brick'))
      setTo({ row: 3, column: 0, rows: 4, columns: 4 })
      expect(deps.showToast).not.toHaveBeenCalled()
      expect(framesOf(deps.harness.project)).toHaveLength(1)
    })

    it('goes back by a stitch only, with a Drop of 4', () => {
      const { deps, setTo } = setup(withLayers(woven('brick'), { techniqueSettings: { brickDrop: 4 } }))
      setTo({ row: 11, column: 0, rows: 4, columns: 4 })
      expect(deps.showToast).not.toHaveBeenCalled()
      expect(frameOf(deps.harness.project)).toMatchObject({ rows: 7 })
    })
  })

  it('has the bar closed by default and toggles it (tickets 452, 473)', () => {
    const { settingFrame, toggleHandles } = setup()
    expect(settingFrame.value).toBe(false)
    toggleHandles()
    expect(settingFrame.value).toBe(true)
    toggleHandles()
    expect(settingFrame.value).toBe(false)
    toggleHandles()
    expect(settingFrame.value).toBe(true)
  })

  it('names the Frame as one Undo step, and an empty name gives Frame 1 back, even once a pass is done (tickets 555, 1222)', () => {
    const { deps, rename } = setup(moveToRow(sized, 1, frameIdIn(sized)))
    rename('Moth wing')
    expect(frameOf(deps.harness.project)!.name).toBe('Moth wing')
    rename('')
    expect(frameOf(deps.harness.project)!.name).toBe('Frame 1')
    expect(deps.replaceProject).toHaveBeenCalledTimes(2)
  })

  it('resizes to a typed size, both sides evenly, as one Undo step, and not once a pass is done (ticket 473)', () => {
    const big = withLayers(sized, { frame: { technique: 'loom' as const, row: 4, column: 4, rows: 6, columns: 6, beads: {} } })
    const { deps, resizeTo } = setup(big)
    resizeTo(10, 8)
    expect(lastFrame(deps)).toEqual({ row: 3, column: 2, rows: 8, columns: 10 })
    expect(deps.announce).toHaveBeenCalledTimes(1)
    deps.harness.history.onUndo()
    expect(frameSheetOf(deps.harness.project)).toEqual(frameSheetOf(big))

    const same = setup(big)
    same.resizeTo(6, 6)
    expect(same.deps.replaceProject).not.toHaveBeenCalled()
    const locked = setup(moveToRow(big, 1, frameIdIn(big)))
    locked.resizeTo(10, 10)
    expect(locked.deps.replaceProject).not.toHaveBeenCalled()
  })

  it('has no edit with no Project open, with no Frame, or once Row progress holds the Frame; it is on again when the passes are reset (tickets 411, 452)', () => {
    for (const project of [null, open, moveToRow(sized, 1, frameIdIn(sized))]) {
      const { settingFrame, toggleHandles } = setup(project)
      toggleHandles()
      expect(settingFrame.value).toBe(false)
    }
  })

  describe('from the keyboard', () => {
    const key = (name: string, init: KeyboardEventInit = {}) => new KeyboardEvent('keydown', { key: name, ...init })

    it('ignores other keys', () => {
      const { deps, onKey } = setup()
      expect(onKey(key('a'))).toBe(false)
      expect(onKey(key('Enter'))).toBe(false)
      expect(deps.replaceProject).not.toHaveBeenCalled()
    })

    it('moves the Frame with the arrows and resizes it from the bottom-right with Shift', () => {
      const { deps, onKey } = setupEditing()
      expect(onKey(key('ArrowRight'))).toBe(true)
      expect(lastFrame(deps)).toEqual({ ...sizedRect, column: 1 })
      expect(onKey(key('ArrowDown', { shiftKey: true }))).toBe(true)
      expect(lastFrame(deps)).toEqual({ ...sizedRect, column: 1, rows: 4 })
      expect(onKey(key('ArrowRight', { shiftKey: true }))).toBe(true)
      expect(lastFrame(deps)).toEqual({ ...sizedRect, column: 1, rows: 4, columns: sizedRect.columns + 1 })
    })

    it('still moves the Frame with the arrows once Row progress has started, but does not resize it', () => {
      const { deps, onKey } = setup(moveToRow(sized, 1, frameIdIn(sized)))
      expect(onKey(key('ArrowDown', { shiftKey: true }))).toBe(true)
      expect(deps.replaceProject).not.toHaveBeenCalled()
      expect(onKey(key('ArrowRight'))).toBe(true)
      expect(lastFrame(deps)).toEqual({ ...sizedRect, column: 1 })
    })
  })

  describe('the Technique (ticket 351)', () => {
    it('changes the Technique as one undo step, announced, keeping every bead and the Frame', () => {
      const { deps, setTechnique } = setup()
      const before = deps.harness.project
      setTechnique('peyote')
      expect(layersView(deps.harness.project)).toMatchObject({ technique: 'loom', frame: { ...frameSheetOf(before), technique: 'peyote' }, beads: beadsOfLayer(before, 'canvas') })
      expect(deps.harness.resetAfterFrameChange).toHaveBeenCalledTimes(1)
      expect(deps.announce).toHaveBeenCalledWith('Technique changed to Peyote')
      deps.harness.history.onUndo()
      expect(frameOf(deps.harness.project)?.technique).toBe('loom')
      deps.harness.history.onRedo()
      expect(frameOf(deps.harness.project)?.technique).toBe('peyote')
    })

    it('is no step when the Technique is the one already used', () => {
      const { deps, setTechnique } = setup()
      setTechnique('loom')
      expect(deps.replaceProject).not.toHaveBeenCalled()
      expect(deps.harness.history.canUndo.value).toBe(false)
    })
  })

  describe('the Canvas\'s Technique (ticket 492)', () => {
    it('is changed as one announced Undo step, the Frame keeping its own', () => {
      const { deps, setLayerTechnique } = setup()
      setLayerTechnique('canvas', 'peyote')
      expect(layersView(deps.harness.project)).toMatchObject({ technique: 'peyote', frame: { technique: 'loom' } })
      expect(deps.announce).toHaveBeenCalledWith('Technique changed to Peyote')
      deps.harness.history.onUndo()
      expect(canvasOf(deps.harness.project).technique).toBe('loom')
    })

    it('is allowed once Row progress has a pass done', () => {
      const { deps, setLayerTechnique } = setup(moveToRow(sized, 1, frameIdIn(sized)))
      setLayerTechnique('canvas', 'brick')
      expect(canvasOf(deps.harness.project).technique).toBe('brick')
    })

    it('changes the Drop of the Canvas alone', () => {
      const { deps, setWeaveSetting } = setup(withLayers(sized, { technique: 'brick' }))
      setWeaveSetting('canvas', 'brickDrop', 3)
      expect(canvasOf(deps.harness.project).techniqueSettings?.brickDrop).toBe(3)
      expect(frameOf(deps.harness.project)?.techniqueSettings?.brickDrop).toBeUndefined()
    })
  })

  describe('a Canvas Mirror Area the change leaves unfit (ticket 1029)', () => {
    /** The Canvas with a Mirror Area 16 across, 3 Left–right Axes in Mirror mode: a Fitting size on loom, not on peyote. */
    const mirrored: Project = { ...sized, mirror: { ...MIRROR_OFF, axes: { ...MIRROR_OFF.axes, leftRight: true }, counts: { leftRight: 3, topBottom: 1 }, place: { layer: 'canvas', area: { row: 0, column: 0, rows: 9, columns: 16 } } } }

    it('grows within the change\'s Undo step and says so, and Undo takes back the Technique and the size together', () => {
      const { deps, setLayerTechnique } = setup(mirrored)
      setLayerTechnique('canvas', 'peyote')
      expect(mirrorSettingOf(deps.harness.project).place).toEqual({ layer: 'canvas', area: { row: 0, column: 0, rows: 9, columns: 17 } })
      expect(deps.showToast).toHaveBeenCalledWith('mirror-grown', expect.stringContaining('17×9'), 'info')
      deps.harness.history.onUndo()
      expect(canvasOf(deps.harness.project).technique).toBe('loom')
      expect(mirrorSettingOf(deps.harness.project)).toEqual(mirrored.mirror)
      expect(deps.harness.history.canUndo.value).toBe(false)
    })

    it('grows for a Drop too, and leaves alone an Area the change leaves fitting', () => {
      const { deps, setLayerTechnique, setWeaveSetting } = setup(mirrored)
      setLayerTechnique('canvas', 'brick')
      expect(mirrorSettingOf(deps.harness.project).place).toEqual(mirrored.mirror!.place)
      expect(deps.showToast).not.toHaveBeenCalled()
      setWeaveSetting('canvas', 'brickDrop', 3)
      expect(deps.showToast).not.toHaveBeenCalled()
      setLayerTechnique('canvas', 'peyote')
      setWeaveSetting('canvas', 'peyoteDrop', 2)
      expect(deps.showToast).toHaveBeenCalledTimes(2)
    })
  })

  describe('a Technique switch asks nothing (tickets 507, 0644)', () => {
    const drawnCanvas = withLayers(sized, { beads: { 0: { 0: '#111111', 1: '#222222' } } })

    it('switches a layer with drawn beads at once, every bead keeping its place, as one Undo step', () => {
      const { deps, setLayerTechnique } = setup(drawnCanvas)
      setLayerTechnique('canvas', 'peyote')
      expect(layersView(deps.harness.project)).toMatchObject({ technique: 'peyote', beads: beadsOfLayer(drawnCanvas, 'canvas') })
      deps.harness.history.onUndo()
      expect(canvasOf(deps.harness.project).technique).toBe('loom')
    })

    it('keeps the Frame\'s Folded beads (ticket 0638)', () => {
      const folded = withColors({}, [{ row: 5, column: 0, color: '#111111' }])
      const { deps, setTechnique } = setup(withLayers(sized, { frame: { ...frameOf(sized)!, folded } }))
      setTechnique('brick')
      expect(frameOf(deps.harness.project)).toMatchObject({ technique: 'brick', folded })
    })

    it('takes brick stitch\'s Drop kept from before back to brick stitch (ticket 477)', () => {
      const { deps, setLayerTechnique, setWeaveSetting } = setup(withLayers(drawnCanvas, { technique: 'brick' }))
      setWeaveSetting('canvas', 'brickDrop', 3)
      setLayerTechnique('canvas', 'loom')
      setLayerTechnique('canvas', 'brick')
      expect(layersView(deps.harness.project)).toMatchObject({ technique: 'brick', techniqueSettings: { brickDrop: 3 } })
      expect(deps.announce).toHaveBeenCalledWith('Technique changed to Brick stitch')
    })

  })

  describe('the Frame\'s Technique once a row is marked done (ticket 1184)', () => {
    const woven = moveToRow(sized, 2, frameIdIn(sized))

    it('asks first, and Cancel leaves the Project as it was', () => {
      const { deps, setTechnique, techniqueChangeName, cancelTechniqueChange } = setup(woven)
      setTechnique('brick')
      expect(deps.dialogs.open.value).toBe('technique-change')
      expect(techniqueChangeName.value).toBe('Brick stitch')
      expect(deps.harness.project).toBe(woven)
      cancelTechniqueChange()
      expect(deps.dialogs.open.value).toBeUndefined()
      expect(deps.harness.project).toBe(woven)
      expect(deps.harness.history.canUndo.value).toBe(false)
    })

    it('resets Row progress and changes on a yes, one Undo step bringing back both (ticket 1292)', () => {
      const { deps, setTechnique, confirmTechniqueChange } = setup(woven)
      setTechnique('brick')
      confirmTechniqueChange()
      expect(frameOf(deps.harness.project)?.technique).toBe('brick')
      expect(rowProgressOf(deps.harness.project, frameIdIn(deps.harness.project))).toBe(0)
      expect(deps.announce).toHaveBeenCalledWith('Technique changed to Brick stitch')
      deps.harness.history.onUndo()
      expect(deps.harness.project).toMatchObject({ layers: woven.layers })
      expect(deps.harness.history.canUndo.value).toBe(false)
    })
  })

  describe('the Drop (tickets 477, 0691)', () => {
    const brick = withLayers(sized, { frame: { ...frameOf(sized)!, technique: 'brick' as const } })

    it('changes brick stitch\'s Drop as one announced undo step, keeping every bead and the Frame row', () => {
      const { deps, setWeaveSetting } = setup(brick)
      const before = deps.harness.project
      setWeaveSetting(FRAME_ID, 'brickDrop', 3)
      expect(layersView(deps.harness.project)).toMatchObject({ frame: { ...frameSheetOf(before), techniqueSettings: { brickDrop: 3 } }, beads: beadsOfLayer(before, 'canvas') })
      expect(deps.announce).toHaveBeenCalledWith('Drop changed to 3')
      deps.harness.history.onUndo()
      expect(frameOf(deps.harness.project)?.techniqueSettings?.brickDrop ?? 1).toBe(1)
      deps.harness.history.onRedo()
      expect(frameOf(deps.harness.project)?.techniqueSettings?.brickDrop).toBe(3)
    })

    it('is no step for the number already used', () => {
      const { deps, setWeaveSetting } = setup(brick)
      setWeaveSetting(FRAME_ID, 'brickDrop', 1)
      expect(deps.replaceProject).not.toHaveBeenCalled()
    })

    it('changes it over drawn beads, keeping every one (ticket 0626)', () => {
      const drawn = withLayers(brick, { frame: { ...frameOf(brick)!, beads: { 0: { 0: '#111111', 1: '#222222' } } } })
      const { deps, setWeaveSetting } = setup(drawn)
      setWeaveSetting(FRAME_ID, 'brickDrop', 2)
      expect(frameOf(deps.harness.project)).toMatchObject({ techniqueSettings: { brickDrop: 2 }, beads: frameOf(drawn)!.beads })
    })

    it('changes peyote\'s Drop as one announced undo step, keeping every bead, and brick stitch\'s kept off it (ticket 0691)', () => {
      const drawn = withLayers(sized, { frame: { ...frameOf(sized)!, technique: 'peyote' as const, techniqueSettings: { brickDrop: 3 }, beads: { 0: { 0: '#111111', 1: '#222222' } } } })
      const { deps, setWeaveSetting, setTechnique } = setup(drawn)
      setWeaveSetting(FRAME_ID, 'peyoteDrop', 2)
      expect(frameOf(deps.harness.project)).toMatchObject({ techniqueSettings: { brickDrop: 3, peyoteDrop: 2 }, beads: frameOf(drawn)!.beads })
      expect(deps.announce).toHaveBeenCalledWith('Drop changed to 2')
      setTechnique('brick')
      setTechnique('peyote')
      expect(frameOf(deps.harness.project)?.techniqueSettings).toEqual({ brickDrop: 3, peyoteDrop: 2 })
      deps.harness.history.onUndo()
      deps.harness.history.onUndo()
      deps.harness.history.onUndo()
      expect(frameOf(deps.harness.project)?.techniqueSettings?.peyoteDrop ?? 1).toBe(1)
    })

    it('leaves the Frame\'s Drop alone while Row progress is on', () => {
      const peyote = withLayers(sized, { frame: { ...frameOf(sized)!, technique: 'peyote' as const } })
      const { deps, setWeaveSetting } = setup(moveToRow(peyote, 1, frameIdIn(peyote)))
      setWeaveSetting(FRAME_ID, 'peyoteDrop', 2)
      expect(frameOf(deps.harness.project)?.techniqueSettings?.peyoteDrop ?? 1).toBe(1)
    })
  })

  it('brings the Frame into view', () => {
    const { deps, bringIntoView } = setup()
    bringIntoView()
    expect(deps.centreOn).toHaveBeenCalledWith(coversOf(sized)[0]!.sheet)
  })

  describe('the edge steppers (ticket 417)', () => {
    it('moves one edge a bead at a time, each press one Undo step, the other edges staying', () => {
      const big = withLayers(sized, { frame: { technique: 'loom' as const, row: 2, column: 2, rows: 6, columns: 6, beads: {} } })
      const { deps, stepEdge } = setup(big)
      const frame = { technique: 'loom' as const, row: 2, column: 2, rows: 6, columns: 6 }
      const beforeEdits = big
      stepEdge('right', 1)
      expect(lastFrame(deps)).toEqual({ ...rect(frame), columns: frame.columns + 1 })
      stepEdge('left', 1)
      expect(lastFrame(deps)).toEqual({ ...rect(frame), column: frame.column - 1, columns: frame.columns + 2 })
      stepEdge('top', -1)
      expect(lastFrame(deps)).toEqual({ ...rect(frame), column: frame.column - 1, columns: frame.columns + 2, row: frame.row + 1, rows: frame.rows - 1 })
      expect(deps.announce).toHaveBeenCalledTimes(3)
      deps.harness.history.onUndo()
      expect(placedOf(deps.harness.project)).toEqual({ ...rect(frame), column: frame.column - 1, columns: frame.columns + 2 })
      deps.harness.history.onUndo()
      deps.harness.history.onUndo()
      expect(frameSheetOf(deps.harness.project)).toEqual(frameSheetOf(beforeEdits))
      expect(deps.harness.history.canUndo.value).toBe(false)
    })

    it('is no step at four beads, and never shrinks the Frame past them (ticket 473)', () => {
      const { deps, stepEdge } = setup(withLayers(sized, { frame: { technique: 'loom' as const, row: 2, column: 2, rows: 4, columns: 4, beads: {} } }))
      for (const edge of ['top', 'bottom', 'left', 'right'] as const) stepEdge(edge, -1)
      expect(deps.replaceProject).not.toHaveBeenCalled()
    })

    it('steps the top edge a row at a time where rows alternate', () => {
      const woven = withLayers(sized, { technique: 'brick', frame: { technique: 'brick' as const, row: 4, column: 0, rows: 6, columns: 3, beads: {} } })
      const was = placedOf(woven)!
      const { deps, stepEdge } = setup(woven)
      stepEdge('top', 1)
      // The Canvas positions it covers (by their middles) grow by a row on top, the columns as they were.
      expect(lastFrame(deps)).toEqual({ ...was, row: was.row - 1, rows: was.rows + 1 })
    })

    it('steps the top edge by N rows on brick stitch with a Drop of N, a stitch (tickets 0691, 1403)', () => {
      const dropped = withLayers(sized, { technique: 'brick', frame: { technique: 'brick' as const, techniqueSettings: { brickDrop: 2 }, row: 4, column: 0, rows: 6, columns: 3, beads: {} } })
      const was = placedOf(dropped)!
      const { deps, stepEdge } = setup(dropped)
      stepEdge('top', 1)
      expect(lastFrame(deps)).toEqual({ ...was, row: was.row - 2, rows: was.rows + 2 })
    })

    it('steps the left edge a column on peyote, by N with a Drop of N (tickets 0691, 0734, 1403)', () => {
      const peyote = { technique: 'peyote' as const, row: 0, column: 4, rows: 3, columns: 6, beads: {} }
      const woven = withLayers(sized, { technique: 'peyote', frame: peyote })
      const was = placedOf(woven)!
      const { deps, stepEdge } = setup(woven)
      stepEdge('left', 1)
      expect(lastFrame(deps)).toEqual({ ...was, column: was.column - 1, columns: was.columns + 1 })
      const withDrop = withLayers(sized, { technique: 'peyote', frame: { ...peyote, techniqueSettings: { peyoteDrop: 2 } } })
      const dropped = setup(withDrop)
      dropped.stepEdge('left', 1)
      expect(lastFrame(dropped.deps)).toEqual({ ...placedOf(withDrop)!, column: placedOf(withDrop)!.column - 2, columns: placedOf(withDrop)!.columns + 2 })
    })

    it('does nothing with no Frame, or once Row progress holds it (ticket 411)', () => {
      for (const project of [open, moveToRow(sized, 1, frameIdIn(sized))]) {
        const { deps, stepEdge } = setup(project)
        stepEdge('right', 1)
        expect(deps.replaceProject).not.toHaveBeenCalled()
      }
    })
  })

  describe('Add Frame from Starter (tickets 495, 0596, 1222)', () => {
    const star = starterById('star')

    it('puts the Starter\'s design in the middle of the view in an open Project, over the Canvas, as one announced Undo step', () => {
      const painted = withLayers(open, { beads: { 22: { 33: '#00ff00' } } })
      const { deps, placeFromStarter } = setup(painted)
      placeFromStarter(star, { sizes: { partSize: 5 } })
      const frame = frameOf(deps.harness.project)!
      expect(frame).toMatchObject({ shape: 'star', settings: { partSize: 5 } })
      // Round the middle of the view, (20, 30).
      const at = placedOf(deps.harness.project)!
      expect([at.row < 20, at.row + at.rows > 20, at.column < 30, at.column + at.columns > 30]).toEqual([true, true, true, true])
      expect(Object.keys(frame.beads).length).toBeGreaterThan(0)
      expect(beadsOfLayer(deps.harness.project, 'canvas')).toBe(beadsOfLayer(painted, 'canvas'))
      expect(deps.announce).toHaveBeenCalledWith('Star Frame set, part size 5')
      deps.harness.history.onUndo()
      expect(frameOf(deps.harness.project)).toBeUndefined()
    })

    it('adds a Frame beside the one there, which stays as it is, named Frame 2 once the first is Frame 1 (ticket 1222)', () => {
      const first = withLayers(sized, { frame: { ...frameOf(sized)!, name: 'Frame 1' } })
      const { deps, placeFromStarter } = setup(first)
      placeFromStarter(star, { sizes: { partSize: 5 } })
      const frames = framesOf(deps.harness.project)
      expect(frames).toHaveLength(2)
      expect(frames[0]).toEqual(framesOf(first)[0])
      expect(frames[1]).toMatchObject({ shape: 'star', name: 'Frame 2' })
      expect(rowProgressOf(deps.harness.project, frameIdOf(frames[1]!))).toBe(0)
      expect(frameMet(deps.harness.project, frameIdOf(frames[1]!))).toBeUndefined()
      deps.harness.history.onUndo()
      expect(framesOf(deps.harness.project)).toEqual(framesOf(first))
    })

    it('adds a Frame while a pass is done on another, which keeps its passes', () => {
      const done = moveToRow(sized, 1, frameIdIn(sized))
      const { deps, placeFromStarter } = setup(done)
      placeFromStarter(star, { sizes: { partSize: 5 } })
      expect(framesOf(deps.harness.project)).toHaveLength(2)
      expect(rowProgressStarted(deps.harness.project, frameIdIn(done))).toBe(true)
    })

    it('adds nothing at the most Frames', () => {
      let full: Project = sized
      for (let made = 1; made < MAX_FRAMES; made += 1) full = withFrameSheet(full, { rows: 3, columns: 4, beads: {}, technique: 'loom' }, { frame: frameIdOf({ id: `more-${made}` }) })
      const { deps, placeFromStarter } = setup(full)
      placeFromStarter(star, { sizes: { partSize: 5 } })
      expect(deps.replaceProject).not.toHaveBeenCalled()
    })
  })
})

describe('Add as Frame from a Motif on the Shelf', () => {
  const motif: Motif = { id: 'm', name: 'Rose', technique: 'loom', gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [{ row: 0, column: 0, color: '#e63746' }], codes: {}, addedAt: 1 }

  it('adds a Frame as one announced Undo step', () => {
    const { deps, placeMotif } = setup(sized)
    expect(placeMotif(motif)).toBe(true)
    expect(framesOf(deps.harness.project)).toHaveLength(framesOf(sized).length + 1)
    expect(deps.announce).toHaveBeenCalledWith('Rose added as a Frame')
  })

  it('gives the Frame its default name (ticket 1450)', () => {
    const { deps, placeMotif } = setup(sized)
    placeMotif(motif)
    expect(framesOf(deps.harness.project)[1]!.name).toBe('Frame 2')
  })

  it('adds nothing at the most Frames', () => {
    let full: Project = sized
    for (let made = 1; made < MAX_FRAMES; made += 1) full = withFrameSheet(full, { rows: 3, columns: 4, beads: {}, technique: 'loom' }, { frame: frameIdOf({ id: `more-${made}` }) })
    const { deps, placeMotif } = setup(full)
    expect(placeMotif(motif)).toBe(false)
    expect(deps.replaceProject).not.toHaveBeenCalled()
  })
})

describe('useFrameFlow on a turned Frame (ticket 1016)', () => {
  /** A loom Frame of 4 rows and 6 columns turned a quarter: it lies 4 wide and 6 tall, its own top on the right as seen. */
  const turned = rotateFrame(withLayers(sized, { beads: {}, frame: { technique: 'loom' as const, row: 20, column: 20, rows: 4, columns: 6, beads: {} } }), frameIdIn(withLayers(sized, { beads: {}, frame: { technique: 'loom' as const, row: 20, column: 20, rows: 4, columns: 6, beads: {} } })))!
  /** The size it lies at as seen: a Frame has no Canvas row and column of its own (spec 1234). */
  const seen = (flow: ReturnType<typeof setup>) => sizeAsSeen(laidFrame(flow.deps.harness.project, frameIdIn(flow.deps.harness.project)))
  const sizeAsSeen = (laid: Rect | undefined) => laid && { rows: laid.rows, columns: laid.columns }

  it('drags the seen edge a handle stands on, the opposite edge staying, as one announced Undo step', () => {
    const flow = setupEditing(turned)
    expect(flow.settingFrame.value).toBe(true)
    flow.press({ kind: 'handle', edges: ['right'] }, { row: 22, column: 24 })
    flow.drag({ row: 22, column: 26 })
    expect(sizeAsSeen(laidFrame(flow.draftProject.value!, frameIdIn(flow.draftProject.value!)))).toEqual({ rows: 6, columns: 6 })
    flow.release()
    expect(seen(flow)).toEqual({ rows: 6, columns: 6 })
    expect(flow.deps.announce).toHaveBeenCalledWith('Frame set, width 6, height 6')
    flow.deps.harness.history.onUndo()
    expect(seen(flow)).toEqual({ rows: 6, columns: 4 })
  })

  it('steps an edge as seen from the Frame panel, and takes a Width and Height typed as seen', () => {
    const flow = setup(turned)
    flow.stepEdge('right', 1)
    expect(seen(flow)).toEqual({ rows: 6, columns: 5 })
    flow.stepEdge('top', -1)
    expect(seen(flow)).toEqual({ rows: 5, columns: 5 })
    flow.resizeTo(7, 9)
    expect(seenSize(frameOf(flow.deps.harness.project)!)).toEqual({ columns: 7, rows: 9 })
  })

  it('grows from its bottom-right as seen with Shift and the arrows', () => {
    const flow = setupEditing(turned)
    flow.onKey(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true }))
    expect(seen(flow)).toEqual({ rows: 6, columns: 5 })
    flow.onKey(new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true }))
    expect(seen(flow)).toEqual({ rows: 7, columns: 5 })
  })
})

describe('useFrameFlow with a Custom frame (ticket 0592)', () => {
  /** The open Project with an empty Custom frame of a Frame shape and size. */
  function custom(shape: FrameShapeId, size: number): Project {
    const result = changeFrame(open, { custom: { shape, size, centre: { row: 20, column: 30 } } }, frameIdIn(open))
    if (result.kind !== 'changed') throw new Error(result.kind)
    return result.project
  }

  it('shows each Rounds press at once, folds what fewer Rounds leave out without asking, and commits once the panel closes (ticket 0640)', () => {
    const { deps, setSettings } = setup(custom('triangle', 9))
    deps.harness.replaceProject(withLayers(deps.harness.project, { frame: { ...frameOf(deps.harness.project)!, beads: { 8: { 0: '#ff0000' } } } }))
    const painted = deps.harness.project
    setSettings({ rounds: 8 })
    expect(frameOf(deps.harness.project)).toMatchObject({ settings: { rounds: 8 }, beads: {} })
    setSettings({ rounds: 7 })
    setSettings({ rounds: 10 })
    expect(frameOf(deps.harness.project)).toMatchObject({ settings: { rounds: 10 } })
    expect(deps.announce).toHaveBeenLastCalledWith('Rounds: 10')
    expect(deps.harness.history.canUndo.value).toBe(false)
    deps.settle()
    expect(deps.harness.history.canUndo.value).toBe(true)
    deps.harness.history.onUndo()
    expect(frameSheetOf(deps.harness.project)).toEqual(frameSheetOf(painted))
    expect(deps.harness.history.canUndo.value).toBe(false)
  })

  it('adds a rectangular Frame round the reference image beside it, the Custom frame and its beads left as they were (tickets 0883, 1222)', () => {
    const { deps, setAround } = setup(custom('triangle', 9))
    deps.harness.replaceProject(withLayers(deps.harness.project, { frame: { ...frameOf(deps.harness.project)!, beads: { 8: { 0: '#ff0000' } } } }))
    const painted = deps.harness.project
    setAround({ row: 100, column: 100, rows: 4, columns: 5 })
    expect(framesOf(deps.harness.project)).toHaveLength(2)
    expect(framesOf(deps.harness.project)[0]).toEqual(framesOf(painted)[0])
    expect(framesOf(deps.harness.project)[1]).toMatchObject({ rows: 4, columns: 5 })
    expect(placedOf(deps.harness.project, frameIdOf(framesOf(deps.harness.project)[1]!))).toMatchObject({ row: 100, column: 100, rows: 4, columns: 5 })
    deps.harness.history.onUndo()
    expect(frameSheetOf(deps.harness.project)).toEqual(frameSheetOf(painted))
  })

  it('sizes a Star and a Kaleidocycle by Part size and a Kite by Rows (ticket 0593)', () => {
    const star = setup(custom('star', 10))
    star.setSettings({ partSize: 8 })
    expect(frameOf(star.deps.harness.project)!.settings).toEqual({ partSize: 8 })
    expect(star.deps.announce).toHaveBeenLastCalledWith('Part size: 8')
    const kaleidocycle = setup(custom('kaleidocycle', 9))
    kaleidocycle.setSettings({ partSize: 11 })
    expect(frameOf(kaleidocycle.deps.harness.project)!.settings).toEqual({ partSize: 11 })
    const kite = setup(custom('kite', 21))
    kite.setSettings({ rows: 30 })
    expect(kite.deps.announce).toHaveBeenLastCalledWith('Rows: 30')
  })

  it('changes a Fringe earring one setting at a time, folding without asking (tickets 0597, 0640, 1336)', () => {
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 7, topRows: 7, fringeStyle: 'straight', fringeLength: 12 }, centre: { row: 20, column: 30 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error(placed.kind)
    const { deps, setSettings } = setup(placed.project)
    setSettings({ fringeLength: 14 })
    expect(frameOf(deps.harness.project)!.settings).toMatchObject({ fringeLength: 14 })
    expect(deps.announce).toHaveBeenLastCalledWith('Fringe length: 14')
    deps.harness.history.onUndo()
    expect(frameOf(deps.harness.project)).toMatchObject({ settings: { fringeLength: 12 } })
  })

  it('steps a Fringe earring\'s Width at one edge, by the popover or Shift and an arrow, one announced Undo step each (ticket 1460)', () => {
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 7, topRows: 5, fringeStyle: 'straight', fringeLength: 12 }, centre: { row: 20, column: 30 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error(placed.kind)
    const { deps, stepEdge, onKey } = setupEditing(placed.project)
    const settings = () => frameOf(deps.harness.project)!.settings
    stepEdge('left', 1)
    expect(settings()).toMatchObject({ topWidth: 8, topRows: 5, fringeLength: 12 })
    expect(deps.announce).toHaveBeenLastCalledWith('Width: 8')
    onKey(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true }))
    expect(settings()).toMatchObject({ topWidth: 9, topRows: 5, fringeLength: 12 })
    deps.harness.history.onUndo()
    expect(settings()).toMatchObject({ topWidth: 8 })
  })

  it('steps its size setting by a resize handle drag, one announced Undo step, as for any Frame (ticket 0669)', () => {
    const triangle = custom('triangle', 4)
    const { deps, settingFrame, dragFrame } = setupEditing(triangle)
    expect(settingFrame.value).toBe(true)
    const frame = frameOf(triangle)!
    // The handle stands on the Canvas positions the Frame covers.
    const at = placedOf(triangle)!
    const right = at.column + at.columns - 1
    dragFrame({ kind: 'handle', edges: ['right'] }, { row: at.row, column: right }, { row: at.row, column: right + frameOf(custom('triangle', 6))!.columns - frame.columns })
    expect(deps.announce).toHaveBeenLastCalledWith('Rounds: 6')
    deps.harness.history.onUndo()
    expect(frameOf(deps.harness.project)).toEqual(frame)
  })

  it('says why a saved peyote Fringe earring\'s Width moved when its Drop was raised (tickets 0814, 1511)', () => {
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 7, topRows: 4, fringeStyle: 'straight', fringeLength: 9 }, centre: { row: 20, column: 30 }, weave: { technique: 'peyote' } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error(placed.kind)
    const { deps, setWeaveSetting } = setup(placed.project)
    setWeaveSetting(frameIdIn(placed.project), 'peyoteDrop', 2)
    expect(deps.showToast).toHaveBeenCalledWith('frame-odd-width', expect.stringContaining('Width is now 6'), 'info')
  })

  it('switches a saved peyote Fringe earring away, and Undo brings peyote back (ticket 1511)', () => {
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 7, topRows: 4, fringeStyle: 'straight', fringeLength: 9 }, centre: { row: 20, column: 30 }, weave: { technique: 'peyote' } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error(placed.kind)
    const { deps, setTechnique } = setup(placed.project)
    setTechnique('brick')
    setTechnique('peyote')
    expect(frameOf(deps.harness.project)!.technique).toBe('brick')
    deps.harness.history.onUndo()
    expect(frameOf(deps.harness.project)!.technique).toBe('peyote')
  })

  it('says why a Diamond top\'s Width moved when its Drop was raised (ticket 1433)', () => {
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 45, topRows: 45, topShape: 'diamond', fringeStyle: 'v', fringeLength: 20 }, centre: { row: 20, column: 30 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error(placed.kind)
    const { deps, setWeaveSetting } = setup(placed.project)
    setWeaveSetting(frameIdIn(placed.project), 'brickDrop', 2)
    expect(deps.showToast).toHaveBeenCalledWith('frame-odd-width', expect.stringContaining('Width is now 37: the widest a diamond top'), 'info')
  })

  it('says nothing of the Width when a Fringe earring\'s top keeps it in another Weave (ticket 1450)', () => {
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 5, topRows: 4, fringeStyle: 'straight', fringeLength: 9 }, centre: { row: 20, column: 30 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error(placed.kind)
    const { deps, setTechnique } = setup(placed.project)
    setTechnique('loom')
    expect(frameOf(deps.harness.project)).toMatchObject({ technique: 'loom', settings: { topWidth: 5 } })
    expect(deps.showToast).not.toHaveBeenCalled()
  })

  it('says nothing of a Width for a Frame that is no Fringe earring (ticket 1450)', () => {
    const { deps, setTechnique } = setup()
    setTechnique('peyote')
    expect(frameOf(deps.harness.project)!.technique).toBe('peyote')
    expect(deps.showToast).not.toHaveBeenCalled()
  })

  it('announces the setting a Fringe earring\'s handle drove: its bottom handle Fringe length (ticket 0814)', () => {
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 7, topRows: 6, fringeStyle: 'straight', fringeLength: 12 }, centre: { row: 20, column: 30 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error(placed.kind)
    const { deps, dragFrame } = setupEditing(placed.project)
    const at = placedOf(placed.project)!
    const bottom = at.row + at.rows - 1
    dragFrame({ kind: 'handle', edges: ['bottom'] }, { row: bottom, column: at.column }, { row: bottom + 2, column: at.column })
    expect(deps.announce).toHaveBeenLastCalledWith('Fringe length: 14')
  })

  it('asks before removing it, as for any Frame, and removes it on Yes (ticket 0669)', () => {
    const triangle = custom('triangle', 9)
    const { deps, remove, removeConfirmOpen, confirmRemove } = setup(withLayers(triangle, { frame: { ...frameOf(triangle)!, beads: { 0: { 0: '#ff0000' } } } }))
    remove()
    expect(removeConfirmOpen.value).toBe(true)
    confirmRemove()
    expect(frameOf(deps.harness.project)).toBeUndefined()
  })
})

describe('useFrameFlow asking for a Frame\'s settings popover (tickets 0935, 1222)', () => {
  it('names the Frame whose ··· button is asked to open it, and brings that Frame into view', () => {
    const { deps, openSettings, popoverAsked } = setup()
    openSettings()
    expect(popoverAsked.value).toBe(frameIdIn(deps.harness.project))
    expect(deps.centreOn).toHaveBeenCalledWith(coversOf(deps.harness.project)[0]!.sheet)
  })

  it('asks for none without a Frame', () => {
    const { openSettings, popoverAsked } = setup(open)
    openSettings()
    expect(popoverAsked.value).toBeUndefined()
  })
})
