import { frameIdIn } from '../../testUtils/frameId'
import { describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { createProject } from '../../domain/createProject'
import { turnCanvasTo } from '../../domain/rotate'
import { moveToRow } from '../../domain/rowProgress'
import { MAX_ZOOM } from '../../domain/grid'
import { MARGIN_PX } from '../../rendering/marginSizes'
import { coversOf } from '../../domain/sheets'
import type { FrameRef } from '../../domain/grid'
import { withFrameCentre } from '../../domain/framePlacement'
import { canvasOf, frameById } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { NO_INSETS } from '../../domain/toolPill'
import { frameCentreIn } from '../../rendering/framePin'
import { OPEN_SPACE } from '../../rendering/space'
import { surfaceView } from '../../rendering/surfaceView'
import { withLayers } from '../../testUtils/layerFields'
import { firstOf, SECOND, twoFrames } from '../../testUtils/twoFrames'
import { fakeTimers } from '../../testUtils/fakeClock'
import { LARGEST_FIT_BEAD_PX, useCanvasView, type CanvasViewOptions } from './useCanvasView'
import { useFrameExpand } from './useFrameExpand'

const framed = (columns: number, rows: number): Project =>
  createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: columns, height: rows, unit: 'beads' } })

/** The view and Expand the Frame made together, as `useCanvasFraming` makes them, in a 1000 × 600 drawing area with a
 * Tool pill along its left. */
function setup(project: Project, touch = false, phone = false) {
  const current = ref<Project | undefined>(project)
  const viewport = ref({ width: 1000, height: 600 })
  const compact = ref(false)
  let room: CanvasViewOptions['expanded'] = () => undefined
  let fitted = (_pitch: number, _zoom: number) => {}
  let made: ReturnType<typeof useFrameExpand> | undefined
  const covered = () => ({ top: 0, right: 0, bottom: 0, left: 120 })
  const scope = effectScope()
  const { view, expand } = scope.run(() => {
    const view = useCanvasView(() => current.value, viewport, { covered, expanded: () => room?.(), expandedFrame: () => made?.expandedFrame.value, expandedFitPitches: () => made!.fitPitches(), expandedMostPitch: () => (made?.phone.value ? MARGIN_PX.expanded.phone.mostPitch : undefined), expandedMiddle: () => made?.middle.value, fitted: (pitch, at) => fitted(pitch, at) })
    const expand = useFrameExpand({ currentProject: () => current.value, viewport, zoom: view.zoom, scroll: view.scroll, isAtFit: view.isAtFit, orientation: view.orientation, compact, touch: ref(touch), phone: ref(phone), fit: view.fit, showView: view.showView, followPass: view.followPass })
    made = expand
    room = () => (expand.expanded.value ? expand.room : undefined)
    fitted = expand.fitted
    return { view, expand }
  })!
  view.fit()
  return { current, viewport, compact, view, expand, stop: () => scope.stop() }
}

/** The Canvas positions a Frame's beads lie over (spec 1234). */
const footprintOf = (project: Project, ref: FrameRef) => coversOf(project).find((cover) => cover.ref === ref)?.frame

/** The Frame's beads on screen, in the view as it stands. */
function beadsOnScreen(project: Project, zoom: number, scroll: { x: number; y: number }) {
  const { technique, cell } = canvasOf(project)
  const surface = surfaceView({ space: OPEN_SPACE, technique, cell, rotation: 0, zoom, scroll, viewport: { width: 1000, height: 600 } })
  return surface.beadBox(footprintOf(project, frameIdIn(project))!, 'canvas')
}

/** The loom bead's longer step on screen at a zoom, the pitch the numbers follow. */
const pitchOf = (zoom: number) => beadsOnScreen(framed(1, 1), zoom, { x: 0, y: 0 }).height

