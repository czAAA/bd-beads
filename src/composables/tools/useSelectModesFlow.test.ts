import { describe, expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import type { Rect } from '../../domain/canvas'
import { createProject } from '../../domain/createProject'
import type { GridPosition } from '../../domain/grid'
import { beadColorAt } from '../../domain/layerBeads'
import { createPalette, defaultPaletteIds } from '../../domain/palette'
import type { Project } from '../../domain/project'
import type { Tool } from '../../domain/tool'
import { en } from '../../i18n/en'
import { editHarness } from '../../testUtils/editHarness'
import { frameIdIn, FRAME_ID } from '../../testUtils/frameId'
import { paintAt } from '../../testUtils/layers'
import { withFrame } from '../../testUtils/withFrame'
import { useMirrorFlow } from './useMirrorFlow'
import { useSelectionGesture } from './useSelectionGesture'
import { useSelectModesFlow } from './useSelectModesFlow'
import { useToolAndColor } from './useToolAndColor'

const RED = '#e63746'

/** An open Canvas with a Piece of two red beads at (5, 5) and (5, 6). */
function drawn(): Project {
  const framed = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })
  return paintAt(withFrame(framed, undefined, frameIdIn(framed)), [{ row: 5, column: 5 }, { row: 5, column: 6 }], RED)
}

/** The flow over the real Selection, Mirror and tools; `refuseFrame` stands for a Frame that can't be made. */
function setup({ touch = false, project = drawn(), refuseFrame = false } = {}) {
  const harness = editHarness(project)
  const { currentProject, edit, replaceProject } = harness
  const showToast = vi.fn()
  const mirror = useMirrorFlow({ currentProject, edit, replaceProject, showToast, messages: () => en, locale: () => 'en' })
  const gesture = useSelectionGesture(currentProject, edit, () => {}, () => mirror.setting.value)
  const palette = createPalette(defaultPaletteIds())
  const tools = useToolAndColor({ leaveSelectTool: gesture.leaveSelectTool, palette: () => palette, projectOpen: () => true })
  const spies = {
    showToast,
    dismissToast: vi.fn(),
    announce: vi.fn(),
    endColorPick: vi.fn(),
    undo: vi.fn(),
    rotateSelection: vi.fn(),
    openExport: vi.fn(),
    setFrame: vi.fn((frame: Rect) => {
      if (!refuseFrame) replaceProject(withFrame(currentProject()!, frame, FRAME_ID))
    }),
  }
  const flow = useSelectModesFlow({ currentProject, messages: () => en, touch: ref(touch), gesture, mirror, activeTool: tools.activeTool, selectTool: tools.onSelectTool, ...spies })
  const drag = (from: GridPosition, to: GridPosition) => {
    flow.beginPress(from.row, from.column)
    gesture.extendPress(to.row, to.column)
    flow.endPress()
  }
  const select = () => {
    flow.onSelectTool('select')
    drag({ row: 5, column: 5 }, { row: 5, column: 6 })
  }
  return { flow, harness, mirror, gesture, tools, tool: tools.activeTool, spies, drag, select }
}

const from = { row: 10, column: 10 }
const to = { row: 11, column: 13 }
const dragged = { row: 10, column: 10, rows: 2, columns: 4 }

