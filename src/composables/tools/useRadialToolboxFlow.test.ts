import { FRAME_ID } from '../../testUtils/frameId'
import { describe, expect, it, vi } from 'vitest'
import { nextTick, ref, shallowRef } from 'vue'
import { withColors } from '../../domain/canvas'
import { createProject } from '../../domain/createProject'
import type { Project } from '../../domain/project'
import { withLayers } from '../../testUtils/layerFields'
import { useRadialToolboxFlow } from './useRadialToolboxFlow'

const GREEN = '#00aa00'
const RED = '#e63746'
const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 2, unit: 'beads' } })
/** A 4 x 6 Frame at (20, 20) with a red bead at its first position, over a Canvas holding a green bead at (2, 2) and
 * another in the Frame's margin, at (18, 18). */
const framed: Project = withLayers(base, {
  frame: { technique: 'loom' as const, row: 20, column: 20, rows: 4, columns: 6, beads: withColors({}, [{ row: 0, column: 0, color: RED }]) },
  beads: withColors({}, [{ row: 2, column: 2, color: GREEN }, { row: 18, column: 18, color: '#0000ff' }]),
})

const AT = { x: 300, y: 200 }

/** The flow over one Project, with spies for the controls' handlers. */
function setup() {
  const project = shallowRef<Project | undefined>(framed)
  const readOnly = ref(false)
  const can = { undo: ref(true), redo: ref(true) }
  const recents = ref(['#111111', '#222222'])
  const deps = {
    currentProject: () => project.value,
    readOnly: () => readOnly.value,
    canUndo: () => can.undo.value,
    canRedo: () => can.redo.value,
    recents: () => recents.value,
    onSelectTool: vi.fn(),
    pickRecent: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    toggleColorPick: vi.fn(),
    takeColorAt: vi.fn(),
    replaceColor: vi.fn(),
    onOpenShelf: vi.fn(),
  }
  return { project, readOnly, can, deps, ring: useRadialToolboxFlow(deps) }
}

describe('useRadialToolboxFlow (ticket 1064)', () => {
  it('opens centred on the pressed point, on the pressed bead, and closes', () => {
    const { ring } = setup()
    expect(ring.open.value).toBe(false)

    ring.openAt(AT, { row: 2, column: 2 })
    expect(ring.open.value).toBe(true)
    expect(ring.center.value).toEqual(AT)
    expect(ring.pressed.value).toEqual({ row: 2, column: 2 })

    ring.close()
    expect(ring.open.value).toBe(false)
    // It leaves where it stood.
    expect(ring.center.value).toEqual(AT)
  })

  it('does not open on a read-only Canvas or with no Project open', () => {
    const readOnly = setup()
    readOnly.readOnly.value = true
    readOnly.ring.openAt(AT, { row: 2, column: 2 })
    expect(readOnly.ring.open.value).toBe(false)

    const empty = setup()
    empty.project.value = undefined
    empty.ring.openAt(AT)
    expect(empty.ring.open.value).toBe(false)
  })

  it('closes when the Canvas turns read-only or the Project closes under it', async () => {
    const turned = setup()
    turned.ring.openAt(AT)
    turned.readOnly.value = true
    await nextTick()
    expect(turned.ring.open.value).toBe(false)

    const closed = setup()
    closed.ring.openAt(AT)
    closed.project.value = undefined
    await nextTick()
    expect(closed.ring.open.value).toBe(false)
  })

  it('a tool goes to the Tool pill\'s handler and closes the ring', () => {
    const { ring, deps } = setup()
    ring.openAt(AT)
    ring.selectTool('erase')
    expect(deps.onSelectTool).toHaveBeenCalledExactlyOnceWith('erase')
    expect(ring.open.value).toBe(false)
  })

  it('a recent colour goes to the Tool pill\'s handler and closes the ring', () => {
    const { ring, deps } = setup()
    ring.openAt(AT)
    ring.pickRecent('#123456')
    expect(deps.pickRecent).toHaveBeenCalledExactlyOnceWith('#123456')
    expect(ring.open.value).toBe(false)
  })

  it('Undo and Redo go to the Canvas strip\'s handlers and keep the ring open; with nothing to undo or redo they do nothing', () => {
    const { ring, deps, can } = setup()
    ring.openAt(AT)
    ring.undo()
    ring.undo()
    ring.redo()
    expect(deps.onUndo).toHaveBeenCalledTimes(2)
    expect(deps.onRedo).toHaveBeenCalledTimes(1)
    expect(ring.open.value).toBe(true)

    can.undo.value = false
    can.redo.value = false
    ring.undo()
    ring.redo()
    expect(deps.onUndo).toHaveBeenCalledTimes(2)
    expect(deps.onRedo).toHaveBeenCalledTimes(1)
    expect(ring.open.value).toBe(true)
  })

  it('opened on a bead, on the Canvas or in the Frame, Pick color takes its colour at once and closes the ring, arming nothing (ticket 1468)', () => {
    const { ring, deps } = setup()
    const inFrame = { row: 0, column: 0, layer: FRAME_ID }
    for (const [position, color] of [[{ row: 2, column: 2 }, GREEN], [inFrame, RED]] as const) {
      ring.openAt(AT, position)
      expect(ring.pressedColor.value).toBe(color)
      ring.pickColor()
      expect(deps.takeColorAt).toHaveBeenLastCalledWith(position.row, position.column, 'layer' in position ? position.layer : undefined)
      expect(ring.open.value).toBe(false)
    }
    expect(deps.toggleColorPick).not.toHaveBeenCalled()
  })

  it('opened on an empty position or off the beads, Pick color does what its button in the Palette does and closes the ring (tickets 1089, 1468)', () => {
    const { ring, deps } = setup()
    const places = [{ row: 0, column: 0 }, { row: 1, column: 1, layer: FRAME_ID }, undefined]
    for (const position of places) {
      ring.openAt(AT, position)
      expect(ring.pressedColor.value).toBeUndefined()
      ring.pickColor()
      expect(ring.open.value).toBe(false)
    }
    expect(deps.toggleColorPick).toHaveBeenCalledTimes(places.length)
    expect(deps.takeColorAt).not.toHaveBeenCalled()
  })

  it('follows the pressed bead while the ring is open: an Undo that takes the bead away leaves Pick color arming the pick (ticket 1468)', () => {
    const { ring, deps, project } = setup()
    ring.openAt(AT, { row: 2, column: 2 })
    project.value = base
    expect(ring.pressedColor.value).toBeUndefined()
    ring.pickColor()
    expect(deps.toggleColorPick).toHaveBeenCalledOnce()
  })

  it("opened on a bead, on the Canvas or in the Frame, Replace color asks for that bead's color and closes the ring; elsewhere it does nothing (ticket 1472)", () => {
    const { ring, deps } = setup()
    for (const [position, color] of [[{ row: 2, column: 2 }, GREEN], [{ row: 0, column: 0, layer: FRAME_ID }, RED]] as const) {
      ring.openAt(AT, position)
      ring.replaceColor()
      expect(deps.replaceColor).toHaveBeenLastCalledWith(color)
      expect(ring.open.value).toBe(false)
    }

    for (const position of [{ row: 0, column: 0 }, undefined]) {
      ring.openAt(AT, position)
      ring.replaceColor()
      expect(ring.open.value).toBe(true)
    }
    expect(deps.replaceColor).toHaveBeenCalledTimes(2)
  })

  describe('the hold (ticket 1065)', () => {
    it('shows the hairline where a hold is timed, and none once it stopped', () => {
      const { ring } = setup()
      expect(ring.canOpen.value).toBe(true)

      ring.hold(AT)
      expect(ring.holdAt.value).toEqual(AT)

      ring.hold()
      expect(ring.holdAt.value).toBeUndefined()
    })

    it('a pinch ends the hold: the hairline goes and the surface is told', () => {
      const { ring } = setup()
      ring.hold(AT)

      ring.endHold()

      expect(ring.holdAt.value).toBeUndefined()
      expect(ring.holdEnds.value).toBe(1)
    })

    it('times no hold where the ring would not open: a read-only Canvas, no Project', () => {
      const readOnly = setup()
      readOnly.readOnly.value = true
      const empty = setup()
      empty.project.value = undefined
      for (const { ring } of [readOnly, empty]) {
        expect(ring.canOpen.value).toBe(false)
        ring.hold(AT)
        expect(ring.holdAt.value).toBeUndefined()
      }
    })
  })
})