describe('useFrameExpand (ticket 1169)', () => {
  it('fits the Frame into the room the sheet leaves, the Tool pill\'s place counted there and not what it covers on the Canvas (tickets 1176, 1259)', async () => {
    const project = framed(20, 12)
    const { view, expand, stop } = setup(project)
    const before = view.zoom.value
    expect(expand.toggle()).toBe(true)
    expand.measured({ ...NO_INSETS, left: 60 }, NO_INSETS)
    await nextTick()
    expect(expand.expanded.value).toBe(true)
    expect(view.zoom.value).toBeGreaterThan(before)
    const room = expand.room(view.zoom.value, pitchOf(view.zoom.value))
    const beads = beadsOnScreen(project, view.zoom.value, view.scroll.value)
    // Across, the width is what binds: the beads end where the pill's place and the sheet's sides leave off, to a
    // rounding. The 120px the pill covers on the Canvas is not counted a second time.
    expect(beads.x).toBeGreaterThanOrEqual(room.left - 1)
    expect(beads.x).toBeLessThan(room.left + 10)
    expect(beads.x + beads.width).toBeLessThanOrEqual(1000 - room.right + 1)
    expect(beads.y).toBeGreaterThanOrEqual(room.top - 1)
    expect(beads.y + beads.height).toBeLessThanOrEqual(600 - room.bottom + 1)
    expect(Math.min(beads.x - room.left, 1000 - room.right - beads.x - beads.width)).toBeLessThan(10)
    stop()
  })

  it('shows a long Frame whole from 12px a bead on touch and 26px with a mouse, else at the reading size', () => {
    for (const [rows, touch, pitch] of [[30, true, 0], [200, true, 26], [30, false, 28], [15, false, 0]] as const) {
      const { view, expand, stop } = setup(framed(12, rows), touch)
      expand.toggle()
      const beads = beadsOnScreen(framed(12, rows), view.zoom.value, view.scroll.value)
      if (pitch) expect(pitchOf(view.zoom.value), `${rows} ${touch}`).toBeCloseTo(pitch, 0)
      else expect(beads.height, `${rows} ${touch}`).toBeLessThanOrEqual(600)
      stop()
    }
  })

  it('gives a wide Frame all the height between the top line and Beads needed, standing in its middle; a long one stands in the sheet\'s middle', () => {
    const parts = { top: 50, bottom: 60, column: 272, heading: 40, legend: 100, pill: 50 }
    for (const [columns, rows, position] of [[12, 60, 'left'], [60, 3, 'bottom']] as const) {
      const { view, expand, stop } = setup(framed(columns, rows))
      expand.toggle()
      expand.measuredParts({ ...parts, position })
      view.fit()
      const beads = beadsOnScreen(framed(columns, rows), view.zoom.value, view.scroll.value)
      const room = expand.room(view.zoom.value, pitchOf(view.zoom.value))
      if (rows > columns) expect(beads.x + beads.width / 2).toBeCloseTo(500, 0)
      else {
        // 8, the legend's 100 and the pill's 62 over Row progress; the numbers' room alone under the top line.
        expect(room.bottom - room.top).toBeGreaterThan(160)
        expect(beads.y + beads.height / 2).toBeCloseTo((room.top + 600 - room.bottom) / 2, 0)
      }
      stop()
    }
  })

  it('on a tablet takes nothing over a long Frame for the controls beside it, and their row over a wide one (ticket 1562)', () => {
    const parts = { top: 48, bottom: 60, column: 252, heading: 40, legend: 100, pill: 50, corner: { width: 48, height: 136 }, position: 'left' } as const
    for (const [columns, rows, top] of [[12, 60, 0], [60, 12, 48]] as const) {
      const { expand, stop } = setup(framed(columns, rows), true)
      expand.toggle()
      expand.measuredParts(parts)
      expect(expand.content.value?.chrome.top, `${columns} x ${rows}`).toBe(top || MARGIN_PX.expanded.edge)
      expect(expand.content.value?.round?.top, `${columns} x ${rows}`).toBe(top)
      stop()
    }
  })

  describe('a Frame that does not fit in the middle of the sheet (ticket 1559)', () => {
    /** As wide as the room the pill and Beads needed beside it leave. */
    const squarish = () => framed(26, 20)
    const parts = { top: 50, bottom: 60, column: 272, heading: 40, legend: 40, pill: 50, position: 'left' } as const

    it('touches the edge of its free room, and rests there again after a pan, and a zoom in and back out', () => {
      fakeTimers()
      const { view, expand, stop } = setup(squarish(), true)
      expand.toggle()
      expand.measuredParts(parts)
      view.fit()
      expect(expand.form.value).toBe('long')
      const room = expand.room(view.zoom.value, pitchOf(view.zoom.value))
      const beads = beadsOnScreen(squarish(), view.zoom.value, view.scroll.value)
      expect(beads.x + beads.width).toBeCloseTo(1000 - room.right, 0)
      expect(beads.x + beads.width / 2).toBeLessThan(490)
      const fitted = { zoom: view.zoom.value, x: view.scroll.value.x, y: view.scroll.value.y }
      view.panBy(-80, 40)
      view.setZoom(fitted.zoom * 1.6, { x: 200, y: 200 })
      vi.advanceTimersByTime(2000)
      view.setZoom(fitted.zoom, { x: 700, y: 400 })
      vi.advanceTimersByTime(2000)
      expect(view.scroll.value.x).toBeCloseTo(fitted.x, 0)
      expect(view.scroll.value.y).toBeCloseTo(fitted.y, 0)
      stop()
    })

    it('keeps Beads needed in its place as it opens and folds, the Frame fitted again', async () => {
      fakeTimers()
      const measure = async (legend: number) => {
        expand.measuredParts({ ...parts, legend })
        await nextTick()
        vi.advanceTimersByTime(1000)
      }
      const { view, viewport, expand, stop } = setup(framed(26, 40), true)
      viewport.value = { width: 1000, height: 1300 }
      expand.toggle()
      await measure(40)
      expect(expand.form.value).toBe('stacked')
      const folded = view.zoom.value
      await measure(250)
      expect(expand.form.value).toBe('stacked')
      expect(view.zoom.value).toBeLessThan(folded)
      await measure(40)
      expect(view.zoom.value).toBe(folded)
      stop()
    })

    it('goes by where the Frame lies, between the Canvas’s beads too', () => {
      const even = framed(12, 20)
      const { x, y } = frameById(even, frameIdIn(even))!.centre
      const project = withFrameCentre(even, { x: x + 0.6, y: y + 0.6 }, frameIdIn(even))
      const { view, expand, stop } = setup(project, true)
      expand.toggle()
      expand.measuredParts({ ...parts, column: 100 })
      view.fit()
      const { technique, cell } = canvasOf(project)
      const surface = surfaceView({ space: OPEN_SPACE, technique, cell, rotation: 0, zoom: view.zoom.value, scroll: view.scroll.value, viewport: { width: 1000, height: 600 } })
      const room = expand.room(view.zoom.value, pitchOf(view.zoom.value))
      const centre = frameCentreIn(project, surface, frameIdIn(project))
      expect(centre.x).toBeCloseTo(500, 0)
      expect(centre.y).toBeCloseTo((room.top + 600 - room.bottom) / 2, 0)
      stop()
    })
  })

  it('opens a Frame whose rows run past its room at their start, not their middle', () => {
    const project = framed(200, 12)
    const { view, expand, stop } = setup(project)
    expand.toggle()
    const room = expand.room(view.zoom.value, pitchOf(view.zoom.value))
    expect(beadsOnScreen(project, view.zoom.value, view.scroll.value).x).toBeCloseTo(room.left, 0)
    stop()
  })

  it('stops a zoom out at the whole Frame', () => {
    const { view, expand, stop } = setup(framed(12, 200))
    expand.toggle()
    view.setZoom(0.001)
    const beads = beadsOnScreen(framed(12, 200), view.zoom.value, view.scroll.value)
    const room = expand.room(view.zoom.value, pitchOf(view.zoom.value))
    expect(beads.height).toBeLessThanOrEqual(600 - room.top - room.bottom + 1)
    expect(beads.height).toBeGreaterThan((600 - room.top - room.bottom) * 0.9)
    stop()
  })

  it('brings the current pass to the middle once Row done carries it out of the room', async () => {
    fakeTimers()
    const project = framed(20, 120)
    const { current, view, expand, stop } = setup(project)
    expand.toggle()
    await nextTick()
    current.value = moveToRow(project, 60, frameIdIn(project))
    await nextTick()
    vi.advanceTimersByTime(1000)
    const beads = beadsOnScreen(project, view.zoom.value, view.scroll.value)
    const row = beads.y + (60.5 / 120) * beads.height
    expect(row).toBeGreaterThan(200)
    expect(row).toBeLessThan(400)
    stop()
  })

  it('grows a small Frame past Fit\'s 48px bead and the 400% zoom, to the room\'s edge (tickets 1176, 1194)', () => {
    const { view, expand, stop } = setup(framed(3, 3))
    view.fit()
    const fitted = view.zoom.value
    expand.toggle()
    const beads = beadsOnScreen(framed(3, 3), view.zoom.value, view.scroll.value)
    const room = expand.room(view.zoom.value, pitchOf(view.zoom.value))
    expect(beads.width / 3).toBeGreaterThan(LARGEST_FIT_BEAD_PX)
    expect(view.zoom.value).toBeGreaterThan(Math.max(fitted, MAX_ZOOM))
    // The height binds: the beads meet what the sheet needs above and below.
    expect(600 - room.top - room.bottom - beads.height).toBeLessThan(10)
    stop()
  })

  it('gives a wide Frame on a tablet the room its smaller needle frees, and a needle whole again zoomed in its own (ticket 1563)', () => {
    const sides = ({ expand }: ReturnType<typeof setup>) => expand.content.value!.numbers
    const [mouse, tablet, phone] = [setup(framed(60, 12)), setup(framed(60, 12), true), setup(framed(60, 12), true, true)]
    for (const { expand } of [mouse, tablet, phone]) expand.toggle()

    const at = tablet.view.zoom.value
    const room = tablet.expand.room(at, pitchOf(at))
    const spare = 1000 - room.left - room.right - beadsOnScreen(framed(60, 12), at, { x: 0, y: 0 }).width
    // Under a percent of zoom, 12px of its 60 beads.
    expect(spare >= 0 && spare < 12.1, `${spare}px`).toBe(true)
    expect(sides(tablet).right).toBeLessThan(sides(mouse).right!)
    expect(sides(tablet).left).toBeLessThan(sides(mouse).left)
    expect(sides(phone).right).toBe(sides(mouse).right)

    tablet.view.setZoom(2)
    expect(sides(tablet).left).toBe(sides(mouse).left)
    for (const { stop } of [mouse, tablet, phone]) stop()
  })

  it('makes the numbers about 40% of the bead pitch, 12px to 28px, held while zooming (ticket 1194)', () => {
    const { view, expand, stop } = setup(framed(5, 5))
    expand.toggle()
    const font = expand.content.value!.fontPx
    expect(font).toBe(28)
    view.setZoom(view.zoom.value * 1.2)
    expect(expand.content.value!.fontPx).toBe(font)
    const wide = setup(framed(200, 60))
    wide.expand.toggle()
    expect(wide.expand.content.value!.fontPx).toBe(12)
    wide.stop()
    stop()
  })

  it('goes back to the view as it was, the second press or Escape', () => {
    const { view, expand, stop } = setup(framed(60, 20))
    view.setZoom(0.7)
    const was = { zoom: view.zoom.value, scroll: { ...view.scroll.value } }
    expand.toggle()
    expect(expand.toggle()).toBe(false)
    expect({ zoom: view.zoom.value, scroll: view.scroll.value }).toEqual(was)
    expect(view.isAtFit.value).toBe(false)
    expand.toggle()
    expect(expand.collapse()).toBe(true)
    expect(view.zoom.value).toBe(was.zoom)
    expect(expand.collapse()).toBe(false)
    stop()
  })

  it('fits again when the window is resized, moved by hand or not', async () => {
    const { view, expand, viewport, stop } = setup(framed(20, 12))
    expand.toggle()
    view.carryBy(40, 0)
    viewport.value = { width: 1400, height: 600 }
    await nextTick()
    expect(view.isAtFit.value).toBe(true)
    const beads = beadsOnScreen(framed(20, 12), view.zoom.value, view.scroll.value)
    expect(beads.x + beads.width / 2).toBeCloseTo(700, 0)
    stop()
  })

  it('fits the room anew as the rails measure themselves, while the view follows the fit', async () => {
    const { view, expand, stop } = setup(framed(20, 12))
    expand.toggle()
    await nextTick()
    const wide = view.zoom.value
    expand.measuredParts({ top: 40, bottom: 40, column: 300, heading: 40, legend: 300, pill: 50 })
    await nextTick()
    expect(view.zoom.value).toBeLessThan(wide)
    stop()
  })

  it('is left by another Project, and by Remove Frame, which puts the view back', async () => {
    const { current, view, expand, stop } = setup(framed(60, 20))
    const was = view.zoom.value
    expand.toggle()
    current.value = withLayers(current.value!, { frame: undefined })
    await nextTick()
    expect(expand.expanded.value).toBe(false)
    expect(view.zoom.value).toBe(was)
    current.value = framed(60, 20)
    await nextTick()
    expect(expand.expanded.value).toBe(false)
    stop()
  })

  it('takes the smaller inset under bp-tablet', () => {
    const { compact, expand, stop } = setup(framed(60, 20))
    expand.toggle()
    const wide = expand.room(1, 30)
    compact.value = true
    const narrow = expand.room(1, 30)
    // And the needle's 26.1px past a row's far end, which only the wider screen keeps (ticket 1512).
    expect(wide.right - narrow.right).toBeCloseTo(6 - 4 + 26.1)
    stop()
  })

  describe('rows that run on (ticket 1260)', () => {
    /** A 20 × 120 loom Frame: too long for the room at the pitch it is woven by. */
    const tall = () => framed(20, 120)

    it('is fitted at 28px a bead with a mouse from its first row, its rows running on below the room', () => {
      const { view, expand, stop } = setup(tall())
      expand.toggle()
      expect(pitchOf(view.zoom.value)).toBeCloseTo(28, 0)
      const room = expand.room(view.zoom.value, pitchOf(view.zoom.value))
      const beads = beadsOnScreen(tall(), view.zoom.value, view.scroll.value)
      expect(beads.y).toBeCloseTo(room.top, 0)
      expect(beads.y + beads.height).toBeGreaterThan(600)
      stop()
    })

    it('opens on the current row once rows are done', () => {
      const project = moveToRow(tall(), 60, frameIdIn(tall()))
      const { view, expand, stop } = setup(project)
      expand.toggle()
      const beads = beadsOnScreen(project, view.zoom.value, view.scroll.value)
      const row = beads.y + (60.5 / 120) * beads.height
      expect(row).toBeGreaterThan(200)
      expect(row).toBeLessThan(400)
      stop()
    })

    // A drag moves the content with the pointer, a scroll the other way.
    it.each([
      { move: 'panBy', down: -100 },
      { move: 'scrollBy', down: 100 },
    ] as const)('stays expanded on $move along them, no further than the first and last row', ({ move, down }) => {
      const { view, expand, stop } = setup(tall())
      expand.toggle()
      const start = view.scroll.value.y
      view[move](0, down)
      expect(expand.expanded.value).toBe(true)
      expect(view.scroll.value.y).toBeCloseTo(start + 100, 5)
      view[move](0, down * 100)
      const room = expand.room(view.zoom.value, pitchOf(view.zoom.value))
      const end = beadsOnScreen(tall(), view.zoom.value, view.scroll.value)
      expect(end.y + end.height).toBeCloseTo(600 - room.bottom, 0)
      view[move](0, -down * 200)
      expect(view.scroll.value.y).toBeCloseTo(start, 5)
      stop()
    })

    it('looks at the same rows when it is fitted again', () => {
      const { view, expand, viewport, stop } = setup(tall())
      expand.toggle()
      view.scrollBy(0, 1000)
      const middle = () => {
        const beads = beadsOnScreen(tall(), view.zoom.value, view.scroll.value)
        return (viewport.value.height / 2 - beads.y) / beads.height
      }
      const looked = middle()
      view.fit()
      expect(middle()).toBeCloseTo(looked, 2)
      stop()
    })

    it('scrolls them with two fingers, no further than their ends', () => {
      const { view, expand, stop } = setup(tall())
      expand.toggle()
      const { x, y } = view.scroll.value
      view.pinchStep({ zoom: view.zoom.value, pan: { x: 80, y: -80 }, anchor: { x: 500, y: 300 } })
      expect(view.scroll.value).toEqual({ x, y: y + 80 })
      view.pinchStep({ zoom: view.zoom.value, pan: { x: 0, y: 400 }, anchor: { x: 500, y: 700 } })
      view.endTwist({ x: 500, y: 700 })
      expect(view.scroll.value.y).toBeCloseTo(y, 5)
      expect(view.isAtFit.value).toBe(true)
      stop()
    })
  })

  describe('only Back to the Canvas and Escape leave it', () => {
    /** The expanded Frame's beads, and the room they are seen in, as the view stands. */
    function seen({ view, expand }: ReturnType<typeof setup>, project: Project) {
      const room = expand.room(view.zoom.value, pitchOf(view.zoom.value))
      const beads = beadsOnScreen(project, view.zoom.value, view.scroll.value)
      return { room, beads }
    }

    it('scrolls a zoomed-in Frame both ways, no further than its ends', () => {
      const project = framed(20, 12)
      const made = setup(project)
      const { view, expand, stop } = made
      expand.toggle()
      view.setZoom(view.zoom.value * 2)
      view.panBy(10000, 10000)
      let { room, beads } = seen(made, project)
      expect(beads.x).toBeCloseTo(room.left, 0)
      expect(beads.y).toBeCloseTo(room.top, 0)
      view.scrollBy(10000, 10000)
      ;({ room, beads } = seen(made, project))
      expect(beads.x + beads.width).toBeCloseTo(1000 - room.right, 0)
      expect(beads.y + beads.height).toBeCloseTo(600 - room.bottom, 0)
      expect(expand.expanded.value).toBe(true)
      stop()
    })

    it('does not move a Frame that is whole in its room', () => {
      const { view, expand, stop } = setup(framed(20, 12))
      expand.toggle()
      const was = { ...view.scroll.value }
      view.panBy(60, 40)
      expect(view.scroll.value).toEqual(was)
      expect(expand.expanded.value).toBe(true)
      stop()
    })

    it('stays at any zoom out, a button or wheel one coming to rest centred', () => {
      fakeTimers()
      const project = framed(60, 20)
      const made = setup(project)
      const { view, expand, stop } = made
      expand.toggle()
      const fit = view.zoom.value
      view.setZoom(fit * 0.2, { x: 100, y: 100 })
      vi.advanceTimersByTime(2000)
      expect(expand.expanded.value).toBe(true)
      expect(view.zoom.value).toBeLessThan(fit)
      const { room, beads } = seen(made, project)
      // In the sheet's middle, or as near it as the numbers on its left let it.
      expect(beads.x).toBeCloseTo(Math.max(room.left, 500 - beads.width / 2), 0)
      expect(beads.y + beads.height / 2).toBeCloseTo((room.top + 600 - room.bottom) / 2, 0)
      stop()
    })

    it('zooms out by a pinch, centring once the fingers lift', () => {
      fakeTimers()
      const project = framed(60, 20)
      const made = setup(project)
      const { view, expand, stop } = made
      expand.toggle()
      const fit = view.zoom.value
      view.pinchStep({ zoom: fit * 0.2, pan: { x: 90, y: 40 }, anchor: { x: 200, y: 100 } })
      vi.advanceTimersByTime(2000)
      const held = { ...view.scroll.value }
      view.endTwist({ x: 200, y: 100 })
      vi.advanceTimersByTime(2000)
      expect(expand.expanded.value).toBe(true)
      expect(view.zoom.value).toBeLessThan(fit)
      expect(view.scroll.value).not.toEqual(held)
      const { room, beads } = seen(made, project)
      // In the sheet's middle, or as near it as the numbers on its left let it.
      expect(beads.x).toBeCloseTo(Math.max(room.left, 500 - beads.width / 2), 0)
      stop()
    })

    it('does not turn the Canvas on a two-finger twist', () => {
      const { view, expand, stop } = setup(framed(20, 12))
      expand.toggle()
      view.pinchStep({ zoom: view.zoom.value, turn: 20, anchor: { x: 500, y: 300 } })
      view.endTwist({ x: 500, y: 300 })
      expect(expand.expanded.value).toBe(true)
      expect(view.orientation.value).toBe(0)
      stop()
    })

    it('stays on Rotate canvas, fitted anew, and goes back to a fit of the turned Canvas', async () => {
      const project = framed(20, 12)
      const { current, view, expand, stop } = setup(project)
      view.setZoom(0.5)
      expand.toggle()
      const fitted = view.zoom.value
      view.setZoom(fitted * 1.5)
      const moved = view.turnCanvas(90)
      current.value = turnCanvasTo(project, 90, moved)
      await nextTick()
      expect(expand.expanded.value).toBe(true)
      expect(view.zoom.value).toBeCloseTo(fitted, 2)
      expand.collapse()
      expect(view.isAtFit.value).toBe(true)
      stop()
    })
  })
})