describe('Mirror mode', () => {
  it.each<Tool>(['fill', 'piece', 'select'])('takes the next drag as the Mirror\'s Area, the Selection gone and %s back', (before) => {
    const { flow, mirror, gesture, tool, drag } = setup()
    flow.onSelectTool(before)
    flow.onMirrorTile()
    expect(tool.value).toBe('select')
    expect(mirror.marking.value).toBe(true)

    drag(from, to)
    expect(mirror.rect.value).toEqual(dragged)
    expect(gesture.selection.value).toBeUndefined()
    expect(mirror.marking.value).toBe(false)
    expect(tool.value).toBe(before)
  })

  it('stays on after a click, and after a drag out and back to its bead: an Area is two beads or more', () => {
    const { flow, mirror, gesture, drag } = setup()
    flow.onMirrorTile()
    drag(from, from)
    flow.beginPress(from.row, from.column)
    gesture.extendPress(to.row, to.column)
    gesture.extendPress(from.row, from.column)
    flow.endPress()
    expect(mirror.on.value).toBe(false)
    expect(gesture.selection.value).toBeUndefined()
    expect(mirror.marking.value).toBe(true)

    drag(from, { row: 10, column: 11 })
    expect(mirror.rect.value).toEqual({ ...from, rows: 1, columns: 2 })
  })

  it('puts the Selection and paste mode away, its drag leaving the copy to paste later', () => {
    const { flow, gesture, select, drag } = setup()
    select()
    flow.onMirrorTile()
    expect(gesture.selection.value).toBeUndefined()

    select()
    flow.onCopy()
    flow.onMirrorTile()
    expect(gesture.pasteProjectionActive.value).toBe(false)
    drag(from, to)
    expect(gesture.hasClipboard()).toBe(true)
  })

  it('ends for Paint on its tile and on Escape, which says whether it was on', () => {
    const { flow, mirror, tool } = setup()
    flow.onMirrorTile()
    flow.onMirrorTile()
    expect([mirror.marking.value, tool.value]).toEqual([false, 'paint'])

    expect(flow.leaveMirrorMode()).toBe(false)
    flow.onMirrorTile()
    expect(flow.leaveMirrorMode()).toBe(true)
    expect([mirror.marking.value, tool.value]).toEqual([false, 'paint'])
  })

  it('ends for another tool, a color picked into Paint too', async () => {
    const { flow, mirror, tools } = setup()
    flow.onMirrorTile()
    flow.onSelectTool('paint')
    expect(mirror.marking.value).toBe(false)
    await nextTick()

    flow.onMirrorTile()
    await nextTick()
    expect(mirror.marking.value).toBe(true)
    tools.onSelectColor('blue')
    await nextTick()
    expect(mirror.marking.value).toBe(false)
  })

  it('keeps the tool before it when a whole Frame becomes the Mirror while it is on', () => {
    const framed = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })
    const { flow, mirror, tool, drag } = setup({ project: framed })
    const frame = frameIdIn(framed)
    flow.onSelectTool('erase')
    flow.onMirrorTile()
    flow.onMirrorWholeFrame(frame)
    expect(mirror.onFrameOf(frame)).toBe(true)
    expect(mirror.marking.value).toBe(true)

    drag({ row: -20, column: 0 }, { row: -19, column: 3 })
    expect(tool.value).toBe('erase')

    flow.onMirrorWholeFrame(frame)
    expect(mirror.marking.value).toBe(true)
    flow.onMirrorWholeFrame(frame)
    expect(mirror.on.value).toBe(false)
  })

  it('stays off when the Selection bar makes the Selection the Area, the Selection gone', () => {
    const { flow, mirror, gesture, select } = setup()
    flow.onMirrorSelection()
    expect(mirror.on.value).toBe(false)
    select()
    flow.onMirrorSelection()
    expect(mirror.rect.value).toEqual({ row: 5, column: 5, rows: 1, columns: 2 })
    expect(gesture.selection.value).toBeUndefined()
    expect(mirror.marking.value).toBe(false)
  })
})