describe('useRadialToolboxFlow near a screen edge (ticket 1076)', () => {
  /** A ring on a 1000 x 800 screen, at the given text size. */
  const on = (scale = 1) => useRadialToolboxFlow({ ...setup().deps, screen: () => ({ width: 1000, height: 800, scale }) })

  it('a press with room on every side opens the ring centred on it', () => {
    const ring = on()
    ring.openAt(AT)
    expect(ring.center.value).toEqual(AT)
  })

  it('a press in a corner opens the ring as near it as keeps the whole ring and its name on the screen', () => {
    const ring = on()
    ring.openAt({ x: 5, y: 5 })
    expect(ring.center.value).toEqual({ x: 120, y: 158 })
    ring.openAt({ x: 995, y: 795 })
    expect(ring.center.value).toEqual({ x: 880, y: 680 })
  })

  it('keeps its room in the screen px of a larger text size, where the ring is drawn larger', () => {
    const ring = on(1.5)
    ring.openAt({ x: 0, y: 400 })
    expect(ring.center.value).toEqual({ x: 180, y: 400 })
  })

  it("in a shell that lives in a box, the Homepage demo's, it stays inside the box (ticket 1114)", () => {
    const ring = useRadialToolboxFlow({ ...setup().deps, screen: () => ({ left: 300, top: 200, width: 800, height: 500, scale: 1 }) })
    ring.openAt({ x: 310, y: 210 })
    expect(ring.center.value).toEqual({ x: 420, y: 358 })
  })

  it('with no screen given it opens on the pressed point', () => {
    const { ring } = setup()
    ring.openAt({ x: 5, y: 5 })
    expect(ring.center.value).toEqual({ x: 5, y: 5 })
  })

  it('names the pressed position while the ring is open, moved or not, and none once it closes', () => {
    const ring = on()
    expect(ring.pressed.value).toBeUndefined()
    ring.openAt({ x: 5, y: 5 }, { row: 2, column: 2 })
    expect(ring.pressed.value).toEqual({ row: 2, column: 2 })
    ring.close()
    expect(ring.pressed.value).toBeUndefined()

    // Between positions there is none to outline.
    ring.openAt(AT)
    expect(ring.pressed.value).toBeUndefined()
  })
})