describe('each Frame is expanded on its own (ticket 1220)', () => {
  it('expands the Frame whose sheet asked, fits it, and leaves the other as it was', () => {
    const project = twoFrames()
    const { view, expand, stop } = setup(project)
    expect(expand.toggle(SECOND)).toBe(true)
    expect(expand.expandedFrame.value).toBe(SECOND)
    // The view fits the second Frame: its beads are on screen, and the first Frame's are not.
    const { technique, cell } = canvasOf(project)
    const surface = surfaceView({ space: OPEN_SPACE, technique, cell, rotation: 0, zoom: view.zoom.value, scroll: view.scroll.value, viewport: { width: 1000, height: 600 } })
    const second = surface.beadBox(footprintOf(project, SECOND)!, 'canvas')
    expect([second.x >= 0, second.y >= 0, second.x + second.width <= 1000, second.y + second.height <= 600]).toEqual([true, true, true, true])
    const first = surface.beadBox(footprintOf(project, firstOf(project))!, 'canvas')
    expect(first.x + first.width <= 0 || first.y + first.height <= 0).toBe(true)
    stop()
  })

  it('takes the view over from one Frame to another, and goes back to the Canvas as it was before the first', () => {
    const project = twoFrames()
    const { view, expand, stop } = setup(project)
    const was = view.zoom.value
    expand.toggle(SECOND)
    expect(expand.toggle(firstOf(project))).toBe(true)
    expect(expand.expandedFrame.value).toBe(firstOf(project))
    expect(expand.toggle(firstOf(project))).toBe(false)
    expect(expand.expanded.value).toBe(false)
    expect(view.zoom.value).toBe(was)
    stop()
  })

  it('goes back when the expanded Frame is removed, the other staying', async () => {
    const project = twoFrames()
    const { current, view, expand, stop } = setup(project)
    const was = view.zoom.value
    expand.toggle(SECOND)
    current.value = { ...project, layers: [project.layers[0], project.layers[1]!] }
    await nextTick()
    expect(expand.expanded.value).toBe(false)
    expect(view.zoom.value).toBe(was)
    stop()
  })
})