describe('Framing', () => {
  it('makes the next drag the Frame, its notice and the Selection gone, once', () => {
    const { flow, gesture, tool, spies, drag } = setup()
    flow.onSelectFrame()
    expect(tool.value).toBe('select')
    expect(spies.showToast).toHaveBeenLastCalledWith('select-frame', en.frame.selectFrameHint, 'info')

    drag(from, from)
    expect(spies.setFrame).not.toHaveBeenCalled()
    drag(from, to)
    expect(spies.setFrame).toHaveBeenCalledExactlyOnceWith(dragged)
    expect(gesture.selection.value).toBeUndefined()
    expect(spies.dismissToast).toHaveBeenCalledExactlyOnceWith('select-frame')
    expect(spies.openExport).not.toHaveBeenCalled()

    drag({ row: 20, column: 20 }, { row: 21, column: 21 })
    expect(spies.setFrame).toHaveBeenCalledTimes(1)
    expect(gesture.selection.value).toBeDefined()
  })

  it('waits for the drag\'s release', async () => {
    const { flow, gesture, spies } = setup()
    flow.onSelectFrame()
    flow.beginPress(from.row, from.column)
    gesture.extendPress(to.row, to.column)
    await nextTick()
    expect(spies.setFrame).not.toHaveBeenCalled()
  })

  it('frames the Piece the next tap selects at once', async () => {
    const { flow, gesture, tool, spies } = setup()
    flow.onSelectPieceFrame()
    expect(tool.value).toBe('piece')
    expect(spies.showToast).toHaveBeenLastCalledWith('select-frame', en.frame.selectPieceFrameHint, 'info')
    gesture.tapPiece(5, 5)
    await nextTick()
    expect(spies.setFrame).toHaveBeenCalledExactlyOnceWith({ row: 5, column: 5, rows: 1, columns: 2 })
    expect(gesture.selection.value).toBeUndefined()
  })

  it('opens Export again when it was armed there, but not when the Frame was refused', () => {
    const made = setup()
    made.flow.onSelectFrame('export')
    made.drag(from, to)
    expect(made.spies.openExport).toHaveBeenCalledOnce()

    const refused = setup({ refuseFrame: true })
    refused.flow.onSelectFrame('export')
    refused.drag(from, to)
    expect(refused.spies.setFrame).toHaveBeenCalledOnce()
    expect(refused.spies.openExport).not.toHaveBeenCalled()
  })

  it('opens Export again for a Piece framed from there', async () => {
    const { flow, gesture, spies } = setup()
    flow.onSelectPieceFrame('export')
    gesture.tapPiece(5, 5)
    await nextTick()
    expect(spies.openExport).toHaveBeenCalledOnce()
  })

  it.each(['frame', 'export'] as const)('started from %s in Paste mode ends it: the next drag makes the Frame and pastes nothing', (start) => {
    const { flow, harness, gesture, spies, select, drag } = setup()
    select()
    flow.onCopy()
    flow.onSelectFrame(start)
    expect(gesture.pasteProjectionActive.value).toBe(false)

    drag(from, to)
    expect(spies.setFrame).toHaveBeenCalledExactlyOnceWith(dragged)
    expect(beadColorAt(harness.project, from.row, from.column)).toBeNull()
    expect(spies.openExport).toHaveBeenCalledTimes(start === 'export' ? 1 : 0)
  })

  it.each<[string, (all: ReturnType<typeof setup>) => void]>([
    ['another tool', ({ flow }) => flow.onSelectTool('paint')],
    ['a color picked into Paint', ({ tools }) => tools.onSelectColor('blue')],
    ['Mirror mode', ({ flow }) => flow.onMirrorTile()],
    ['Copy, which starts Paste mode', ({ flow }) => flow.onCopy()],
    ['Cut, which does too', ({ flow }) => flow.onCut()],
    ['Paste mode on its tile', ({ flow, gesture }) => {
      gesture.copy()
      flow.onPasteMode()
    }],
    ['Escape', ({ flow }) => flow.backOutOfSelect()],
  ])('ends for %s, its notice gone and the next Selection a Selection', async (_name, end) => {
    const all = setup()
    all.select()
    all.flow.onSelectFrame()
    await nextTick()
    end(all)
    await nextTick()
    expect(all.spies.dismissToast).toHaveBeenCalledExactlyOnceWith('select-frame')
    all.select()
    expect(all.spies.setFrame).not.toHaveBeenCalled()
  })

  it('names no Escape key on touch, which has none', () => {
    const { flow, spies } = setup({ touch: true })
    flow.onSelectFrame()
    flow.onSelectPieceFrame()
    expect(spies.showToast.mock.calls.map(([, message]) => message)).toEqual([en.frame.selectFrameTouchHint, en.frame.selectPieceFrameTouchHint])
  })
})

describe('Escape under Select', () => {
  it('counts as used by framing with nothing selected, then has nothing to end', () => {
    const { flow } = setup()
    flow.onSelectFrame()
    expect(flow.backOutOfSelect()).toBe(true)
    expect(flow.backOutOfSelect()).toBe(false)
  })

  it('leaves paste mode, or drops the Selection', () => {
    const { flow, gesture, select } = setup()
    select()
    expect(flow.backOutOfSelect()).toBe(true)
    expect(gesture.selection.value).toBeUndefined()
    select()
    flow.onCopy()
    expect(flow.backOutOfSelect()).toBe(true)
    expect(gesture.pasteProjectionActive.value).toBe(false)
  })
})