describe('useFrameExpand on a phone (ticket 1290)', () => {
  it('takes a phone’s sheet either way up, never a tablet’s, and lays itself out again as the phone turns', async () => {
    const project = framed(24, 70)
    const { viewport, expand, stop } = setup(project, true, true)
    viewport.value = { width: 844, height: 390 }
    await nextTick()
    expand.toggle(frameIdIn(project))
    expect(expand.form.value).toBeUndefined()
    expect(expand.content.value?.phone).toEqual({ sideways: true, bar: 'sides' })
    viewport.value = { width: 390, height: 844 }
    await nextTick()
    expect(expand.content.value?.phone?.sideways).toBe(false)
    stop()
  })

  it('counts as zoomed only past the fit, not when the view is merely carried', () => {
    const project = framed(60, 14)
    const { viewport, view, expand, stop } = setup(project, true, true)
    viewport.value = { width: 844, height: 390 }
    expand.toggle(frameIdIn(project))
    view.carryBy(0, 20)
    expect(expand.content.value?.phone?.bar).toBe('row')
    view.setZoom(view.zoom.value * 2)
    expect(expand.content.value?.phone?.bar).toBe('sides')
    stop()
  })

  // MarginSheet card, Expanded on a phone; ticket 1501.
  it('opens a wide band at 26px a bead, and a long pattern at the full width', () => {
    const band = framed(60, 14)
    const wide = setup(band, true, true)
    wide.viewport.value = { width: 390, height: 844 }
    wide.expand.toggle(frameIdIn(band))
    expect(pitchOf(wide.view.zoom.value)).toBeCloseTo(26, 0)
    wide.stop()

    const long = framed(24, 90)
    const tall = setup(long, true, true)
    tall.viewport.value = { width: 390, height: 844 }
    tall.expand.toggle(frameIdIn(long))
    const width = pitchOf(tall.view.zoom.value) * 24
    expect(width).toBeGreaterThan(315)
    expect(width).toBeLessThanOrEqual(390)
    tall.stop()
  })

  it('fits a small Frame at no more than 26px a bead', () => {
    const project = framed(3, 3)
    const { view, expand, stop } = setup(project, true, true)
    expand.toggle(frameIdIn(project))
    expect(pitchOf(view.zoom.value)).toBeCloseTo(MARGIN_PX.expanded.phone.mostPitch, 0)
    stop()
  })

  it('zooms a very long Frame out to the whole of it, past the usual zoom floor', () => {
    const project = framed(120, 300)
    const { viewport, view, expand, stop } = setup(project, true, true)
    viewport.value = { width: 844, height: 390 }
    expand.toggle(frameIdIn(project))
    expect(pitchOf(view.zoom.value) * 300).toBeGreaterThan(390)
    view.setZoom(0)
    expect(pitchOf(view.zoom.value) * 300).toBeLessThanOrEqual(390)
    stop()
  })
})