describe('Paste mode', () => {
  function copied(touch = false) {
    const all = setup({ touch })
    all.select()
    all.flow.onCopy()
    return { ...all, pasting: all.gesture.pasteProjectionActive }
  }

  it.each(['onCopy', 'onCut'] as const)('is on under Select after %s from Piece, and nothing changes with no Selection', async (command) => {
    const { flow, gesture, tool } = setup()
    flow.onSelectTool('piece')
    flow[command]()
    expect(tool.value).toBe('piece')
    gesture.tapPiece(5, 5)
    flow[command]()
    expect(tool.value).toBe('select')
    expect(gesture.pasteProjectionActive.value).toBe(true)
  })

  it('is left on touch by a second tap on Select, which with a mouse keeps it', () => {
    const mouse = copied()
    mouse.flow.onSelectTool('select')
    expect(mouse.pasting.value).toBe(true)

    const touch = copied(true)
    touch.flow.onSelectTool('select')
    expect(touch.pasting.value).toBe(false)
  })

  it('stays on touch when Select is tapped from another tool', () => {
    const { flow, gesture, pasting } = copied(true)
    flow.onSelectTool('paint')
    gesture.armPaste()
    flow.onSelectTool('select')
    expect(pasting.value).toBe(true)
  })

  it('is left for another tool, Piece included', () => {
    const { flow, pasting } = copied()
    flow.onSelectTool('piece')
    expect(pasting.value).toBe(false)
  })

  it('is left on touch by Undo, which with a mouse keeps it', () => {
    const mouse = copied()
    mouse.flow.onUndo()
    expect(mouse.pasting.value).toBe(true)
    expect(mouse.spies.undo).toHaveBeenCalledOnce()

    const touch = copied(true)
    touch.flow.onUndo()
    expect(touch.pasting.value).toBe(false)
    expect(touch.spies.undo).toHaveBeenCalledOnce()
  })

  it('comes back on its tile and on Paste at the pointer, under Select and out of Mirror mode', () => {
    const { flow, harness, mirror, tool, pasting } = copied()
    flow.onMirrorTile()
    flow.onPasteMode()
    expect([pasting.value, mirror.marking.value, tool.value]).toEqual([true, false, 'select'])

    flow.onSelectTool('paint')
    flow.onMirrorTile()
    expect(flow.pasteAt({ row: 20, column: 20 })).toBe(true)
    expect([pasting.value, mirror.marking.value, tool.value]).toEqual([true, false, 'select'])
    expect(beadColorAt(harness.project, 20, 20)).toBe(RED)
  })

  it.each<[string, (flow: ReturnType<typeof setup>['flow']) => void]>([
    ['its tile', (flow) => flow.onPasteMode()],
    ['Paste at the pointer', (flow) => flow.pasteAt({ row: 20, column: 20 })],
  ])('makes Select the tool when %s is used under Paint', (_name, paste) => {
    const { flow, tool, pasting } = copied()
    flow.onSelectTool('paint')
    paste(flow)
    expect([pasting.value, tool.value]).toEqual([true, 'select'])
  })

  it('leaves the tool and Mirror mode alone with nothing to paste', () => {
    const { flow, mirror } = setup()
    flow.onMirrorTile()
    flow.onPasteMode()
    expect(flow.pasteAt({ row: 20, column: 20 })).toBe(false)
    expect(mirror.marking.value).toBe(true)
  })

  it('has Rotate turn the copy, said aloud, on touch in a toast; out of it Rotate is the Selection\'s', () => {
    const mouse = copied()
    mouse.flow.onRotate()
    mouse.flow.onTurnPaste()
    expect(mouse.spies.announce.mock.calls).toEqual([['Copy turned 90°.'], ['Copy turned 180°.']])
    expect(mouse.spies.rotateSelection).not.toHaveBeenCalled()

    const touch = copied(true)
    touch.flow.onRotate()
    expect(touch.spies.showToast).toHaveBeenCalledExactlyOnceWith('paste-turned', 'Copy turned 90°.', 'info')
    expect(touch.spies.announce).not.toHaveBeenCalled()

    const selected = setup()
    selected.select()
    selected.flow.onRotate()
    selected.flow.onTurnPaste()
    expect(selected.spies.rotateSelection).toHaveBeenCalledOnce()
    expect(selected.spies.announce).not.toHaveBeenCalled()
  })
})

describe('The tools', () => {
  it('end Pick color from canvas', () => {
    const { flow, spies } = setup()
    flow.onSelectTool('paint')
    expect(spies.endColorPick).toHaveBeenCalledOnce()
  })

  it('go to Select on Select all, but not with nothing to select', () => {
    const { flow, gesture, tool } = setup()
    flow.onSelectAll()
    expect(gesture.selection.value).toMatchObject({ top: 5, left: 5, rows: 1, columns: 2 })
    expect(tool.value).toBe('select')

    const project = drawn()
    const empty = setup({ project: paintAt(project, [{ row: 5, column: 5 }, { row: 5, column: 6 }], null) })
    empty.flow.onSelectAll()
    expect(empty.tool.value).toBe('paint')
  })

  it('make no Frame of a Selection that isn\'t there', () => {
    const { flow, spies } = setup()
    flow.onFrameFromSelection()
    expect(spies.setFrame).not.toHaveBeenCalled()
  })
})

describe('An area\'s handles, inside and move grip', () => {
  function withBoth() {
    const all = setup()
    all.mirror.makeFrom(dragged)
    return all
  }
  const move = (flow: ReturnType<typeof setup>['flow'], at: GridPosition, area?: 'mirror' | 'selection') => {
    flow.onSelectionPress({ kind: 'inside' }, at, area)
    flow.onSelectionDrag({ row: at.row + 1, column: at.column })
    flow.onSelectionRelease()
  }

  it('are the Mirror\'s in Mirror mode, or when its grip is held', () => {
    const { flow, mirror, gesture, select } = withBoth()
    flow.onMirrorTile()
    move(flow, from)
    expect(mirror.rect.value).toEqual({ ...dragged, row: 11 })
    expect(mirror.holding()).toBe(false)

    select()
    move(flow, from, 'mirror')
    expect(mirror.rect.value).toEqual({ ...dragged, row: 12 })
    expect(gesture.selection.value).toMatchObject({ top: 5, left: 5 })
  })

  it('are the Selection\'s while there is one, and nobody\'s with neither', () => {
    const { flow, mirror, gesture, select } = withBoth()
    move(flow, from)
    expect(mirror.rect.value).toEqual(dragged)
    select()
    move(flow, { row: 5, column: 5 })
    expect(gesture.selection.value).toMatchObject({ top: 6, left: 5 })
    expect(mirror.rect.value).toEqual(dragged)
  })

  it('do the tool\'s own tap when a press never moves: Select drops the Selection, Piece selects the Piece, a grip nothing', () => {
    const { flow, gesture, select } = setup()
    const tap = (area?: 'selection') => {
      flow.onSelectionPress({ kind: 'inside' }, { row: 5, column: 5 }, area)
      flow.onSelectionRelease()
    }
    select()
    tap('selection')
    expect(gesture.selection.value).toBeDefined()
    tap()
    expect(gesture.selection.value).toBeUndefined()

    select()
    flow.onSelectTool('piece')
    tap()
    expect(gesture.selection.value?.cells).toBeDefined()
  })

  it('move by an arrow on a grip, which the page doesn\'t scroll for; another key is left alone', () => {
    const { flow, mirror, gesture, select } = withBoth()
    select()
    const press = (key: string, area: 'mirror' | 'selection') => {
      const preventDefault = vi.fn()
      flow.onAreaKey({ key, preventDefault } as unknown as KeyboardEvent, area)
      return preventDefault.mock.calls.length > 0
    }
    expect(press('ArrowDown', 'mirror')).toBe(true)
    expect(press('ArrowRight', 'mirror')).toBe(true)
    expect(mirror.rect.value).toEqual({ ...dragged, row: 11, column: 11 })
    expect(press('ArrowUp', 'selection')).toBe(true)
    expect(press('ArrowLeft', 'selection')).toBe(true)
    expect(gesture.selection.value).toMatchObject({ top: 4, left: 4 })
    expect(press('Enter', 'mirror')).toBe(false)
  })
})
