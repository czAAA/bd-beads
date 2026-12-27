import { frameIdIn, FRAME_ID } from '../../testUtils/frameId'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MIRROR_OFF } from '../../domain/mirror'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import ProjectSurface from './ProjectSurface.vue'
import { FRAME_WAIT_MS } from './surface/useSurfaceDrawing'
import { createProject } from '../../domain/createProject'
import { changeFrame } from '../../domain/changeFrame'
import type { Project } from '../../domain/project'
import { withTableTurned } from '../../domain/framePlacement'
import { turnedPoint } from '../../domain/table'
import { rotateFrame } from '../../domain/rotate'
import type { FrameId, GridPosition } from '../../domain/grid'
import type { Technique } from '../../domain/weave'
import { DARK_THEME, DEFAULT_THEME, fadeOver, PROJECT_THEMES } from '../../rendering/beadLook'
import { SETTLE_MS } from '../../rendering/gestureView'
import { OPEN_SPACE } from '../../rendering/space'
import { recordingContext } from '../../testUtils/recordingContext'
import { SECOND, twoFrames } from '../../testUtils/twoFrames'
import { surfaceView } from '../../rendering/surfaceView'
import { tileColorOf } from '../../rendering/tonalTiles'
import { frameGrid, withFrameGrid } from '../../testUtils/frameGrid'
import { paintAt } from '../../testUtils/layers'
import { rulerNumbers } from '../../testUtils/beads'
import { toolCapabilities, type ToolCapabilities } from '../../domain/tool'
import type { FrameAnchor } from '../../composables/tools/selectionBarPlacement'
import { canvasOf, firstFrameId, frameOf, heldWeave, quarterTurnOf, withLayer, withRowMarks } from '../../domain/layerRecord'
import { withFrameSheet } from '../../domain/frameSheet'
import { canvasRectCentre, coversOf } from '../../domain/sheets'
import { findBead } from '../../domain/beads'
import { scaledBead } from '../../testUtils/squareBead'
import { moveToRow, resetRowProgress, rowProgressOf } from '../../domain/rowProgress'
import type { RowPress } from '../../composables/project/useRowOps'
import type { NeedleAnchor } from './needleAnchor'
import { threadPathOf } from '../../domain/threadPath'
import { fakeMatchMedia } from '../../testUtils/fakeMatchMedia'
import { PATTERN_DONE_MS, ROW_MOTION } from '../../rendering/rowMotion'
import { FRAME_TURN_MS } from '../../rendering/frameTurn'
import { type LayersChange, withLayers } from '../../testUtils/layerFields'
import { fakeFrames, fakeTimers, timedFrames } from '../../testUtils/fakeClock'
import { addedColorId, projectPalette } from '../../domain/palette'
import type { ColorCatalog } from '../../domain/colorCatalog'
import { provideBeadColors, type BeadColors } from '../../composables/palette/useBeadColors'

/** The Canvas positions the first Frame covers (spec 1234): where it lies on the Canvas, as a rectangle of them. */
const placedOf = (project: Project) => coversOf(project)[0]!.frame

/** A Project of this many beads, with any of its fields changed. */
/** A Project whose Frame is `columns` × `rows` at the origin, holding the `beads` given (the Frame's own, ADR 0066). */
function projectOf(columns: number, rows: number, extra: LayersChange = {}, technique: Technique = 'loom'): Project {
  const project = createProject({ technique, beadId: 'toho-cube-1.5mm', size: { width: columns, height: rows, unit: 'beads' } })
  const { beads, ...rest } = extra
  // Left out the Frame is the usual one; `frame: undefined` is a Canvas with none, and its beads are the Canvas's.
  if ('frame' in extra && extra.frame === undefined) {
    const open = withFrameSheet(project, undefined, { frame: frameIdIn(project) })
    return withLayers(open, { ...rest, beads: beads ?? {} })
  }
  // A Frame placed by a Canvas row and column lies by the centre they give (spec 1234), not the one it had.
  const placed = rest.frame && ('row' in rest.frame || 'column' in rest.frame) ? { centre: undefined } : {}
  return withLayers(project, { ...rest, frame: { ...frameOf(project)!, ...placed, ...rest.frame, beads: beads ?? {} } })
}

/** How big the drawing area is on the screen. jsdom does no layout, so it is said here. */
const VIEWPORT = { width: 1000, height: 800 }

let viewport = VIEWPORT
let context: ReturnType<typeof recordingContext>

function rectOf(left: number, top: number, width: number, height: number): DOMRect {
  return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }
}

beforeEach(() => {
  viewport = VIEWPORT
  context = recordingContext()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context.context as unknown as CanvasRenderingContext2D)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return this.classList.contains('project-surface') ? rectOf(0, 0, viewport.width, viewport.height) : rectOf(0, 0, 0, 0)
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** Runs a describe's tests in high contrast's flat bead, drawn as rectangles a test can read: the own-color bead of
 * light and dark is a bitmap (ticket 1003). */
function inHighContrast(): void {
  beforeEach(() => (document.documentElement.dataset.theme = 'contrast'))
  afterEach(() => (document.documentElement.dataset.theme = 'light'))
}

/** Mounts the surface over a drawing area of the given size, looking at the canvas from `scroll` at `zoom`. */
async function mountSurface(project: Project, zoom = 1, scroll = { x: 0, y: 0 }, extra: Record<string, unknown> = {}) {
  const wrapper = mount(ProjectSurface, { props: { project, zoom, scroll, ...extra }, attachTo: document.body })
  // The canvases are drawn once they have their size.
  await nextTick()
  await nextTick()
  return { wrapper }
}

/** What the surface may do with no tool in hand, with the capabilities a test turns on. */
const can = (on: Partial<ToolCapabilities> = {}): ToolCapabilities => ({ ...toolCapabilities(undefined), ...on })

/** The pointers a press may come from: a finger and a Pencil, which cannot go past the glass (ticket 0805), and a mouse. */
const TOUCH = { pointerType: 'touch', isPrimary: true }
const PEN = { pointerType: 'pen', isPrimary: true }
const MOUSE = { pointerType: 'mouse', isPrimary: true }

/** The surfaces in the drawing area (ticket 1239): one shared bitmap for the Canvas and every Frame, and one overlay. */
const SURFACES = 1
/** The clears a whole draw of the bitmap makes with the one Frame a Project has: the Canvas's and, round its sheet, the Frame's. */
const BITMAP_CLEARS = 2
/** Times the surface has been drawn: each clears the bitmap and the overlay whole (a Frame clears only round its sheet). */
const draws = () => context.named('clearRect').filter(({ args }) => args[0] === 0 && args[1] === 0 && (args[2] as number) > 100).length / (2 * SURFACES)
/** What `draws()` counts when only a Frame is drawn again after an edit of its beads (ticket 1239): the overlay alone clears
 * whole, a rectangle of the shared bitmap being cleared instead. */
const FRAME_ONLY = 1 / (2 * SURFACES)
/** The cuts a whole draw of the one Frame a Project has makes: none, as a Frame is cleared round its sheet and drawn within it. */
const FRAME_CUTS = 0

/** The Project with its Frame's Show row marks off. */
const marksOff = (project: Project) => withRowMarks(project, firstFrameId(project), false)

describe('ProjectSurface', () => {
  it('is an image named by the label it is given, and no keyboard stop (ticket 159, ADR 0099)', async () => {
    const { wrapper } = await mountSurface(projectOf(6, 4), 1, { x: 0, y: 0 }, { label: 'Scarf, 6 by 4 beads' })
    const surface = wrapper.get('[data-testid="project-surface"]')
    expect([surface.attributes('role'), surface.attributes('aria-label')]).toEqual(['img', 'Scarf, 6 by 4 beads'])
    expect(surface.attributes('tabindex')).toBeUndefined()
  })

  it('redraws each layer once per animation frame, with the last zoom and scroll, however many changes come first', async () => {
    const runFrames = fakeFrames()
    const { wrapper } = await mountSurface(projectOf(20, 10), 1)
    runFrames()
    context.calls.length = 0

    for (const zoom of [0.9, 0.8, 0.7, 0.6]) {
      await wrapper.setProps({ zoom, scroll: { x: zoom * 10, y: 0 } })
    }
    expect(draws()).toBe(0)
    runFrames()

    expect(draws()).toBe(1)
    expect(wrapper.attributes('data-zoom')).toBe('0.6')
  })

  it('draws although the animation frame it asked for never comes, and goes on drawing after (ticket 1152)', async () => {
    fakeTimers()
    // A browser may drop the frames it was asked for (an iPad's does around its file picker): none is ever delivered.
    fakeFrames()
    const { wrapper } = await mountSurface(projectOf(20, 10), 1)
    expect(wrapper.emitted('drawn')).toBeUndefined()

    vi.advanceTimersByTime(FRAME_WAIT_MS)
    expect(wrapper.emitted('drawn')).toHaveLength(1)

    context.calls.length = 0
    await wrapper.setProps({ zoom: 0.5 })
    vi.advanceTimersByTime(FRAME_WAIT_MS)
    expect(draws()).toBe(1)
  })

  it('draws once where the frame comes in time: the wait for it draws nothing more (ticket 1152)', async () => {
    fakeTimers()
    const runFrames = fakeFrames()
    await mountSurface(projectOf(20, 10), 1)
    runFrames()
    expect(draws()).toBe(1)

    vi.advanceTimersByTime(FRAME_WAIT_MS * 2)
    expect(draws()).toBe(1)
  })

  it('says when every bead in view is drawn, for the safe start (ticket 0716)', async () => {
    const runFrames = fakeFrames()
    const { wrapper } = await mountSurface(projectOf(20, 10), 1)
    expect(wrapper.emitted('drawn')).toBeUndefined()

    runFrames()

    expect(wrapper.emitted('drawn')).toHaveLength(1)
  })

  it.each([
    // The move uncovers a strip in the full look, which the stand-in shows in the draft look (ticket 0732).
    { look: 'full', from: 0.6, to: 0.3, ticket: '349', moved: 'translate(-10px, -20px) scale(0.5)', standIn: 'visible' },
    // The draft look's canvas lies half a drawing area out on every side (ticket 0717), which the move is measured from.
    { look: 'draft', from: 0.1, to: 0.2, ticket: '0689', moved: 'translate(-510px, -420px) scale(2)', standIn: 'hidden' },
  ])('moves the drawn beads of a very large piece while the canvas is zoomed in the $look look, and draws them sharp once it settles (ticket $ticket)', async ({ from, to, moved, standIn }) => {
    fakeTimers()
    timedFrames()
    const { wrapper } = await mountSurface(projectOf(300, 300), from)
    vi.advanceTimersByTime(10)
    const cells = wrapper.find<HTMLCanvasElement>('[data-testid="project-surface-cells"]')
    const standInCanvas = wrapper.find<HTMLCanvasElement>('[data-testid="project-surface-stand-in"]').element
    context.calls.length = 0

    await wrapper.setProps({ zoom: to, scroll: { x: 10, y: 20 } })
    vi.advanceTimersByTime(10)
    expect(cells.element.style.transform).toBe(moved)
    expect(standInCanvas.style.visibility).toBe(standIn)
    // Only the overlay was drawn, and the stand-in where it shows.
    const whileMoving = SURFACES + (standIn === 'visible' ? BITMAP_CLEARS : 0)
    expect(context.named('clearRect')).toHaveLength(whileMoving)

    vi.advanceTimersByTime(200)
    expect(cells.element.style.transform).toBe('')
    expect(standInCanvas.style.visibility).toBe('hidden')
    expect(context.named('clearRect')).toHaveLength(whileMoving + BITMAP_CLEARS)
  })

  it('in the draft look, draws the beads of a very large piece again at once where a zoom out uncovers them (ticket 0732)', async () => {
    fakeTimers()
    timedFrames()
    const { wrapper } = await mountSurface(projectOf(300, 300), 0.2)
    vi.advanceTimersByTime(10)
    const cells = wrapper.find<HTMLCanvasElement>('[data-testid="project-surface-cells"]')
    context.calls.length = 0

    // Out to a quarter: past the half drawing area the bitmap reaches.
    await wrapper.setProps({ zoom: 0.05, scroll: { x: 10, y: 20 } })
    vi.advanceTimersByTime(10)
    expect(cells.element.style.transform).toBe('')
    // The overlay and the beads.
    expect(context.named('clearRect')).toHaveLength(SURFACES + BITMAP_CLEARS)
  })

  /** The rectangle of the drawing area the beads' canvas covers as it is laid now: its box, moved by its transform. */
  function coveredBy(canvas: HTMLCanvasElement): { left: number; top: number; right: number; bottom: number } {
    const { left, top, width, height, transform } = canvas.style
    const px = (value: string, otherwise: number) => (value ? Number.parseFloat(value) : otherwise)
    const box = { x: px(left, 0), y: px(top, 0), width: px(width, viewport.width), height: px(height, viewport.height) }
    const [, x = '0', y = '0', scale = '1'] = /translate\((\S+)px, (\S+)px\) scale\((\S+)\)/.exec(transform) ?? []
    const [dx, dy, s] = [Number(x), Number(y), Number(scale)]
    return { left: box.x + dx, top: box.y + dy, right: box.x + dx + box.width * s, bottom: box.y + dy + box.height * s }
  }

  it.each([
    { gesture: 'a pan of half a screen', zoom: 0.2, scroll: { x: 500, y: -400 } },
    { gesture: 'a zoom out to 60% about the middle', zoom: 0.12, scroll: { x: 500 * 0.6 - 500, y: 400 * 0.6 - 400 } },
  ])('in the draft look, uncovers no part of the beads\' layer during $gesture, before it settles (ticket 0717)', async ({ zoom, scroll }) => {
    fakeTimers()
    timedFrames()
    const { wrapper } = await mountSurface(projectOf(300, 300), 0.2)
    vi.advanceTimersByTime(10)
    const cells = wrapper.find<HTMLCanvasElement>('[data-testid="project-surface-cells"]').element

    await wrapper.setProps({ zoom, scroll })
    vi.advanceTimersByTime(10)
    expect(cells.style.transform).not.toBe('')
    const covered = coveredBy(cells)
    expect(covered.left).toBeLessThanOrEqual(0)
    expect(covered.top).toBeLessThanOrEqual(0)
    expect(covered.right).toBeGreaterThanOrEqual(viewport.width)
    expect(covered.bottom).toBeGreaterThanOrEqual(viewport.height)
  })

  it('lays a carried Piece on a canvas of its own, drawing no bead of the layer for a step (ticket 1151)', async () => {
    const project = projectOf(20, 10, { frame: undefined, beads: { 2: { 2: '#e63746', 3: '#e63746' } } })
    const piece = projectOf(20, 10, { frame: undefined, beads: { 2: { 2: '#e63746', 3: '#e63746' } } })
    const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { carriedPiece: { project: piece, from: { row: 2, column: 2 }, rows: 0, columns: 0 } })
    await nextTick()
    const carry = wrapper.get<HTMLCanvasElement>('[data-testid="project-surface-carry"]').element
    expect(carry.style.display).toBe('')
    expect(carry.style.transform).toBe('translate(0px, 0px)')
    const drawn = draws()

    await wrapper.setProps({ carriedPiece: { project: piece, from: { row: 2, column: 2 }, rows: 1, columns: 3 } })
    await nextTick()

    expect(carry.style.transform).toMatch(/^translate\((?!0px, 0px)/)
    expect(draws()).toBe(drawn)

    // A new zoom draws the bitmap again.
    await wrapper.setProps({ zoom: 2 })
    await nextTick()
    expect(draws()).toBeGreaterThan(drawn)

    await wrapper.setProps({ carriedPiece: undefined })
    await nextTick()
    expect(carry.style.display).toBe('none')
  })

  it('draws a small piece live on every zoom step, as before', async () => {
    const { wrapper } = await mountSurface(projectOf(20, 10), 0.2)
    await wrapper.setProps({ zoom: 0.1 })
    expect(wrapper.find<HTMLCanvasElement>('[data-testid="project-surface-cells"]').element.style.transform).toBe('')
  })

  it('keeps redrawing on zoom and scroll after a Frame press fades the margin outline in while a draw is waiting', async () => {
    const runFrames = fakeFrames()
    const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ settingFrame: true }) })
    runFrames()
    await wrapper.setProps({ zoom: 2 })
    await wrapper.find('[data-testid="project-surface"]').trigger('pointerdown', { clientX: 50, clientY: 50, button: 0, buttons: 1 })
    runFrames()
    context.calls.length = 0

    await wrapper.setProps({ zoom: 3, scroll: { x: 30, y: 30 } })
    runFrames()

    expect(draws()).toBe(1)
  })

  it('redraws both layers when the theme changes, at the same size', async () => {
    const { wrapper } = await mountSurface(projectOf(20, 10), 1)
    const canvas = wrapper.find<HTMLCanvasElement>('[data-testid="project-surface-cells"]').element
    const size = [canvas.width, canvas.height]
    context.calls.length = 0

    document.documentElement.dataset.theme = 'dark'
    try {
      await nextTick()
      await nextTick()
      await nextTick()

      expect(draws()).toBe(1)
      // The empty positions outside the Frame are tonal tiles from the dark theme's own Background (ticket 1001).
      expect(context.named('fill').some((call) => call.fillStyle === tileColorOf(DARK_THEME.canvas))).toBe(true)
      expect([canvas.width, canvas.height]).toEqual(size)
    } finally {
      document.documentElement.dataset.theme = 'light'
      await nextTick()
    }
  })

  it('fills the drawing area: a bitmap exactly as big as it is, however big the canvas', async () => {
    const small = await mountSurface(projectOf(2, 2), 1)
    const large = await mountSurface(projectOf(400, 400), 3)

    for (const { wrapper } of [small, large]) {
      const canvas = wrapper.find<HTMLCanvasElement>('[data-testid="project-surface-cells"]').element
      expect([canvas.width, canvas.height]).toEqual([1000, 800])
    }
  })

  it('draws no more for a bigger canvas: the cost follows what is in view', async () => {
    const drawn = async (columns: number, rows: number) => {
      context.calls.length = 0
      await mountSurface(projectOf(columns, rows), 1, { x: 4000, y: 4000 })
      return context.calls.length
    }

    const large = await drawn(400, 400)
    const larger = await drawn(900, 900)

    // Both look at positions well inside the Frame: the size of the Frame is nothing to the drawing.
    expect(larger).toBe(large)
  })

  it('makes a bitmap as dense as the screen: twice the pixels on a 2× display', async () => {
    Object.defineProperty(window, 'devicePixelRatio', { value: 2, configurable: true })
    try {
      viewport = { width: 400, height: 200 }
      const { wrapper } = await mountSurface(projectOf(20, 10), 1)

      const canvas = wrapper.find<HTMLCanvasElement>('[data-testid="project-surface-cells"]').element
      expect([canvas.width, canvas.height]).toEqual([800, 400])
    } finally {
      Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true })
    }
  })

  it('draws the part of the Canvas the view is moved to, far from the first bead and at negative positions', async () => {
    const cells = recordingContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
      return (this.dataset.testid === 'project-surface-cells' ? cells : context).context as unknown as CanvasRenderingContext2D
    } as never)
    const scroll = { x: 3000 * 20 - 40, y: -500 * 20 - 40 }

    await mountSurface(projectOf(2, 2), 1, scroll)

    // The bead layer is handed the view as its region: what the renderer draws there is projectRenderer's to assert
    // ("moves the region to the origin…", "draws only the Frame's cells and the painted beads in view…").
    expect(cells.named('setTransform').at(-1)!.args).toEqual([1, 0, 0, 1, -scroll.x, -scroll.y])
  })

  describe('when the Project is edited', () => {
    it('keeps the rulers\' Pieces through a stroke and counts them again when it ends (ticket 0674)', async () => {
      const square = (columns: number) => Object.fromEntries([0, 1, 2, 3, 4].map((row) => [row, Object.fromEntries(Array.from({ length: columns }, (_, column) => [column, '#ff0000']))]))
      const project = projectOf(5, 5, { frame: undefined, beads: square(5) })
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { stroking: true, showRulers: true })
      const ruled = () => (wrapper.vm as unknown as { rulerLayout: { boxes: { columns: number }[] } }).rulerLayout.boxes.map((box) => box.columns)
      expect(ruled()).toEqual([5])

      // The stroke erases the right column: the box it rules is kept as it was until the stroke ends.
      await wrapper.setProps({ project: withLayers(project, { beads: square(4) }) })
      expect(ruled()).toEqual([5])

      await wrapper.setProps({ stroking: false })
      expect(ruled()).toEqual([4])
    })

    /** The Project with one bead of one row painted, as the app paints (ADR 0036): the row touched is copied, the
     * others and an unchanged bead's row shared. */
    function painted(project: Project, row: number, column: number): Project {
      return paintAt(project, [{ row, column }], '#e63746')
    }

    it('draws only the rows it changed, and their neighbours', async () => {
      viewport = { width: 400, height: 600 }
      // Bands are the Canvas's alone: a Frame's own surface draws all again (spec 1234), so the Canvas has no Frame here.
      const project = projectOf(20, 30, { frame: undefined })
      const { wrapper } = await mountSurface(project)
      context.calls.length = 0

      await wrapper.setProps({ project: painted(project, 12, 4) })

      // Row 12 is y 240 to 260, across the whole 400px width of the view: one band, cut to it.
      expect(context.named('rect').map((call) => call.args)).toEqual([[0, 240, 400, 20]])
    })

    it('draws a band for each cluster of changed rows, as a change to rows far apart', async () => {
      viewport = { width: 400, height: 600 }
      const project = projectOf(20, 30, { frame: undefined })
      const { wrapper } = await mountSurface(project)
      context.calls.length = 0

      await wrapper.setProps({ project: painted(painted(project, 3, 4), 26, 4) })

      expect(context.named('rect').map((call) => call.args[1])).toEqual([60, 520])
    })

    // A shaped Frame's rows are its layout's, not rows on the screen: a Fringe earring's top is counted up from its base
    // row and its strands from row 1000. A band of them would clear and draw the wrong strip, leaving the bead painted
    // as it was or blended with its old color.
    it.each([
      ['a bead of its top', 4, 1],
      ['a bead of a strand', 1002, 3],
    ])('draws the whole Frame again when %s of a shaped Frame is painted', async (_name, row, column) => {
      viewport = { width: 400, height: 600 }
      // Woven alike, as a Project from a Starter is: brick stitch in both layers, so the surface draws bands at all.
      const open = withFrameSheet(projectOf(60, 60, {}, 'brick'), undefined, { frame: frameIdIn(projectOf(60, 60, {}, 'brick')) })
      const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 7, topRows: 6, fringeStyle: 'v', fringeLength: 12 }, centre: { row: 15, column: 10 } } }, frameIdIn(open))
      if (placed.kind !== 'changed') throw new Error('expected a Fringe earring')
      const flat = placed.project
      const { wrapper } = await mountSurface(flat)
      context.calls.length = 0

      const beads = frameOf(flat)!.beads
      await wrapper.setProps({ project: withLayer(flat, FRAME_ID, { beads: { ...beads, [row]: { ...beads[row], [column]: '#e63746' } } }) })

      // The Frame is drawn whole again, uncut: a rectangle of its changed rows missed the beads of a Frame turned apart from the Canvas.
      expect(context.named('rect')).toHaveLength(0)
      expect(draws()).toBe(FRAME_ONLY)
    })

    // A turned Frame's own rows lie across the Canvas's rows (Rotate Frame): a band of Canvas rows at its own row would
    // clear and draw a strip across the bead, leaving one painted away from where that strip crosses it unshown.
    it.each([1, 2, 3])('draws the whole Frame again when a bead of a Frame turned %i quarters is painted', async (turns) => {
      viewport = { width: 400, height: 600 }
      let turned = projectOf(20, 30)
      for (let turn = 0; turn < turns; turn += 1) turned = rotateFrame(turned, frameIdIn(turned))!
      const { wrapper } = await mountSurface(turned)
      context.calls.length = 0

      const beads = frameOf(turned)!.beads
      await wrapper.setProps({ project: withLayer(turned, FRAME_ID, { beads: { ...beads, 0: { 19: '#e63746' } } }) })

      // The Frame is drawn whole again, uncut: a rectangle of its changed rows missed the beads of a Frame turned apart from the Canvas.
      expect(context.named('rect')).toHaveLength(0)
      expect(draws()).toBe(FRAME_ONLY)
    })

    it('draws again only the Frame an edit painted, round its own sheet, when the Project has two (ticket 1219)', async () => {
      // The second Frame, 4 × 6 at row 10, column 14: its margin sheet columns 10 to 21 and rows 6 to 19, in 20 px beads.
      const project = twoFrames({ row: 10, column: 14 })
      const { wrapper } = await mountSurface(project)
      context.calls.length = 0

      await wrapper.setProps({ project: withLayer(project, SECOND, { beads: { 0: { 0: '#e63746' } } }) })

      // One clear, round that Frame's whole sheet and no cut; the Canvas and the first Frame stay as drawn.
      expect(context.named('rect')).toHaveLength(0)
      expect(context.named('clearRect').filter(({ args }) => args[2] === 242)).toHaveLength(1)
      // Only the one overlay is cleared whole.
      expect(context.named('clearRect').filter(({ args }) => args[2] === VIEWPORT.width)).toHaveLength(SURFACES)
    })

    it('draws no beads at all when nothing in view changed, and only redraws the overlay', async () => {
      viewport = { width: 400, height: 600 }
      const project = projectOf(20, 30)
      const { wrapper } = await mountSurface(project)
      context.calls.length = 0

      await wrapper.setProps({ project: { ...project, updatedAt: project.updatedAt + 1 } })

      expect(context.named('rect')).toHaveLength(0)
    })

    it('draws everything again when so much changed that bands would cost more, such as an Undo', async () => {
      viewport = { width: 400, height: 1000 }
      const project = projectOf(20, 60)
      const { wrapper } = await mountSurface(project)
      const everyOtherRow = (target: Project) => {
        let result = target
        for (let row = 0; row < 60; row += 1) result = painted(result, row, 0)
        return result
      }
      context.calls.length = 0

      await wrapper.setProps({ project: everyOtherRow(project) })

      // So many rows changed that the Frame they paint is drawn whole again, not by a rectangle.
      expect(context.named('rect')).toHaveLength(0)
      expect(draws()).toBe(FRAME_ONLY)
    })

    it.each([
      ['Technique', (project: Project): Project => (withLayers(project, { technique: 'peyote' }))],
      ['Bead', (project: Project): Project => (withLayers(project, { beadId: `${canvasOf(project).beadId}-other`, bead: undefined }))],
      ['Drop', (project: Project): Project => (withLayers(project, { techniqueSettings: { brickDrop: 3 } }))],
      ['rotation', (project: Project): Project => (withLayers(project, { orientation: 90 }))],
    ])('draws everything again when the %s changes, though no bead changed color', async (_name, change) => {
      viewport = { width: 400, height: 600 }
      const project = projectOf(20, 30)
      const { wrapper } = await mountSurface(project)
      context.calls.length = 0

      await wrapper.setProps({ project: change(project) })

      expect(draws()).toBe(1)
    })

    // A whole stroke, as the app runs it (ticket 0616): the parent paints each bead the surface reports, and the surface
    // draws once per animation frame, only the rows that frame changed. A draw of more rows, or a second draw in a frame,
    // fails here.
    it('draws a stroke once per frame, and only the rows each frame painted', async () => {
      viewport = { width: 400, height: 600 }
      const runFrames = fakeFrames()
      const cells = recordingContext()
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
        return (this.dataset.testid === 'project-surface-cells' ? cells : context).context as unknown as CanvasRenderingContext2D
      } as never)
      // Bands are the Canvas's alone (spec 1234): the stroke is on a Canvas with no Frame.
      const project = shallowRef(projectOf(20, 30, { frame: undefined }))
      let saved = 0
      // Each step lands in the library as it does in the app, stamped saved (ticket 0674): that draws no bead.
      const paint = (row: number, column: number) => {
        project.value = { ...painted(project.value, row, column), savedAt: (saved += 1) }
      }
      const scroll = { x: 0, y: 0 }
      /** How tall a row of beads is drawn at zoom 1, from the top of the view. */
      const ROW_PX = 20
      const wrapper = mount(
        defineComponent(() => () => h(ProjectSurface, { project: project.value, zoom: 1, scroll, onCellPrimaryDown: paint, onCellsPrimaryMove: (crossed: GridPosition[]) => crossed.forEach(({ row, column }) => paint(row, column)) })),
        { attachTo: document.body },
      )
      const surface = wrapper.find('[data-testid="project-surface"]')
      const view = surfaceView({ space: OPEN_SPACE, technique: canvasOf(project.value).technique, rotation: quarterTurnOf(project.value), zoom: 1, scroll })
      const pointAt = (row: number, column: number) => {
        const point = view.beadToPoint({ row, column })
        return { clientX: point.x, clientY: point.y }
      }

      /** Runs the animation frames asked for so far, and says what the bead layer drew since the last time: per draw,
       * the rows it covered, or `all`. */
      async function nextFrame(): Promise<({ first: number; last: number } | 'all')[]> {
        await nextTick()
        runFrames()
        const drawn: ({ first: number; last: number } | 'all')[] = []
        let band: { first: number; last: number } | undefined
        cells.calls.forEach((call, index) => {
          // A band's draw is cut to it with rect() and clip() before it clears; a draw of everything is not.
          const before = cells.calls[index - 1]
          if (call.name === 'clip' && before?.name === 'rect') {
            const [, top, , height] = before.args as number[]
            band = { first: top! / ROW_PX, last: (top! + height!) / ROW_PX - 1 }
          }
          if (call.name === 'clearRect') {
            drawn.push(band ?? 'all')
            band = undefined
          }
        })
        cells.calls.length = 0
        return drawn
      }

      await nextTick()
      expect(await nextFrame()).toEqual(['all'])

      await surface.trigger('pointerdown', { ...pointAt(2, 1), button: 0, buttons: 1 })
      expect(await nextFrame()).toEqual([{ first: 2, last: 2 }])

      // Two moves in one frame, seven beads along row 2: still one draw, of that row.
      await surface.trigger('pointermove', { ...pointAt(2, 4), buttons: 1 })
      await surface.trigger('pointermove', { ...pointAt(2, 8), buttons: 1 })
      expect(await nextFrame()).toEqual([{ first: 2, last: 2 }])

      await surface.trigger('pointermove', { ...pointAt(6, 8), buttons: 1 })
      expect(await nextFrame()).toEqual([{ first: 3, last: 6 }])

      // Over a bead already painted, and the release: nothing changed, so nothing is drawn.
      await surface.trigger('pointermove', { ...pointAt(6, 8), buttons: 1 })
      await surface.trigger('pointerup')
      expect(await nextFrame()).toEqual([])
    })

    it('draws no beads when Row progress is replaced by an equal one', async () => {
      viewport = { width: 400, height: 600 }
      const project = projectOf(20, 30)
      const { wrapper } = await mountSurface(project)
      context.calls.length = 0

      await wrapper.setProps({ project: withLayers(project, { rowProgress: rowProgressOf(project, frameIdIn(project)) }) })

      expect(context.named('rect')).toHaveLength(0)
    })

    it('draws everything again when the Frame changes, since empty beads are drawn inside it', async () => {
      viewport = { width: 400, height: 600 }
      const project = projectOf(20, 30)
      const { wrapper } = await mountSurface(project)
      context.calls.length = 0

      await wrapper.setProps({ project: withLayers(project, { frame: { ...frameOf(project)!, rows: 10 } }) })

      expect(context.named('rect')).toHaveLength(FRAME_CUTS)
      expect(draws()).toBe(1)
    })

    it('draws everything again when the view moves', async () => {
      const project = projectOf(20, 30)
      const { wrapper } = await mountSurface(project)
      context.calls.length = 0

      await wrapper.setProps({ scroll: { x: 40, y: 0 } })

      expect(context.named('rect')).toHaveLength(FRAME_CUTS)
      expect(draws()).toBe(1)
    })
  })

  // Row done, Row not done and a press on the Progress bar (ticket 1038): only the passes whose look changed are drawn
  // again, the one finished and the new current row.
  describe('when a Progress bar step moves Row progress', () => {
    /** The view's cut, `[x, y, width, height]`, of each band drawn again since the step. */
    const bands = () => context.named('rect').map((call) => call.args)
    /** A tall Frame, 20 × 30 at the origin and upright (peyote comes turned), the weaver on `pass`: one Project, as Row
     * progress steps it. */
    const upright = (technique: Technique) => withLayers(projectOf(20, 30, {}, technique), { orientation: 0, rowProgress: 0 })
    const tall = { loom: upright('loom'), peyote: upright('peyote'), brick: upright('brick') }
    const weaving = (pass: number, technique: 'loom' | 'peyote' | 'brick' = 'loom') => moveToRow(tall[technique], pass, frameIdIn(tall[technique]))

    async function step(from: Project, to: Project): Promise<void> {
      viewport = { width: 400, height: 600 }
      const { wrapper } = await mountSurface(from)
      context.calls.length = 0
      await wrapper.setProps({ project: to })
    }

    it('draws everything again, in no bands, as the Frame\'s passes are no lines of the Canvas (spec 1234)', async () => {
      await step(weaving(12), weaving(13))

      expect(bands()).toHaveLength(FRAME_CUTS)
      expect(draws()).toBe(1)
    })

    // Turned by Rotate Frame, its own rows lie across the Canvas's: a band of Canvas rows would miss the passes.
    it('draws everything again on a Frame Rotate Frame turned', async () => {
      const turned = rotateFrame(tall.loom, frameIdIn(tall.loom))!
      await step(moveToRow(turned, 12, frameIdIn(turned)), moveToRow(turned, 13, frameIdIn(turned)))

      expect(context.named('rect')).toHaveLength(FRAME_CUTS)
      expect(draws()).toBe(1)
    })

    describe('draws everything again where the passes are not a few lines of the Canvas', () => {
      const whole = () => {
        expect(bands()).toHaveLength(FRAME_CUTS)
        expect(draws()).toBe(1)
      }

      it('a Frame shape, whose passes are its layout\'s', async () => {
        const open = withFrameSheet(projectOf(60, 60, {}, 'brick'), undefined, { frame: frameIdIn(projectOf(60, 60, {}, 'brick')) })
        const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 7, topRows: 6, fringeStyle: 'v', fringeLength: 12 }, centre: { row: 15, column: 10 } } }, frameIdIn(open))
        if (placed.kind !== 'changed') throw new Error('expected a Fringe earring')
        await step(moveToRow(placed.project, 2, frameIdIn(placed.project)), moveToRow(placed.project, 3, frameIdIn(placed.project)))
        whole()
      })

      it('a Frame woven otherwise than the Canvas', async () => {
        const peyote = withLayer(tall.loom, FRAME_ID, { weave: { ...heldWeave(tall.loom, frameIdIn(tall.loom)), technique: 'peyote' } })
        const otherwise = (pass: number) => moveToRow(peyote, pass, frameIdIn(peyote))
        await step(otherwise(12), otherwise(13))
        whole()
      })

      it('a Frame in a Bead of another size', async () => {
        const twice = withLayer(tall.loom, FRAME_ID, { bead: scaledBead(findBead('toho-cube-1.5mm')!, 2) })
        const larger = (pass: number) => moveToRow(twice, pass, frameIdIn(twice))
        await step(larger(12), larger(13))
        whole()
      })

      it('a press far along the Progress bar, past the rows bands pay for', async () => {
        viewport = { width: 400, height: 1000 }
        const taller = projectOf(20, 60)
        const { wrapper } = await mountSurface(taller)
        context.calls.length = 0
        await wrapper.setProps({ project: moveToRow(taller, 45, frameIdIn(taller)) })
        whole()
      })

      it('the pointer entering the woven rows and leaving them, which shows every finished pass at its color and dims it', async () => {
        const { wrapper } = await mountSurface(weaving(12))
        const surface = wrapper.find('[data-testid="project-surface"]')
        context.calls.length = 0
        const centre = surfaceView({ space: OPEN_SPACE, technique: 'loom', rotation: 0, zoom: 1, scroll: { x: 0, y: 0 } }).beadToPoint({ row: 3, column: 3 })
        await surface.trigger('pointermove', { clientX: centre.x, clientY: centre.y, pointerType: 'mouse', buttons: 0 })
        await nextTick()
        await nextTick()
        whole()

        context.calls.length = 0
        await surface.trigger('pointerleave', { pointerType: 'mouse' })
        await nextTick()
        await nextTick()
        whole()
      })
    })
  })

  it('shows the turn of a rotated Project in what it says about itself', async () => {
    const { wrapper } = await mountSurface(projectOf(20, 10, { orientation: 90 }), 1, { x: -300, y: 0 })

    const root = wrapper.find('[data-testid="project-surface"]')
    expect(root.attributes('data-rotation')).toBe('90')
    expect(root.attributes('data-scroll-x')).toBe('-300')
  })

  it('draws a Canvas twisted off a quarter turn at that quarter turn, leaning the rest about its middle (ticket 0672)', async () => {
    const { wrapper } = await mountSurface(projectOf(20, 10, { orientation: 120 }))
    const root = wrapper.find('[data-testid="project-surface"]')
    expect(root.attributes('data-rotation')).toBe('90')
    expect(root.attributes('data-tilt')).toBe('30')
    // A square as wide as the 1000 × 800 surface's diagonal covers it at any lean.
    const { left, top, width, height, transform } = (wrapper.find('.project-surface__drawing').element as HTMLElement).style
    expect({ left, top, width, height, transform }).toEqual({ left: '-140.5px', top: '-240.5px', width: '1281px', height: '1281px', transform: 'rotate(30deg)' })

    await wrapper.setProps({ orientation: 268 })
    expect(root.attributes('data-rotation')).toBe('270')
    expect(root.attributes('data-tilt')).toBe('-2')
    await wrapper.setProps({ orientation: 180 })
    expect(root.attributes('data-tilt')).toBeUndefined()
    expect((wrapper.find('.project-surface__drawing').element as HTMLElement).style.transform).toBe('')
  })

  describe('a two-finger twist (ticket 0709)', () => {
    /** Mounts an upright Canvas with frames and timers under control, drawn once and the calls cleared. */
    async function mountTwisting() {
      fakeTimers()
      timedFrames()
      const { wrapper } = await mountSurface(projectOf(20, 10))
      vi.advanceTimersByTime(10)
      context.calls.length = 0
      const drawing = () => (wrapper.find('.project-surface__drawing').element as HTMLElement).style
      const cells = wrapper.find<HTMLCanvasElement>('[data-testid="project-surface-cells"]').element
      return { wrapper, drawing, cells }
    }

    it('holds its drawing while the fingers twist, turning it whole about them without a redraw, and draws it sharp once they lift', async () => {
      const { wrapper, drawing, cells } = await mountTwisting()
      const bitmap = { width: cells.width, height: cells.height }

      await wrapper.setProps({ twist: 'turning' })
      vi.advanceTimersByTime(10)
      expect(draws()).toBe(0)

      // Past 45° the view is at the next quarter turn; the drawing made upright is still the one shown.
      await wrapper.setProps({ orientation: 60, zoom: 1.2, scroll: { x: 40, y: 10 } })
      vi.advanceTimersByTime(10)
      expect(draws()).toBe(0)
      expect(wrapper.attributes('data-rotation')).toBe('90')
      // The screen-sized drawing is not swapped for the leaning square: it is laid where the view shows it.
      expect({ width: cells.width, height: cells.height }).toEqual(bitmap)
      expect(drawing().width).toBe('1000px')
      expect(drawing().transform).toMatch(/^matrix\(/)
      expect(drawing().transition).toBe('')

      await wrapper.setProps({ twist: undefined })
      vi.advanceTimersByTime(10)
      expect(draws()).toBe(1)
      expect({ width: drawing().width, transform: drawing().transform }).toEqual({ width: '1281px', transform: 'rotate(-30deg)' })
    })

    it('draws sharp after the settle pause while the fingers hold still, and goes on turning that drawing', async () => {
      const { wrapper, drawing } = await mountTwisting()
      await wrapper.setProps({ twist: 'turning' })
      await wrapper.setProps({ orientation: 30 })
      vi.advanceTimersByTime(SETTLE_MS + 10)
      // The pause hands the layers the view as it stands; their frame comes after.
      await nextTick()
      vi.advanceTimersByTime(10)
      expect(draws()).toBe(1)
      expect(drawing().width).toBe('1281px')

      await wrapper.setProps({ orientation: 40 })
      vi.advanceTimersByTime(10)
      expect(draws()).toBe(1)
      expect(drawing().transform).toMatch(/^matrix\(/)
    })

    it('eases onto the quarter turn as the twist settles', async () => {
      const { wrapper, drawing } = await mountTwisting()
      await wrapper.setProps({ twist: 'turning', orientation: 84 })
      await wrapper.setProps({ twist: 'settling', orientation: 90 })
      expect(drawing().transition).toContain('transform')
      expect(draws()).toBe(0)
    })
  })

  it('draws the Row progress marker on the overlay, over a pass with beads or none', async () => {
    const progress = 2
    const beads = { 0: { 0: '#e63746' }, 2: { 0: '#e63746', 1: '#e63746' } }

    // The second row woven holds no bead.
    await mountSurface(projectOf(20, 10, { beads, rowProgress: 1 }))
    const empty = context.named('stroke').filter((call) => call.strokeStyle === DEFAULT_THEME.marker)
    expect(empty).toHaveLength(2)

    context.calls.length = 0
    await mountSurface(projectOf(20, 10, { beads, rowProgress: progress }))
    // The outline's two `marker` lines, the case color between them (ticket 1516), over whatever else the overlay strokes.
    expect(context.named('stroke').filter((call) => call.strokeStyle === DEFAULT_THEME.marker)).toHaveLength(2)
  })

  describe('moving the canvas', () => {
    it('scrolls by the wheel, sideways with Shift on a vertical wheel', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10))
      const surface = wrapper.find('[data-testid="project-surface"]')

      surface.element.dispatchEvent(new WheelEvent('wheel', { deltaX: 3, deltaY: 40, bubbles: true, cancelable: true }))
      surface.element.dispatchEvent(new WheelEvent('wheel', { deltaX: 0, deltaY: 40, shiftKey: true, bubbles: true, cancelable: true }))

      expect(wrapper.emitted('scroll')).toEqual([[3, 40], [40, 0]])
    })

    it('says the canvas is being moved while the wheel scrolls it, and that it stopped once the wheel is quiet (ticket 415)', async () => {
      fakeTimers()
      const { wrapper } = await mountSurface(projectOf(20, 10))
      const surface = wrapper.find('[data-testid="project-surface"]')

      surface.element.dispatchEvent(new WheelEvent('wheel', { deltaY: 40, bubbles: true, cancelable: true }))
      surface.element.dispatchEvent(new WheelEvent('wheel', { deltaY: 40, bubbles: true, cancelable: true }))
      expect(wrapper.emitted('pressing')).toEqual([[true]])

      vi.advanceTimersByTime(200)
      expect(wrapper.emitted('pressing')).toEqual([[true], [false]])
    })

    it('captures the pointer of a press that starts a Selection, so its release is delivered (ticket 503)', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ selects: true }) })
      const surface = wrapper.find('[data-testid="project-surface"]')
      const capture = vi.fn()
      Object.assign(surface.element, { setPointerCapture: capture })

      await surface.trigger('pointerdown', { clientX: 50, clientY: 50, pointerType: 'mouse', pointerId: 4, button: 0, buttons: 1 })

      expect(capture).toHaveBeenCalledWith(4)
    })

    it('says the press is over when capture is lost or the window loses focus (ticket 503)', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ selects: true }) })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointerdown', { clientX: 50, clientY: 50, pointerType: 'mouse', pointerId: 4, button: 0, buttons: 1 })
      surface.element.dispatchEvent(Object.assign(new Event('lostpointercapture'), { pointerId: 4 }))
      await surface.trigger('pointerdown', { clientX: 50, clientY: 50, pointerType: 'mouse', pointerId: 4, button: 0, buttons: 1 })
      window.dispatchEvent(new Event('blur'))

      expect(wrapper.emitted('pressing')).toEqual([[true], [false], [true], [false]])
    })

    it('says the press is over when it ends anywhere in the window, even one that started off the beads (ticket 503)', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ selects: true }) })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointerdown', { clientX: -500, clientY: -500, pointerType: 'touch', pointerId: 7, button: 0, buttons: 1 })
      window.dispatchEvent(Object.assign(new Event('pointerup'), { pointerId: 7 }))

      expect(wrapper.emitted('pressing')).toEqual([[true], [false]])
    })

    it('keeps the browser from scrolling the page behind it', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10))
      const event = new WheelEvent('wheel', { deltaY: 40, cancelable: true, bubbles: true })

      wrapper.find('[data-testid="project-surface"]').element.dispatchEvent(event)

      expect(event.defaultPrevented).toBe(true)
    })

    it('zooms about the pointer on Ctrl + wheel or ⌘ + wheel, in for a wheel up', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10))
      const surface = wrapper.find('[data-testid="project-surface"]')

      surface.element.dispatchEvent(new WheelEvent('wheel', { deltaY: -10, ctrlKey: true, clientX: 120, clientY: 60, bubbles: true, cancelable: true }))
      surface.element.dispatchEvent(new WheelEvent('wheel', { deltaY: 10, metaKey: true, clientX: 120, clientY: 60, bubbles: true, cancelable: true }))

      const calls = wrapper.emitted('zoom-by') as [number, { x: number; y: number }][]
      expect(calls[0]![0]).toBeGreaterThan(1)
      expect(calls[1]![0]).toBeLessThan(1)
      expect(calls[0]![1]).toEqual({ x: 120, y: 60 })
      expect(wrapper.emitted('scroll')).toBeUndefined()
    })

    it('drags the canvas, and draws nothing, while moving (the Hand tool or Space)', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ moves: true }) })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointerdown', { clientX: 50, clientY: 50, button: 0, buttons: 1 })
      await surface.trigger('pointermove', { clientX: 70, clientY: 45, buttons: 1 })
      await surface.trigger('pointerup', { clientX: 70, clientY: 45 })
      await surface.trigger('pointermove', { clientX: 90, clientY: 45, buttons: 0 })

      expect(wrapper.emitted('pan')).toEqual([[20, -5]])
      expect(wrapper.emitted('cell-primary-down')).toBeUndefined()
      expect(wrapper.emitted('cell-hover')).toBeUndefined()
    })

    it('drags the canvas with the middle button on any tool', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10))
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointerdown', { clientX: 50, clientY: 50, button: 1, buttons: 4 })
      await surface.trigger('pointermove', { clientX: 40, clientY: 60, buttons: 4 })

      expect(wrapper.emitted('pan')).toEqual([[-10, 10]])
      expect(wrapper.emitted('cell-primary-down')).toBeUndefined()
    })

    /** The events that would change a bead or start a stroke, a Frame gesture or a Selection gesture. */
    const worked = (wrapper: { emitted: () => Record<string, unknown[]> }) =>
      Object.keys(wrapper.emitted()).filter((name) => /^(cell-primary|cells-)|^(frame|selection)-(press|drag|release|resume|cancel)$/.test(name))

    /** Each tool's capabilities, with a Selection for Select to grab: the right button must not take any of them up. */
    const RIGHT_BUTTON_TOOLS = [
      { tools: can({ tool: 'paint' }) },
      { tools: can({ tool: 'fill', nearestOnPress: true }) },
      { tools: can({ tool: 'hand', moves: true }) },
      { tools: can({ tool: 'select', selects: true, selectsAnywhere: true }), selection: { top: 0, left: 0, rows: 6, columns: 6 } },
      { tools: can({ settingFrame: true }) },
    ]

    it('moves the canvas with a right-button drag of 8 px or more under every tool, as the middle button does, and changes nothing (ticket 1074)', async () => {
      for (const props of RIGHT_BUTTON_TOOLS) {
        const project = projectOf(20, 10)
        const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, props)
        const surface = wrapper.find('[data-testid="project-surface"]')
        const start = surfaceView({ space: OPEN_SPACE, technique: canvasOf(project).technique, rotation: quarterTurnOf(project), zoom: 1, scroll: { x: 0, y: 0 } }).beadToPoint({ row: 1, column: 2 })

        await surface.trigger('pointerdown', { clientX: start.x, clientY: start.y, button: 2, buttons: 2 })
        await surface.trigger('pointermove', { clientX: start.x - 4, clientY: start.y + 4, buttons: 2 })
        // Short of 8 px the press still waits: nothing moves and the Selection bar stays.
        expect(wrapper.emitted('pan')).toBeUndefined()
        expect(wrapper.emitted('pressing')).toBeUndefined()
        expect(surface.classes()).not.toContain('project-surface--dragging')

        await surface.trigger('pointermove', { clientX: start.x - 10, clientY: start.y + 10, buttons: 2 })
        await surface.trigger('pointermove', { clientX: start.x - 12, clientY: start.y + 15, buttons: 2 })
        // The pan starts where the button went down, so the bead pressed stays under the pointer.
        expect(wrapper.emitted('pan')).toEqual([[-10, 10], [-2, 5]])
        expect(wrapper.emitted('pressing')).toEqual([[true]])
        expect(surface.classes()).toContain('project-surface--dragging')

        await surface.trigger('pointerup', { button: 2 })
        expect(wrapper.emitted('pressing')).toEqual([[true], [false]])
        expect(surface.classes()).not.toContain('project-surface--dragging')
        expect(worked(wrapper)).toEqual([])

        // The pan is over: the pointer moving on with no button moves nothing.
        await surface.trigger('pointermove', { clientX: start.x - 40, clientY: start.y + 40, buttons: 0 })
        expect(wrapper.emitted('pan')).toHaveLength(2)
        wrapper.unmount()
      }
    })

    it('asks for the Radial toolbox on a right click that lifts before it has moved 8 px, and does nothing else, under every tool (tickets 1074, 1064)', async () => {
      for (const props of RIGHT_BUTTON_TOOLS) {
        const project = projectOf(20, 10)
        const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, props)
        const surface = wrapper.find('[data-testid="project-surface"]')
        const start = surfaceView({ space: OPEN_SPACE, technique: canvasOf(project).technique, rotation: quarterTurnOf(project), zoom: 1, scroll: { x: 0, y: 0 } }).beadToPoint({ row: 1, column: 2 })

        await surface.trigger('pointerdown', { clientX: start.x, clientY: start.y, button: 2, buttons: 2 })
        await surface.trigger('pointermove', { clientX: start.x + 3, clientY: start.y + 3, buttons: 2 })
        await surface.trigger('pointerup', { button: 2 })
        // The click is over: a move far from it afterwards is a hover, not its drag.
        await surface.trigger('pointermove', { clientX: start.x + 30, clientY: start.y + 30, buttons: 0 })

        // Where the button went down, not where it lifted, and the bead position under that point.
        expect(wrapper.emitted('open-toolbox')).toEqual([[{ x: start.x, y: start.y }, { row: 1, column: 2, layer: FRAME_ID }]])
        expect(wrapper.emitted('pan')).toBeUndefined()
        expect(wrapper.emitted('pressing')).toBeUndefined()
        expect(worked(wrapper)).toEqual([])
        expect(surface.classes()).not.toContain('project-surface--dragging')
        wrapper.unmount()
      }
    })

    it('does not ask for the Radial toolbox after a right-button drag or a cancelled press (ticket 1064)', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ tool: 'paint' }) })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointerdown', { clientX: 50, clientY: 50, button: 2, buttons: 2 })
      await surface.trigger('pointercancel')
      await surface.trigger('pointerdown', { clientX: 50, clientY: 50, button: 2, buttons: 2 })
      await surface.trigger('pointermove', { clientX: 50, clientY: 70, buttons: 2 })
      await surface.trigger('pointerup', { button: 2 })
      // The press that was cancelled is over: a lift with no press before it asks for nothing either.
      await surface.trigger('pointerup', { button: 2 })

      expect(wrapper.emitted('open-toolbox')).toBeUndefined()
    })

    it('follows the same rule for a pen\'s barrel button, which reports the right button (ticket 1074)', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ tool: 'paint' }), inputMode: 'pen' })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointerdown', { ...PEN, clientX: 50, clientY: 50, button: 2, buttons: 2 })
      await surface.trigger('pointerup', { ...PEN, button: 2 })
      await surface.trigger('pointerdown', { ...PEN, clientX: 50, clientY: 50, button: 2, buttons: 2 })
      await surface.trigger('pointermove', { ...PEN, clientX: 50, clientY: 70, buttons: 2 })

      expect(wrapper.emitted('pan')).toEqual([[0, 20]])
      expect(worked(wrapper)).toEqual([])
    })

    it('shows an open hand while moving, closed while dragging', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ moves: true }) })
      const surface = wrapper.find('[data-testid="project-surface"]')
      expect(surface.classes()).toContain('project-surface--moving')

      await surface.trigger('pointerdown', { clientX: 5, clientY: 5, button: 0, buttons: 1 })
      expect(surface.classes()).toContain('project-surface--dragging')

      await surface.trigger('pointerup')
      expect(surface.classes()).not.toContain('project-surface--dragging')
    })
  })

  describe('a stroke lasts from press to release (ticket 504)', () => {
    const at = (project: Project, row: number, column: number) =>
      surfaceView({ space: OPEN_SPACE, technique: canvasOf(project).technique, rotation: quarterTurnOf(project), zoom: 1, scroll: { x: 0, y: 0 } }).beadToPoint({ row, column })

    it('paints every bead along a fast swipe, with no gaps', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project)
      const surface = wrapper.find('[data-testid="project-surface"]')
      const from = at(project, 2, 1)
      const to = at(project, 2, 8)

      await surface.trigger('pointerdown', { clientX: from.x, clientY: from.y, button: 0, buttons: 1 })
      await surface.trigger('pointermove', { clientX: to.x, clientY: to.y, buttons: 1 })

      // One move is one report of every bead it crossed (ticket 0674).
      const moves = wrapper.emitted('cells-primary-move') as [GridPosition[]][]
      expect(moves).toHaveLength(1)
      expect(moves[0][0].map(({ column }) => column)).toEqual([2, 3, 4, 5, 6, 7, 8])
    })

    it('ends at release', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project)
      const surface = wrapper.find('[data-testid="project-surface"]')
      const from = at(project, 2, 1)
      const to = at(project, 2, 4)

      await surface.trigger('pointerdown', { clientX: from.x, clientY: from.y, button: 0, buttons: 1 })
      await surface.trigger('pointerup')
      await surface.trigger('pointermove', { clientX: to.x, clientY: to.y, buttons: 1 })

      expect(wrapper.emitted('cell-primary-move')).toBeUndefined()
    })

    it('lands a Fill press off a bead on the nearest bead', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ nearestOnPress: true }) })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointerdown', { clientX: 990, clientY: 790, button: 0, buttons: 1 })

      expect(wrapper.emitted('cell-primary-down')).toHaveLength(1)
    })
  })

  describe('Select anywhere (ticket 505)', () => {
    it('starts a Selection from empty background and follows the drag to the nearest bead, off a bead or not', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ selects: true, selectsAnywhere: true }) })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointerdown', { clientX: 990, clientY: 790, button: 0, buttons: 1 })
      await surface.trigger('pointermove', { clientX: 1200, clientY: 900, buttons: 1 })

      expect(wrapper.emitted('cell-primary-down')).toHaveLength(1)
      expect(wrapper.emitted('cell-primary-move')).toHaveLength(1)
    })

    it('stops following once the button is released', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ selects: true, selectsAnywhere: true }) })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointerdown', { clientX: 990, clientY: 790, button: 0, buttons: 1 })
      await surface.trigger('pointerup')
      await surface.trigger('pointermove', { clientX: 1200, clientY: 900, buttons: 1 })

      expect(wrapper.emitted('cell-primary-move')).toBeUndefined()
    })

    it('scrolls the view toward the edge the drag touches and keeps growing the Selection with it (ticket 0660)', async () => {
      const runFrames = fakeFrames()
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ selects: true, selectsAnywhere: true }) })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointerdown', { clientX: 50, clientY: 50, button: 0, buttons: 1 })
      await surface.trigger('pointermove', { clientX: 999, clientY: 400, buttons: 1 })
      const moves = wrapper.emitted('cell-primary-move')!.length
      runFrames()
      await nextTick()

      const [dx, dy] = wrapper.emitted('carry')!.at(-1) as number[]
      expect(dx).toBeLessThan(0)
      expect(Math.abs(dy)).toBe(0)
      expect(wrapper.emitted('cell-primary-move')!.length).toBe(moves + 1)

      await surface.trigger('pointerup')
      runFrames()
      expect(wrapper.emitted('carry')).toHaveLength(1)
    })

    it('scrolls at full speed for a finger held at the very edge of the glass, which it cannot go past (ticket 0805)', async () => {
      const runFrames = fakeFrames()
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ selects: true, selectsAnywhere: true }) })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointerdown', { ...TOUCH, clientX: 50, clientY: 50, button: 0, buttons: 1 })
      await surface.trigger('pointermove', { ...TOUCH, clientX: 996, clientY: 400, buttons: 1 })
      runFrames()

      expect((wrapper.emitted('carry')!.at(-1) as number[])[0]).toBe(-16)
    })
  })

  describe('picking a color (ticket 403)', () => {
    const painted = (): Project => projectOf(20, 10, { beads: { 3: { 4: '#123456' } } })
    const at = (project: Project, row: number, column: number) =>
      surfaceView({ space: OPEN_SPACE, technique: canvasOf(project).technique, rotation: quarterTurnOf(project), zoom: 1, scroll: { x: 0, y: 0 } }).beadToPoint({ row, column })

    it('shows the eyedropper pointer, and the color under it in a chip over a painted bead only', async () => {
      const project = painted()
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ picking: true }) })
      const surface = wrapper.find('[data-testid="project-surface"]')
      expect(surface.attributes('style')).toContain('cursor: url(')
      expect(surface.classes()).toContain('project-surface--picking')

      const bead = at(project, 3, 4)
      await surface.trigger('pointermove', { clientX: bead.x, clientY: bead.y, pointerType: 'mouse', buttons: 0 })
      expect(wrapper.find('[data-testid="pick-chip"]').text()).toBe('#123456')

      const empty = at(project, 6, 6)
      await surface.trigger('pointermove', { clientX: empty.x, clientY: empty.y, pointerType: 'mouse', buttons: 0 })
      expect(wrapper.find('[data-testid="pick-chip"]').exists()).toBe(false)
    })

    it("names a bead of a coded Palette color by its code, as the Palette does, and only a plain color by its hex", async () => {
      const coded = projectPalette(projectOf(20, 10)).colors.find((color) => color.code)!
      const project = projectOf(20, 10, { beads: { 3: { 4: coded.hex }, 5: { 5: '#123456' } } })
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ picking: true }) })
      const surface = wrapper.find('[data-testid="project-surface"]')

      const bead = at(project, 3, 4)
      await surface.trigger('pointermove', { clientX: bead.x, clientY: bead.y, pointerType: 'mouse', buttons: 0 })
      // Mounted alone there is no Bead catalog to name its color from, so the code stands alone.
      expect(wrapper.find('[data-testid="pick-chip"]').text()).toBe(coded.code)

      const plain = at(project, 5, 5)
      await surface.trigger('pointermove', { clientX: plain.x, clientY: plain.y, pointerType: 'mouse', buttons: 0 })
      expect(wrapper.find('[data-testid="pick-chip"]').text()).toBe('#123456')
    })

    it('flips to the left of the tip by its own width, so a long name is not cut off at the edge', async () => {
      const project = projectOf(48, 10, { beads: { 3: { 40: '#123456' } } })
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ picking: true }) })
      const bead = at(project, 3, 40)
      expect(bead.x).toBeLessThan(VIEWPORT.width - 110)
      expect(bead.x).toBeGreaterThan(VIEWPORT.width - 250)
      // jsdom lays nothing out: the chip says how wide it is drawn.
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
        return this.dataset.testid === 'pick-chip' ? 240 : 0
      })

      await wrapper.find('[data-testid="project-surface"]').trigger('pointermove', { clientX: bead.x, clientY: bead.y, pointerType: 'mouse', buttons: 0 })
      await nextTick()

      expect(wrapper.find('[data-testid="pick-chip"]').classes()).toContain('project-surface__pick-chip--flip-x')
    })

    it("gives the code's color name too once it loads the Bead's catalog, as the Palette does", async () => {
      const project = projectOf(20, 10, { beads: { 3: { 4: '#123456' } } })
      const named = { ...project, palette: [...project.palette, addedColorId('#123456')], paletteCodes: { '#123456': { catalog: 'toho', code: '49' } } }
      const catalog: ColorCatalog = { id: 'toho', codes: [{ code: '49', family: ['Black'], finish: 'opaque', wording: 'Opaque', sizes: ['1.5mm'] }] }
      const beadColors = { catalog: ref(catalog), load: vi.fn() } as unknown as BeadColors
      const wrapper = mount(
        defineComponent({ setup: () => (provideBeadColors(beadColors), () => h(ProjectSurface, { project: named, zoom: 1, scroll: { x: 0, y: 0 }, tools: can({ picking: true }) })) }),
        { attachTo: document.body },
      )
      await nextTick()
      await nextTick()

      const bead = at(named, 3, 4)
      await wrapper.find('[data-testid="project-surface"]').trigger('pointermove', { clientX: bead.x, clientY: bead.y, pointerType: 'mouse', buttons: 0 })
      expect(wrapper.find('[data-testid="pick-chip"]').text()).toBe('49 Opaque Black')
      expect(beadColors.load).toHaveBeenCalled()
    })

    it('has no eyedropper and no chip when not picking', async () => {
      const project = painted()
      const { wrapper } = await mountSurface(project)
      const surface = wrapper.find('[data-testid="project-surface"]')
      const bead = at(project, 3, 4)
      await surface.trigger('pointermove', { clientX: bead.x, clientY: bead.y, pointerType: 'mouse', buttons: 0 })
      expect(surface.attributes('style') ?? '').not.toContain('cursor')
      expect(wrapper.find('[data-testid="pick-chip"]').exists()).toBe(false)
    })
  })

  describe('the pointer', () => {
    /** Where on the screen a bead's centre is, for a surface at the screen's corner, at a zoom and a scroll. */
    function centreOf(project: Project, row: number, column: number, zoom = 1, scroll = { x: 0, y: 0 }): { clientX: number; clientY: number } {
      const at = surfaceView({ space: OPEN_SPACE, technique: canvasOf(project).technique, rotation: quarterTurnOf(project), zoom, scroll }).beadToPoint({ row, column })
      return { clientX: at.x, clientY: at.y }
    }

    describe('finished rows (ticket 352)', () => {
      /** A red bead in the Frame's first row, another color in its last, so every row is woven, and the weaver on the
       * third. */
      function weaving(): Project {
        const project = projectOf(20, 10)
        const colored = (row: number) => (row === 0 ? '#e63746' : row === 9 ? '#2a6fdb' : null)
        const painted = withFrameGrid(project, frameGrid(project).map((cells, index) => cells.map((cell, at) => (at === 0 && colored(index) ? { color: colored(index) } : cell))))
        return withLayers(painted, { rowProgress: 2 })
      }
      inHighContrast()
      const redShown = () => context.named('fillRect').some((call) => call.fillStyle === '#e63746')
      const finishedCentre = (project: Project) => centreOf(project, placedOf(project).row, placedOf(project).column)

      it('draws them at normal color, and the current row unbrightened, while Row highlight is off, and dims again when it is on (ticket 474)', async () => {
        const project = weaving()
        const { wrapper } = await mountSurface(marksOff(project), 1, { x: 0, y: 0 })
        expect(redShown()).toBe(true)

        context.calls.length = 0
        await wrapper.setProps({ project })
        await nextTick()
        await nextTick()
        expect(redShown()).toBe(false)
      })

      it('ignores a press on a finished row while Row highlight is off, so turning it on again finds them dimmed (ticket 474)', async () => {
        const project = weaving()
        const { wrapper } = await mountSurface(marksOff(project), 1, { x: 0, y: 0 })
        await wrapper.find('[data-testid="project-surface"]').trigger('pointerdown', { ...finishedCentre(project), pointerType: 'mouse', button: 0, buttons: 1 })

        await wrapper.setProps({ project })
        await nextTick()
        await nextTick()
        context.calls.length = 0
        await wrapper.setProps({ project: { ...project } })
        expect(redShown()).toBe(false)
      })

      it('draws them at normal color while a mouse or a pen hovers a finished row, and dims them again when it leaves', async () => {
        const project = weaving()
        const { wrapper } = await mountSurface(project)
        const surface = wrapper.find('[data-testid="project-surface"]')

        context.calls.length = 0
        await surface.trigger('pointermove', { ...finishedCentre(project), pointerType: 'mouse', buttons: 0 })
        await nextTick()
        expect(redShown()).toBe(true)

        context.calls.length = 0
        await surface.trigger('pointerleave', { pointerType: 'mouse' })
        await nextTick()
        expect(redShown()).toBe(false)
      })

      /** Far enough along the finished row to be past the Frame's last column: Canvas, not a bead of the Frame. */
      const PAST_THE_FRAME = 40
      const moveTo = (surface: ReturnType<VueWrapper['find']>, at: { clientX: number; clientY: number }) =>
        surface.trigger('pointermove', { ...at, pointerType: 'mouse', buttons: 0 })

      it('keeps them dimmed while the pointer is on empty canvas or on a row still to weave, and dims them again when it moves off a finished row', async () => {
        const project = weaving()
        const { wrapper } = await mountSurface(project)
        const surface = wrapper.find('[data-testid="project-surface"]')
        const todo = centreOf(project, placedOf(project).row + 5, placedOf(project).column)

        context.calls.length = 0
        await moveTo(surface, centreOf(project, placedOf(project).row, placedOf(project).column + PAST_THE_FRAME))
        await nextTick()
        expect(redShown()).toBe(false)

        await moveTo(surface, todo)
        await nextTick()
        expect(redShown()).toBe(false)

        await moveTo(surface, finishedCentre(project))
        await nextTick()
        expect(redShown()).toBe(true)

        context.calls.length = 0
        await moveTo(surface, todo)
        await nextTick()
        expect(redShown()).toBe(false)
      })

      it('asks again what is under a pointer that has not moved when the weaver\'s row changes or the canvas scrolls', async () => {
        const project = weaving()
        const { wrapper } = await mountSurface(project)
        const surface = wrapper.find('[data-testid="project-surface"]')
        const onFirstRow = finishedCentre(project)

        await moveTo(surface, onFirstRow)
        await nextTick()
        expect(redShown()).toBe(true)

        // Undo to before the first row was finished: the same spot is now the current row, in its own color as ever.
        context.calls.length = 0
        await wrapper.setProps({ project: resetRowProgress(project, frameIdIn(project)) })
        await nextTick()
        await nextTick()
        expect(redShown()).toBe(true)

        // Finished again.
        context.calls.length = 0
        await wrapper.setProps({ project })
        await nextTick()
        await nextTick()
        expect(redShown()).toBe(true)

        // Scrolled so the pointer is over empty canvas, not the finished row.
        context.calls.length = 0
        await wrapper.setProps({ scroll: { x: 0, y: 2000 } })
        await nextTick()
        await nextTick()
        expect(redShown()).toBe(false)
      })

      it('leaves them as they are while the canvas is being dragged', async () => {
        const project = weaving()
        const { wrapper } = await mountSurface(project)
        const surface = wrapper.find('[data-testid="project-surface"]')

        await moveTo(surface, finishedCentre(project))
        await nextTick()
        expect(redShown()).toBe(true)

        context.calls.length = 0
        await surface.trigger('pointerdown', { clientX: 900, clientY: 700, pointerType: 'mouse', pointerId: 1, isPrimary: true, button: 1, buttons: 4 })
        await moveTo(surface, centreOf(project, placedOf(project).row + 5, placedOf(project).column))
        await nextTick()
        expect(context.named('fillRect').some((call) => call.fillStyle === fadeOver('#e63746', PROJECT_THEMES.contrast.canvas, 0.5))).toBe(false)
      })

      it('does not count a finger\'s touch as a hover', async () => {
        const { wrapper } = await mountSurface(weaving())
        const surface = wrapper.find('[data-testid="project-surface"]')

        context.calls.length = 0
        await surface.trigger('pointermove', { clientX: 900, clientY: 700, pointerType: 'touch', buttons: 0 })
        await nextTick()

        expect(redShown()).toBe(false)
      })

      it('toggles them between dimmed and normal with a press on a finished row, which stays until the next one', async () => {
        const project = weaving()
        const { wrapper } = await mountSurface(project)
        const surface = wrapper.find('[data-testid="project-surface"]')

        context.calls.length = 0
        await surface.trigger('pointerdown', { ...finishedCentre(project), pointerType: 'touch', pointerId: 1, isPrimary: true, button: 0, buttons: 1 })
        await nextTick()
        expect(redShown()).toBe(true)

        // The finger lifts and the toggle holds, hover or not.
        context.calls.length = 0
        await surface.trigger('pointerup', { pointerType: 'touch' })
        await surface.trigger('pointerleave', { pointerType: 'touch' })
        await nextTick()
        expect(wrapper.emitted('cell-primary-down')).toHaveLength(1)

        context.calls.length = 0
        await surface.trigger('pointerdown', { ...finishedCentre(project), pointerType: 'touch', pointerId: 1, isPrimary: true, button: 0, buttons: 1 })
        await nextTick()
        expect(redShown()).toBe(false)
      })

      it('leaves them alone for a press on a row still to weave', async () => {
        const project = weaving()
        const { wrapper } = await mountSurface(project)
        const surface = wrapper.find('[data-testid="project-surface"]')

        context.calls.length = 0
        await surface.trigger('pointerdown', { ...centreOf(project, placedOf(project).row + 5, placedOf(project).column), pointerType: 'touch', pointerId: 1, isPrimary: true, button: 0, buttons: 1 })
        await nextTick()

        expect(redShown()).toBe(false)
      })
    })

    it('moves the canvas with a finger or mouse, and draws with the pen, in Pen mode (ticket 325)', async () => {
      const project = projectOf(20, 10, { frame: undefined })
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { inputMode: 'pen' })
      const surface = wrapper.find('[data-testid="project-surface"]')

      for (const pointerType of ['touch', 'mouse']) {
        await surface.trigger('pointerdown', { clientX: 50, clientY: 50, pointerType, pointerId: 1, button: 0, buttons: 1 })
        await surface.trigger('pointermove', { clientX: 60, clientY: 50, pointerType, pointerId: 1, buttons: 1 })
        await surface.trigger('pointerup', { pointerType, pointerId: 1 })
      }
      expect(wrapper.emitted('pan')).toEqual([[10, 0], [10, 0]])
      expect(wrapper.emitted('cell-primary-down')).toBeUndefined()

      await surface.trigger('pointerdown', { ...centreOf(project, 0, 0), pointerType: 'pen', pointerId: 2, button: 0, buttons: 1 })
      expect(wrapper.emitted('cell-primary-down')).toEqual([[0, 0]])
      expect(wrapper.emitted('pan')).toHaveLength(2)
    })

    it('moves the canvas with the pen, and draws with a finger or mouse, in Mouse mode (ticket 325)', async () => {
      const project = projectOf(20, 10, { frame: undefined })
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { inputMode: 'mouse' })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointerdown', { clientX: 50, clientY: 50, pointerType: 'pen', pointerId: 1, button: 0, buttons: 1 })
      await surface.trigger('pointermove', { clientX: 50, clientY: 62, pointerType: 'pen', pointerId: 1, buttons: 1 })
      await surface.trigger('pointerup', { pointerType: 'pen', pointerId: 1 })
      expect(wrapper.emitted('pan')).toEqual([[0, 12]])
      expect(wrapper.emitted('cell-primary-down')).toBeUndefined()

      for (const pointerType of ['touch', 'mouse']) {
        await surface.trigger('pointerdown', { ...centreOf(project, 0, 0), pointerType, pointerId: 2, button: 0, buttons: 1 })
        await surface.trigger('pointerup', { pointerType, pointerId: 2 })
      }
      expect(wrapper.emitted('cell-primary-down')).toEqual([[0, 0], [0, 0]])
    })

    it('does not hover beads for the pointer that moves the canvas (ticket 325)', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { inputMode: 'pen' })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointermove', { ...centreOf(project, 0, 1), pointerType: 'mouse', buttons: 0 })
      expect(wrapper.emitted('cell-hover')).toBeUndefined()
      await surface.trigger('pointermove', { ...centreOf(project, 0, 2), pointerType: 'pen', buttons: 0 })
      expect(wrapper.emitted('cell-hover')).toEqual([[0, 2, FRAME_ID]])
    })

    it('draws with every pointer when no input mode is given', async () => {
      const project = projectOf(20, 10, { frame: undefined })
      const { wrapper } = await mountSurface(project)
      const surface = wrapper.find('[data-testid="project-surface"]')

      for (const pointerType of ['pen', 'touch', 'mouse']) {
        await surface.trigger('pointerdown', { ...centreOf(project, 0, 0), pointerType, pointerId: 1, button: 0, buttons: 1 })
        await surface.trigger('pointerup', { pointerType, pointerId: 1 })
      }
      expect(wrapper.emitted('cell-primary-down')).toHaveLength(3)
      expect(wrapper.emitted('pan')).toBeUndefined()
    })

    const events = (wrapper: Awaited<ReturnType<typeof mountSurface>>['wrapper']) =>
      wrapper.emitted() as Record<string, unknown[][]>
    /** Every bead the strokes crossed, as row and column, over all the moves reported. */
    const crossed = (wrapper: Awaited<ReturnType<typeof mountSurface>>['wrapper']) =>
      ((wrapper.emitted('cells-primary-move') ?? []) as [GridPosition[]][]).flatMap(([cells]) => cells.map(({ row, column }) => [row, column]))

    describe('over the Frame margin (ticket 276)', () => {
      const framed = () => projectOf(4, 4, { frame: { technique: 'loom' as const, row: 10, column: 10, rows: 4, columns: 4, beads: {} } })

      it('shows not-allowed over the margin for a tool that cannot place beads there, and the crosshair elsewhere', async () => {
        const project = framed()
        const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ blocksMargin: true }) })
        const surface = wrapper.find('[data-testid="project-surface"]')

        await surface.trigger('pointermove', centreOf(project, 8, 8))
        expect(surface.classes()).toContain('project-surface--refused')

        await surface.trigger('pointermove', centreOf(project, 2, 2))
        expect(surface.classes()).not.toContain('project-surface--refused')
      })

      it('draws no dashed outline at rest, where the sheet\'s own edge marks the margin, and flashes it on a refused press (ticket 0656)', async () => {
        const project = framed()
        const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ blocksMargin: true }) })
        const dashed = () => context.named('setLineDash').some(({ args }) => (args[0] as number[]).length > 0)
        await nextTick()
        expect(dashed()).toBe(false)

        await wrapper.find('[data-testid="project-surface"]').trigger('pointerdown', { ...centreOf(project, 8, 8), button: 0, buttons: 1 })
        await vi.waitFor(() => expect(dashed()).toBe(true))
      })

      it('refuses a press whose pasted block would land a bead in the margin, though the press itself is clear of it (ticket 0675)', async () => {
        const project = framed()
        const previewStamp = { colors: [['#e63746', '#e63746', '#e63746']], top: 8, left: 6, rows: 1, columns: 3, lands: () => true }
        const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ blocksMargin: true }), previewStamp })
        const dashed = () => context.named('setLineDash').some(({ args }) => (args[0] as number[]).length > 0)

        await wrapper.find('[data-testid="project-surface"]').trigger('pointerdown', { ...centreOf(project, 2, 2), button: 0, buttons: 1 })
        await vi.waitFor(() => expect(dashed()).toBe(true))
      })

      it('refuses a press on a row marked done without the margin\'s outline: the not-allowed pointer says it (ticket 1264)', async () => {
        const project = withLayers(framed(), { rowProgress: 2 })
        const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ blocksMargin: true }) })
        const surface = wrapper.find('[data-testid="project-surface"]')
        const dashed = () => context.named('setLineDash').some(({ args }) => (args[0] as number[]).length > 0)

        fakeTimers()
        await surface.trigger('pointerdown', { ...centreOf(project, 10, 10), button: 0, buttons: 1 })
        // Past the margin cue's fade-in, which draws frame by frame.
        await vi.advanceTimersByTimeAsync(500)

        expect(surface.classes()).toContain('project-surface--refused')
        expect(dashed()).toBe(false)
      })

      it('takes the Select tool\'s press on a Looped fringe\'s loops as on its top, each by its own cells (ticket 1437)', async () => {
        const open = withFrameSheet(projectOf(60, 60, {}, 'brick'), undefined, { frame: FRAME_ID })
        const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 6, topRows: 6, fringeStyle: 'looped' }, centre: { row: 15, column: 12 } } }, FRAME_ID)
        if (placed.kind !== 'changed') throw new Error('expected a Fringe earring')
        const { wrapper } = await mountSurface(placed.project, 1, { x: 0, y: 0 }, { tools: can({ tool: 'select', selects: true, selectsAnywhere: true }) })
        const surface = wrapper.find('[data-testid="project-surface"]')
        // Down its middle line: a bead's middle in from its rectangle's bottom edge, on the outermost loop, and from its top.
        const { box } = (wrapper.emitted('frame-anchor')!.at(-1) as [{ box: { left: number; top: number; width: number; height: number } }])[0]
        const press = async (y: number) => {
          const x = box.left + box.width / 2
          await surface.trigger('pointermove', { clientX: x, clientY: y })
          const refused = surface.classes().includes('project-surface--refused')
          await surface.trigger('pointerdown', { clientX: x, clientY: y, button: 0, buttons: 1 })
          await surface.trigger('pointerup')
          return refused
        }

        expect([await press(box.top + box.height - 17), await press(box.top + 40)]).toEqual([false, false])
        // The second section is the loops', the first the top's.
        const sections = wrapper.emitted<[number, number, string]>('cell-primary-down')!.map(([, column]) => Math.round(column / 10_000))
        expect(sections).toEqual([2, 1])
      })

      it('takes no press on the expanded Frame\'s paper, which hides the Canvas round it (tickets 1194, 1260)', async () => {
        const project = framed()
        const none = { top: 0, right: 0, bottom: 0, left: 0 }
        const expanded = { compact: false, chrome: none, round: none, numbers: { left: 0, top: 0 }, fontPx: 11 }
        const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can(), expanded })
        // Row 2, column 2 is well outside the 4-position margin round the Frame at rows and columns 10 to 13.
        await wrapper.find('[data-testid="project-surface"]').trigger('pointerdown', { ...centreOf(project, 2, 2), button: 0, buttons: 1 })
        expect(wrapper.emitted('cell-primary-down')).toBeUndefined()
      })

      it.each([
        ['on the rails and the Tool pill\'s place', { top: 0, right: 0, bottom: 0, left: 900 }],
        ['under Row progress and the rails round the rows', { top: 700, right: 0, bottom: 0, left: 0 }],
      ])('reaches no bead hidden %s, with any tool (ticket 1259)', async (_where, chrome) => {
        const project = framed()
        const expanded = { compact: false, chrome, round: chrome, numbers: { left: 0, top: 0 }, fontPx: 11 }
        const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ nearestOnPress: true }), expanded })
        const surface = wrapper.find('[data-testid="project-surface"]')
        // A bead of the Frame, which the paper lies over.
        await surface.trigger('pointerdown', { ...centreOf(project, 11, 11), button: 0, buttons: 1 })
        await surface.trigger('pointermove', { ...centreOf(project, 12, 12), buttons: 1 })
        expect(wrapper.emitted('cell-primary-down')).toBeUndefined()
        expect(wrapper.emitted('cell-hover')).toBeUndefined()
      })

      it('reaches no bead under the paper of the numbers held at the window\'s top, by a press or a stroke run into it (ticket 1259)', async () => {
        const project = framed()
        // The window starts just over the first row's middle, so the column numbers are held there, over that row.
        const chrome = { top: centreOf(project, 10, 11).clientY - 5, right: 0, bottom: 0, left: 0 }
        const expanded = { compact: false, chrome, round: chrome, numbers: { left: 0, top: 0 }, fontPx: 11 }
        const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can(), expanded })
        const surface = wrapper.find('[data-testid="project-surface"]')

        await surface.trigger('pointerdown', { ...centreOf(project, 10, 11), button: 0, buttons: 1 })
        expect(wrapper.emitted('cell-primary-down')).toBeUndefined()

        await surface.trigger('pointerdown', { ...centreOf(project, 13, 11), button: 0, buttons: 1 })
        await surface.trigger('pointermove', { ...centreOf(project, 10, 11), buttons: 1 })
        const crossed = (wrapper.emitted('cells-primary-move') ?? []).flatMap(([cells]) => cells as GridPosition[])
        expect(crossed.length).toBeGreaterThan(0)
        expect(crossed.map(({ row }) => row)).not.toContain(0)
      })

      it('keeps its own cursor for Erase, which still works there', async () => {
        const project = framed()
        const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can() })
        const surface = wrapper.find('[data-testid="project-surface"]')

        await surface.trigger('pointermove', centreOf(project, 8, 8))

        expect(surface.classes()).not.toContain('project-surface--refused')
      })
    })

    it('shows the not-allowed pointer for a moment after Fill reach refused a press, in place of the tool\'s (ticket 0715)', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: toolCapabilities('fill'), fillRefusals: 0 })
      const surface = wrapper.find('[data-testid="project-surface"]')
      fakeTimers()
      await wrapper.setProps({ fillRefusals: 1 })
      expect(surface.classes()).toContain('project-surface--refused')

      vi.advanceTimersByTime(1000)
      await nextTick()
      expect(surface.classes()).not.toContain('project-surface--refused')
    })

    it('says which bead a press landed on, hovering it first as its own pointerenter did', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project)

      await wrapper.find('[data-testid="project-surface"]').trigger('pointerdown', { ...centreOf(project, 3, 5), button: 0, buttons: 1 })

      expect(events(wrapper)['cell-hover']).toEqual([[3, 5, FRAME_ID]])
      expect(events(wrapper)['cell-primary-down']).toEqual([[3, 5, FRAME_ID]])
    })

    it('names the layer of a press where the Frame draws shorter than the rows it names (ADR 0066)', async () => {
      // 48 rows of a Bead three quarters the Canvas's size cover 36 Canvas rows: Frame row 38 and the Canvas's row 38 share no position
      // but the number. The Frame lies with its first bead on the Canvas's first position.
      const bare = projectOf(11, 48, { frame: undefined })
      const centre = canvasRectCentre(bare, { row: 0, column: 0, rows: 36, columns: 8.25 })
      const project = withLayer(withLayers(bare, { frame: { technique: 'loom', centre, rows: 48, columns: 11, beads: {} } }), FRAME_ID, { bead: scaledBead(findBead('toho-cube-1.5mm')!, 0.75) })
      const { wrapper } = await mountSurface(project)
      const onScreen = (position: GridPosition) => (wrapper.vm as unknown as { beadOnScreen: (at: GridPosition) => { x: number; y: number } }).beadOnScreen(position)
      const surface = wrapper.find('[data-testid="project-surface"]')
      const press = (at: { x: number; y: number }) => surface.trigger('pointerdown', { clientX: at.x, clientY: at.y, button: 0, buttons: 1 })

      await press(onScreen({ row: 38, column: 3, layer: FRAME_ID }))
      await surface.trigger('pointerup', { button: 0 })
      // Past the Frame's margin (it reaches Canvas row 40), the Canvas's own position.
      await press(onScreen({ row: 44, column: 3, layer: 'canvas' }))

      expect(events(wrapper)['cell-primary-down']).toEqual([[38, 3, FRAME_ID], [44, 3]])
    })

    it('does not hover again for a press on the bead the pointer was already over', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project)
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointermove', { ...centreOf(project, 3, 5), buttons: 0 })
      await surface.trigger('pointerdown', { ...centreOf(project, 3, 5), button: 0, buttons: 1 })

      expect(events(wrapper)['cell-hover']).toEqual([[3, 5, FRAME_ID]])
    })

    it('ignores a press with the middle button', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project)

      await wrapper.find('[data-testid="project-surface"]').trigger('pointerdown', { ...centreOf(project, 1, 2), button: 1, buttons: 4 })

      expect(events(wrapper)['cell-primary-down']).toBeUndefined()
    })

    it('hovers each bead it moves onto, once', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project)
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointermove', { ...centreOf(project, 0, 0), buttons: 0 })
      await surface.trigger('pointermove', { clientX: centreOf(project, 0, 0).clientX + 3, clientY: centreOf(project, 0, 0).clientY, buttons: 0 })
      await surface.trigger('pointermove', { ...centreOf(project, 0, 1), buttons: 0 })
      await surface.trigger('pointermove', { ...centreOf(project, 0, 2), buttons: 0 })

      expect(events(wrapper)['cell-hover']).toEqual([[0, 0, FRAME_ID], [0, 1, FRAME_ID], [0, 2, FRAME_ID]])
      expect(events(wrapper)['cell-primary-move']).toBeUndefined()
    })

    it('drags a touch or pen stroke across beads the same way a held mouse button does (ticket 60)', async () => {
      const project = projectOf(20, 10, { frame: undefined })
      const { wrapper } = await mountSurface(project)
      const surface = wrapper.find('[data-testid="project-surface"]')

      for (const pointerType of ['touch', 'pen']) {
        await surface.trigger('pointerdown', { ...centreOf(project, 0, 0), pointerType, pointerId: 1, button: 0, buttons: 1 })
        await surface.trigger('pointermove', { ...centreOf(project, 0, 1), pointerType, pointerId: 1, buttons: 1 })
        await surface.trigger('pointermove', { ...centreOf(project, 0, 2), pointerType, pointerId: 1, buttons: 1 })
        await surface.trigger('pointerleave')
      }

      expect(events(wrapper)['cell-primary-down']).toEqual([[0, 0], [0, 0]])
      expect(crossed(wrapper)).toEqual([[0, 1], [0, 2], [0, 1], [0, 2]])
    })

    it('never hovers for a finger touch (ticket 166: no hover paint preview on a coarse pointer), but still hovers for a Pencil', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project)
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointerdown', { ...centreOf(project, 0, 0), pointerType: 'touch', pointerId: 1, button: 0, buttons: 1 })
      await surface.trigger('pointermove', { ...centreOf(project, 0, 1), pointerType: 'touch', pointerId: 1, buttons: 1 })
      expect(events(wrapper)['cell-hover']).toBeUndefined()

      await surface.trigger('pointerdown', { ...centreOf(project, 1, 0), pointerType: 'pen', pointerId: 2, button: 0, buttons: 1 })
      expect(events(wrapper)['cell-hover']).toEqual([[1, 0, FRAME_ID]])
    })

    it('finds a bead anywhere on the Canvas: far from the first bead, and at negative positions', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project, 1, { x: -2000, y: -2000 })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointerdown', { ...centreOf(project, -40, -25, 1, { x: -2000, y: -2000 }), button: 0, buttons: 1 })
      await surface.trigger('pointermove', { ...centreOf(project, 400, 9000, 1, { x: -2000, y: -2000 }), buttons: 1 })

      expect(events(wrapper)['cell-primary-down']).toEqual([[-40, -25]])
      expect(crossed(wrapper).at(-1)).toEqual([400, 9000])
    })

    it('says the hover is over when the pointer leaves', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project)
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointermove', { ...centreOf(project, 0, 0), buttons: 0 })
      await surface.trigger('pointerleave')
      await surface.trigger('pointermove', { ...centreOf(project, 0, 0), buttons: 0 })

      expect(events(wrapper)['hover-end']).toHaveLength(1)
      // Back over the same bead after leaving: a fresh hover.
      expect(events(wrapper)['cell-hover']).toEqual([[0, 0, FRAME_ID], [0, 0, FRAME_ID]])
    })

    it('works out the bead at any zoom, on peyote\'s and brick stitch\'s shifted rows', async () => {
      for (const technique of ['peyote', 'brick'] as const) {
        const project = projectOf(20, 10, {}, technique)
        const { wrapper } = await mountSurface(project, 2)

        await wrapper.find('[data-testid="project-surface"]').trigger('pointerdown', { ...centreOf(project, 5, 7, 2), button: 0, buttons: 1 })

        expect(events(wrapper)['cell-primary-down']).toEqual([[5, 7, FRAME_ID]])
      }
    })

    it('works out the bead of a rotated Project', async () => {
      const project = projectOf(20, 10, { orientation: 90 })
      const { wrapper } = await mountSurface(project)

      await wrapper.find('[data-testid="project-surface"]').trigger('pointerdown', { ...centreOf(project, 2, 15), button: 0, buttons: 1 })

      expect(events(wrapper)['cell-primary-down']).toEqual([[2, 15, FRAME_ID]])
    })

    it('works out the bead of a Canvas twisted off a quarter turn, the picture turned about the middle of the screen (ticket 0672)', async () => {
      for (const [rotation, quarter, row, column] of [[30, 0, 2, 15], [125, 90, 7, 3], [320, 0, 9, 19]] as const) {
        const project = projectOf(20, 10, { orientation: rotation })
        const { wrapper } = await mountSurface(project, 1, { x: -300, y: -200 })
        // Where the bead is at the quarter turn, turned the rest about the middle (500, 400) of the 1000 × 800 surface.
        const upright = surfaceView({ space: OPEN_SPACE, technique: 'loom', rotation: quarter, zoom: 1, scroll: { x: -300, y: -200 } }).beadToPoint({ row, column })
        const radians = ((rotation - quarter) * Math.PI) / 180
        const [dx, dy] = [upright.x - 500, upright.y - 400]
        const clientX = 500 + dx * Math.cos(radians) - dy * Math.sin(radians)
        const clientY = 400 + dx * Math.sin(radians) + dy * Math.cos(radians)

        await wrapper.find('[data-testid="project-surface"]').trigger('pointerdown', { clientX, clientY, button: 0, buttons: 1 })

        expect(events(wrapper)['cell-primary-down']).toEqual([[row, column, FRAME_ID]])
        wrapper.unmount()
      }
    })

    it('does not open the browser\'s menu on a right press, after a click or a drag', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10))
      const surface = wrapper.find('[data-testid="project-surface"]')
      const menuStaysShut = () => {
        const event = new Event('contextmenu', { cancelable: true, bubbles: true })
        surface.element.dispatchEvent(event)
        return event.defaultPrevented
      }

      await surface.trigger('pointerdown', { clientX: 50, clientY: 50, button: 2, buttons: 2 })
      expect(menuStaysShut()).toBe(true)
      await surface.trigger('pointerup', { button: 2 })
      expect(menuStaysShut()).toBe(true)

      await surface.trigger('pointerdown', { clientX: 50, clientY: 50, button: 2, buttons: 2 })
      await surface.trigger('pointermove', { clientX: 80, clientY: 50, buttons: 2 })
      await surface.trigger('pointerup', { button: 2 })
      expect(menuStaysShut()).toBe(true)
    })

    it('hides the OS pointer over a bead, and shows the ordinary cursor elsewhere', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project)
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointermove', { ...centreOf(project, 0, 0), buttons: 0 })
      expect(surface.classes()).toContain('project-surface--over-bead')

      await surface.trigger('pointerleave')
      expect(surface.classes()).not.toContain('project-surface--over-bead')
    })
  })

  describe('the Tool pointer (ticket 542)', () => {
    const styleOf = (wrapper: Awaited<ReturnType<typeof mountSurface>>['wrapper']) => wrapper.find('[data-testid="project-surface"]').attributes('style') ?? ''
    const decoded = (style: string) => decodeURIComponent(style)

    it('is the tool\'s cursor, with the chosen colour in the bead of Paint and Fill', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ tool: 'paint' }), previewColor: '#e63746' })
      expect(decoded(styleOf(wrapper))).toContain('fill="#e63746"')

      await wrapper.setProps({ tools: can({ tool: 'select' }) })
      expect(styleOf(wrapper)).toMatch(/ 4 3, default/)
    })

    it('takes the place of the bead-shaped pointer: the OS pointer stays, nothing is drawn for the marker', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ tool: 'paint' }), previewColor: '#e63746' })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointermove', { clientX: 105, clientY: 47, buttons: 0, pointerType: 'mouse' })

      expect(surface.classes()).not.toContain('project-surface--over-bead')
      expect(context.named('fillRect').filter((call) => call.globalAlpha === 0.6 && call.args[2] === 17)).toHaveLength(0)
    })

    it('gives way to the system\'s grab while Space is held, and to the eyedropper', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ tool: 'paint' }), previewColor: '#e63746' })

      await wrapper.setProps({ tools: can({ tool: 'paint', markerHidden: true }) })
      expect(styleOf(wrapper)).toBe('')

      await wrapper.setProps({ tools: can({ tool: 'paint', picking: true }) })
      expect(decoded(styleOf(wrapper))).not.toContain('fill="#e63746"')
      expect(styleOf(wrapper)).toContain('cursor: url(')
    })

    it('closes the Hand while it pans, but a drag by another button keeps the system\'s grabbing', async () => {
      const project = projectOf(20, 10)
      const hand = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ tool: 'hand', moves: true }) })
      const handSurface = hand.wrapper.find('[data-testid="project-surface"]')
      expect(styleOf(hand.wrapper)).toMatch(/ 11 12, grab/)
      await handSurface.trigger('pointerdown', { clientX: 105, clientY: 47, button: 0, buttons: 1, pointerId: 1 })
      expect(styleOf(hand.wrapper)).toMatch(/ 11 12, grabbing/)

      const paint = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ tool: 'paint' }) })
      const paintSurface = paint.wrapper.find('[data-testid="project-surface"]')
      await paintSurface.trigger('pointerdown', { clientX: 105, clientY: 47, button: 1, buttons: 4, pointerId: 1 })
      expect(paintSurface.classes()).toContain('project-surface--dragging')
      expect(styleOf(paint.wrapper)).toBe('')
    })
  })

  describe('the Tool pointer for a hovering Pencil (ticket 546)', () => {
    const hover = { clientX: 105, clientY: 47, buttons: 0 }
    const surfaceOf = (wrapper: Awaited<ReturnType<typeof mountSurface>>['wrapper']) => wrapper.find('[data-testid="project-surface"]')
    const drawn = (wrapper: Awaited<ReturnType<typeof mountSurface>>['wrapper']) => wrapper.find('[data-testid="pen-pointer"]')
    const svgOf = (src: string) => decodeURIComponent(src)

    it('draws the tool\'s pointer at the Pencil, in the chosen colour, its hot spot on the tip', async () => {
      // Each tool's hot spot is toolCursors' to say; Paint's is 5, 19.
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ tool: 'paint' }), previewColor: '#e63746', inputMode: 'pen' })
      await surfaceOf(wrapper).trigger('pointermove', { ...hover, pointerType: 'pen' })

      const pointer = drawn(wrapper)
      expect(pointer.attributes('style')).toContain(`left: ${105 - 5 - 2}px`)
      expect(pointer.attributes('style')).toContain(`top: ${47 - 19 - 2}px`)
      expect(svgOf(pointer.attributes('src')!)).toContain('fill="#e63746"')
    })

    it('is hidden while the Pencil touches, and back when it hovers again', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ tool: 'paint' }), inputMode: 'pen' })
      const surface = surfaceOf(wrapper)
      await surface.trigger('pointermove', { ...hover, pointerType: 'pen' })
      expect(drawn(wrapper).exists()).toBe(true)

      await surface.trigger('pointerdown', { ...hover, pointerType: 'pen', pointerId: 2, button: 0, buttons: 1 })
      expect(drawn(wrapper).exists()).toBe(false)
      await surface.trigger('pointermove', { ...hover, pointerType: 'pen', pointerId: 2, buttons: 1 })
      expect(drawn(wrapper).exists()).toBe(false)

      await surface.trigger('pointerup', { pointerType: 'pen', pointerId: 2 })
      await surface.trigger('pointermove', { ...hover, pointerType: 'pen' })
      expect(drawn(wrapper).exists()).toBe(true)
    })

    it('is dropped when the Pencil lifts away or is cancelled, and when it leaves the board', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ tool: 'paint' }), inputMode: 'pen' })
      const surface = surfaceOf(wrapper)
      for (const end of ['pointercancel', 'pointerleave']) {
        await surface.trigger('pointermove', { ...hover, pointerType: 'pen' })
        expect(drawn(wrapper).exists()).toBe(true)
        await surface.trigger(end, { pointerType: 'pen' })
        expect(drawn(wrapper).exists(), end).toBe(false)
      }
    })

    it('shows the Hand\'s open hand for a Pencil that moves the canvas in Mouse mode', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ tool: 'paint' }), previewColor: '#e63746', inputMode: 'mouse' })
      await surfaceOf(wrapper).trigger('pointermove', { ...hover, pointerType: 'pen' })

      const pointer = drawn(wrapper)
      expect(pointer.attributes('style')).toContain(`left: ${105 - 11 - 2}px`)
      expect(svgOf(pointer.attributes('src')!)).not.toContain('#e63746')
    })

    it('shows the eyedropper while picking, with its tip as the hot spot', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ tool: 'paint', picking: true }), inputMode: 'pen' })
      await surfaceOf(wrapper).trigger('pointermove', { ...hover, pointerType: 'pen' })

      expect(drawn(wrapper).attributes('style')).toContain(`left: ${105 - 6 - 2}px`)
      expect(drawn(wrapper).attributes('style')).toContain(`top: ${47 - 25 - 2}px`)
    })

    it('shows nothing over the Frame\'s margin, in Set Frame, or while Space holds the pointer back', async () => {
      const project = projectOf(4, 4, { frame: { technique: 'loom' as const, row: 10, column: 10, rows: 4, columns: 4, beads: {} } })
      const at = surfaceView({ space: OPEN_SPACE, technique: canvasOf(project).technique, rotation: quarterTurnOf(project), zoom: 1, scroll: { x: 0, y: 0 } }).beadToPoint({ row: 12, column: 12 })
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ tool: 'paint', blocksMargin: true }), inputMode: 'pen' })
      await surfaceOf(wrapper).trigger('pointermove', { clientX: at.x, clientY: at.y, buttons: 0, pointerType: 'pen' })
      expect(drawn(wrapper).exists()).toBe(true)

      // Row 15 is in the margin, 2 beads below the Frame's last row.
      const inMargin = surfaceView({ space: OPEN_SPACE, technique: canvasOf(project).technique, rotation: quarterTurnOf(project), zoom: 1, scroll: { x: 0, y: 0 } }).beadToPoint({ row: 15, column: 12 })
      await surfaceOf(wrapper).trigger('pointermove', { clientX: inMargin.x, clientY: inMargin.y, buttons: 0, pointerType: 'pen' })
      expect(drawn(wrapper).exists()).toBe(false)
      await surfaceOf(wrapper).trigger('pointermove', { clientX: at.x, clientY: at.y, buttons: 0, pointerType: 'pen' })
      expect(drawn(wrapper).exists()).toBe(true)

      // Also where the canvas moves the margin under a still pencil.
      await wrapper.setProps({ scroll: { x: 0, y: 40 } })
      expect(drawn(wrapper).exists()).toBe(false)
      await wrapper.setProps({ scroll: { x: 0, y: 0 } })
      expect(drawn(wrapper).exists()).toBe(true)

      await wrapper.setProps({ tools: can({ tool: 'paint', blocksMargin: true, settingFrame: true }) })
      expect(drawn(wrapper).exists()).toBe(false)
      await wrapper.setProps({ tools: can({ tool: 'paint', blocksMargin: true, markerHidden: true }) })
      expect(drawn(wrapper).exists()).toBe(false)
    })

    it('shows nothing for a mouse, a trackpad or a finger', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ tool: 'paint' }), inputMode: 'pen' })
      for (const pointerType of ['mouse', 'touch']) {
        await surfaceOf(wrapper).trigger('pointermove', { ...hover, pointerType })
        expect(drawn(wrapper).exists(), pointerType).toBe(false)
      }
    })
  })

  describe('the bead-shaped pointer (ticket 353)', () => {
    /** The marker's fill: the only translucent fillRect of 90% of a 20px bead less 1px at zoom 1. */
    const marker = () => context.named('fillRect').filter((call) => call.globalAlpha === 0.6 && call.args[2] === 17)

    it('follows a mouse centred on the pointer, and a hovering pen up and left of its tip, in the chosen color', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { previewColor: '#e63746' })
      const surface = wrapper.find('[data-testid="project-surface"]')

      for (const [pointerType, offset] of [['mouse', 0], ['pen', 18]] as const) {
        context.calls.length = 0
        await surface.trigger('pointermove', { clientX: 105, clientY: 47, pointerType, buttons: 0 })
        await vi.waitFor(() => expect(marker().map((call) => [call.fillStyle, call.args[0], call.args[1]])).toEqual([['#e63746', 96.5 - offset, 38.5 - offset]]))
      }
    })

    it('stands a hovering pen\'s marker up and right of the tip for a left hand', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { previewColor: '#e63746', handedness: 'left' })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointermove', { clientX: 105, clientY: 47, pointerType: 'pen', buttons: 0 })
      await vi.waitFor(() => expect(marker().map((call) => [call.args[0], call.args[1]])).toEqual([[96.5 + 18, 38.5 - 18]]))
    })

    it('is gone when the pen lifts away, and a finger shows none', async () => {
      const project = projectOf(20, 10)
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { previewColor: '#e63746' })
      const surface = wrapper.find('[data-testid="project-surface"]')

      await surface.trigger('pointermove', { clientX: 105, clientY: 47, pointerType: 'pen', buttons: 0 })
      await vi.waitFor(() => expect(marker()).toHaveLength(1))
      context.calls.length = 0
      await surface.trigger('pointerleave', { pointerType: 'pen' })
      await vi.waitFor(() => expect(context.named('clearRect')).toHaveLength(SURFACES))
      expect(marker()).toHaveLength(0)

      context.calls.length = 0
      await surface.trigger('pointermove', { clientX: 105, clientY: 47, pointerType: 'touch', buttons: 1 })
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(marker()).toHaveLength(0)
    })
  })

  describe('the bead-shaped pointer, in the cases that hold it back (ticket 353)', () => {
    const marker = () => context.named('fillRect').filter((call) => call.globalAlpha === 0.6 && call.args[2] === 17)
    const hover = { clientX: 105, clientY: 47, buttons: 0 }
    const surfaceOf = (wrapper: Awaited<ReturnType<typeof mountSurface>>['wrapper']) => wrapper.find('[data-testid="project-surface"]')

    it('goes while Space is held, and comes back when it is let go', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { previewColor: '#e63746' })
      await surfaceOf(wrapper).trigger('pointermove', { ...hover, pointerType: 'mouse' })
      await vi.waitFor(() => expect(marker()).toHaveLength(1))

      context.calls.length = 0
      await wrapper.setProps({ tools: can({ markerHidden: true }) })
      await vi.waitFor(() => expect(context.named('clearRect')).toHaveLength(SURFACES))
      expect(marker()).toHaveLength(0)

      context.calls.length = 0
      await wrapper.setProps({ tools: can() })
      await vi.waitFor(() => expect(marker()).toHaveLength(1))
    })

    it('belongs to the pointer that draws in the input mode: the mouse in Mouse mode, the pen in Pen mode', async () => {
      for (const [inputMode, draws, moves] of [['mouse', 'mouse', 'pen'], ['pen', 'pen', 'mouse']] as const) {
        const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { previewColor: '#e63746', inputMode })
        const surface = surfaceOf(wrapper)

        context.calls.length = 0
        await surface.trigger('pointermove', { ...hover, pointerType: draws })
        await vi.waitFor(() => expect(marker()).toHaveLength(1))

        await surface.trigger('pointerleave', { pointerType: draws })
        context.calls.length = 0
        await surface.trigger('pointermove', { ...hover, pointerType: moves })
        await new Promise((resolve) => setTimeout(resolve, 50))
        expect(marker()).toHaveLength(0)
      }
    })

    it('goes when the pen is cancelled', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { previewColor: '#e63746' })
      const surface = surfaceOf(wrapper)
      await surface.trigger('pointermove', { ...hover, pointerType: 'pen' })
      await vi.waitFor(() => expect(marker()).toHaveLength(1))

      context.calls.length = 0
      await surface.trigger('pointercancel', { pointerType: 'pen' })
      await vi.waitFor(() => expect(context.named('clearRect')).toHaveLength(SURFACES))
      expect(marker()).toHaveLength(0)
    })

    it('goes when the canvas moves a refused margin under a still pointer', async () => {
      const project = projectOf(4, 4, { frame: { technique: 'loom' as const, row: 10, column: 10, rows: 4, columns: 4, beads: {} } })
      const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { previewColor: '#e63746', tools: can({ blocksMargin: true }) })
      const at = surfaceView({ space: OPEN_SPACE, technique: canvasOf(project).technique, rotation: quarterTurnOf(project), zoom: 1, scroll: { x: 0, y: 0 } }).beadToPoint({ row: 12, column: 12 })
      const point = { clientX: at.x, clientY: at.y }
      await surfaceOf(wrapper).trigger('pointermove', { ...point, pointerType: 'mouse', buttons: 0 })
      await vi.waitFor(() => expect(marker()).toHaveLength(1))

      context.calls.length = 0
      await wrapper.setProps({ scroll: { x: 0, y: 40 } })
      await vi.waitFor(() => expect(context.named('clearRect').length).toBeGreaterThan(0))
      expect(marker()).toHaveLength(0)
    })
  })

  describe('the hover preview', () => {
    it('is drawn on the overlay: the paint color faintly on each bead named', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10))
      context.calls.length = 0

      await wrapper.setProps({ previewCells: [{ row: 1, column: 2, layer: FRAME_ID }, { row: 1, column: 17, layer: FRAME_ID }], previewColor: '#e63746' })

      const faint = context.named('fillRect').filter((call) => call.globalAlpha === 0.6)
      expect(faint.map((call) => call.args)).toEqual([[40.5, 20.5, 19, 19], [340.5, 20.5, 19, 19]])
      // The cells were not drawn again for it.
      expect(context.named('rect')).toHaveLength(0)
    })

    it('is gone from the overlay when the cells are cleared', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1)
      await wrapper.setProps({ previewCells: [{ row: 1, column: 2 }], previewColor: '#e63746' })
      context.calls.length = 0

      await wrapper.setProps({ previewCells: [] })

      expect(context.named('fillRect')).toHaveLength(0)
      expect(context.named('clearRect')).toHaveLength(SURFACES)
    })

    it('follows the zoom of the view', async () => {
      const { wrapper } = await mountSurface(projectOf(250, 250), 3)
      context.calls.length = 0

      await wrapper.setProps({ previewCells: [{ row: 0, column: 0, layer: FRAME_ID }], previewColor: null })

      // A neutral outline: filled even-odd in the dark ink, through the transform that scales it by 3 (the rulers
      // then reset it to the viewport's own px, so the transform the outline was drawn through is the one before).
      expect(context.named('fill').some((call) => call.args[0] === 'evenodd')).toBe(true)
      expect(context.named('setTransform').some((call) => call.args[0] === 3 && call.args[3] === 3)).toBe(true)
    })

    it('the bead the open Radial toolbox was pressed on keeps the neutral outline, whatever is hovered or chosen, until the ring closes (ticket 1076)', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { previewCells: [{ row: 1, column: 2, layer: FRAME_ID }], previewColor: '#e63746' })
      const outlines = () => context.named('fill').filter((call) => call.args[0] === 'evenodd' && call.fillStyle === DEFAULT_THEME.outline)
      const faint = () => context.named('fillRect').filter((call) => call.globalAlpha === 0.6)
      context.calls.length = 0

      await wrapper.setProps({ outlinedCell: { row: 3, column: 4, layer: FRAME_ID } })
      expect(outlines()).toHaveLength(1)
      expect(faint()).toHaveLength(0)

      context.calls.length = 0
      await wrapper.setProps({ outlinedCell: undefined })
      expect(outlines()).toHaveLength(0)
      expect(faint()).toHaveLength(1)
    })
  })

  describe('the other overlays', () => {
    it('draws the Selection over the beads when one is marked out, and takes it away again', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10))
      context.calls.length = 0

      await wrapper.setProps({ selection: { top: 1, left: 1, rows: 2, columns: 3 } })

      // The rectangle's border, four strips; no wash on its beads.
      expect(context.named('fillRect')).toHaveLength(4)
      // The cells were left alone: the one rect is the Area sheet's inner edge (ticket 0808).
      expect(context.named('rect')).toHaveLength(1)

      context.calls.length = 0
      await wrapper.setProps({ selection: undefined })
      expect(context.named('fillRect')).toHaveLength(0)
    })

    it('draws the Selection in Mirror mode as the rubber band marking out the Area, in `mirror` (ticket 0806)', async () => {
      const { wrapper } = await mountSurface(projectOf(20, 10))
      context.calls.length = 0
      await wrapper.setProps({ selection: { top: 1, left: 1, rows: 2, columns: 3 } })
      expect(context.named('fillRect').map((call) => call.fillStyle)).toEqual(Array(4).fill(DEFAULT_THEME.marker))

      context.calls.length = 0
      await wrapper.setProps({ tools: can({ tool: 'select', selects: true, marksArea: true }) })
      await vi.waitFor(() => expect(context.named('fillRect').map((call) => call.fillStyle)).toEqual(Array(4).fill(DEFAULT_THEME.mirror)))
    })
  })
})

describe('ProjectSurface with a Selection (ticket 414)', () => {
  const selection = { top: 1, left: 1, rows: 2, columns: 3 }

  it('reports a press on a handle or inside as a Selection press, and the drag and release after it, and draws no bead', async () => {
    const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ selects: true }), selection })
    const surface = wrapper.find('[data-testid="project-surface"]')

    // The box is (20, 20) to (80, 60), its sheet (10, -20) to (90, 70): near the sheet's bottom-left corner, then
    // inside, then well away.
    await surface.trigger('pointerdown', { button: 0, clientX: 13, clientY: 67, pointerId: 1 })
    await surface.trigger('pointermove', { buttons: 1, clientX: 45, clientY: 45, pointerId: 1 })
    await surface.trigger('pointerup', { pointerId: 1 })
    await surface.trigger('pointerdown', { button: 0, clientX: 50, clientY: 40, pointerId: 1 })
    await surface.trigger('pointerup', { pointerId: 1 })
    await surface.trigger('pointerdown', { button: 0, clientX: 250, clientY: 150, pointerId: 1 })
    await surface.trigger('pointerup', { pointerId: 1 })

    expect(wrapper.emitted('selection-press')!.map(([target]) => target)).toEqual([{ kind: 'handle', edges: ['bottom', 'left'] }, { kind: 'inside' }])
    expect(wrapper.emitted('selection-drag')).toEqual([[{ row: 2, column: 2 }]])
    expect(wrapper.emitted('selection-release')).toHaveLength(2)
    // Only the press away from the Selection reached the beads.
    expect(wrapper.emitted('cell-primary-down')).toEqual([[7, 12, FRAME_ID]])
  })

  it('leaves the press to the beads when the tool is not Select or Piece, or there is no Selection', async () => {
    for (const props of [{ tools: can(), selection }, { tools: can({ selects: true }) }]) {
      const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, props)
      await wrapper.find('[data-testid="project-surface"]').trigger('pointerdown', { button: 0, clientX: 50, clientY: 40, pointerId: 1 })
      expect(wrapper.emitted('selection-press')).toBeUndefined()
      expect(wrapper.emitted('cell-primary-down')).toBeDefined()
    }
  })

  it('shows the native arrow instead of the bead-shaped marker, and a resize cursor over a handle', async () => {
    const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ selects: true }), selection })
    const surface = wrapper.find('[data-testid="project-surface"]')

    await surface.trigger('pointermove', { clientX: 50, clientY: 40, pointerId: 1, pointerType: 'mouse' })
    expect(surface.classes()).not.toContain('project-surface--over-bead')
    expect(surface.attributes('style') ?? '').not.toContain('resize')

    await surface.trigger('pointermove', { clientX: 13, clientY: 67, pointerId: 1, pointerType: 'mouse' })
    expect(surface.attributes('style')).toContain('nesw-resize')
  })

  it('grows the corner under the pointer on its disc with the size beside it, and lets it go off it (ticket 0807)', async () => {
    const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ selects: true }), selection, selectionTooltip: '3 × 2', showRulers: true })
    const surface = wrapper.find('[data-testid="project-surface"]')

    context.calls.length = 0
    await surface.trigger('pointermove', { clientX: 13, clientY: 67, pointerId: 1, pointerType: 'mouse' })
    await vi.waitFor(() => expect(context.named('fillText').map((call) => call.args[0])).toContain('3 × 2'))
    expect(context.named('arc')).toHaveLength(1)

    context.calls.length = 0
    await surface.trigger('pointermove', { clientX: 50, clientY: 40, pointerId: 1, pointerType: 'mouse' })
    await vi.waitFor(() => expect(context.named('stroke').length).toBeGreaterThan(0))
    expect(context.named('arc')).toHaveLength(0)
    expect(context.named('fillText').map((call) => call.args[0])).not.toContain('3 × 2')
  })

  it('grabs the Mirror\'s Area by its handles under Paint too, and leaves a press inside it to the tool', async () => {
    const place = { layer: 'canvas' as const, area: { row: 1, column: 1, rows: 2, columns: 3 } }
    const mirror = { ...MIRROR_OFF, mode: 'mirror' as const, axes: { ...MIRROR_OFF.axes, leftRight: true }, place }
    const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ tool: 'paint' }), mirror })
    const surface = wrapper.find('[data-testid="project-surface"]')

    await surface.trigger('pointerdown', { button: 0, clientX: 13, clientY: 67, pointerId: 1 })
    await surface.trigger('pointerup', { pointerId: 1 })
    await surface.trigger('pointerdown', { button: 0, clientX: 50, clientY: 40, pointerId: 1 })
    await surface.trigger('pointerup', { pointerId: 1 })

    expect(wrapper.emitted('selection-press')!.map(([target, , area]) => [target, area])).toEqual([[{ kind: 'handle', edges: ['bottom', 'left'] }, 'mirror']])
    expect(wrapper.emitted('cell-primary-down')).toHaveLength(1)
  })

  it('takes a press on an area bar\'s move grip as a drag of its area, whatever the tool, naming the area (ticket 0808)', async () => {
    const place = { layer: 'canvas' as const, area: { row: 5, column: 5, rows: 2, columns: 2 } }
    const mirror = { ...MIRROR_OFF, mode: 'mirror' as const, axes: { ...MIRROR_OFF.axes, leftRight: true }, place }
    const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can(), selection, mirror })
    const surface = wrapper.find('[data-testid="project-surface"]')
    const grip = wrapper.vm as unknown as { pressAreaGrip(event: PointerEvent, area: 'selection' | 'mirror'): void }
    const press = (area: 'selection' | 'mirror') =>
      grip.pressAreaGrip({ button: 0, clientX: 30, clientY: 10, pointerId: 1, pointerType: 'mouse', isPrimary: true, preventDefault: () => {} } as unknown as PointerEvent, area)

    for (const area of ['selection', 'mirror'] as const) {
      press(area)
      await surface.trigger('pointermove', { buttons: 1, clientX: 50, clientY: 30, pointerId: 1 })
      await surface.trigger('pointerup', { pointerId: 1 })
    }

    expect(wrapper.emitted('selection-press')!.map(([target, , area]) => [target, area])).toEqual([[{ kind: 'inside' }, 'selection'], [{ kind: 'inside' }, 'mirror']])
    expect(wrapper.emitted('selection-drag')).toHaveLength(2)
    expect(wrapper.emitted('selection-release')).toHaveLength(2)
    expect(wrapper.emitted('cell-primary-down')).toBeUndefined()
  })

  it('under Piece, takes a press on a bead of the selected Piece as a drag of it, and leaves a press beside it to the tool', async () => {
    const shape = { ...selection, layer: FRAME_ID, cells: [{ row: 1, column: 1 }, { row: 2, column: 2 }] }
    const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ tool: 'piece', selects: true }), selection: shape })
    const surface = wrapper.find('[data-testid="project-surface"]')

    // (1, 1) is the Piece's; (1, 3) is inside its bounding rectangle but not one of its beads.
    await surface.trigger('pointermove', { clientX: 30, clientY: 30, pointerId: 1, pointerType: 'mouse' })
    expect(surface.attributes('style')).toContain('grab')
    await surface.trigger('pointermove', { clientX: 70, clientY: 30, pointerId: 1, pointerType: 'mouse' })
    expect(surface.attributes('style')).not.toContain('grab')
    await surface.trigger('pointerdown', { button: 0, clientX: 30, clientY: 30, pointerId: 1 })
    await surface.trigger('pointermove', { buttons: 1, clientX: 50, clientY: 50, pointerId: 1 })
    await surface.trigger('pointerup', { pointerId: 1 })
    await surface.trigger('pointerdown', { button: 0, clientX: 70, clientY: 30, pointerId: 1 })
    await surface.trigger('pointerup', { pointerId: 1 })

    expect(wrapper.emitted('selection-press')!.map(([target, , area]) => [target, area])).toEqual([[{ kind: 'inside' }, undefined]])
    expect(wrapper.emitted('selection-drag')).toEqual([[{ row: 2, column: 2 }]])
    expect(wrapper.emitted('cell-primary-down')).toEqual([[1, 3, FRAME_ID]])
  })

  it('carries a Piece straight along a row of peyote, whose columns stand half a bead apart (ticket 1150)', async () => {
    const project = projectOf(20, 10, { frame: undefined }, 'peyote')
    const shape = { top: 2, left: 2, rows: 1, columns: 1, cells: [{ row: 2, column: 2 }] }
    const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can({ tool: 'piece', selects: true }), selection: shape })
    const surface = wrapper.find('[data-testid="project-surface"]')
    const view = surfaceView({ space: OPEN_SPACE, technique: 'peyote', rotation: quarterTurnOf(project), zoom: 1 })
    const middle = view.beadToPoint({ row: 2, column: 2 })
    const { column: along, row: down } = view.beadStep()
    // Pressed in the bead's upper part: at that height the next column, half a bead lower, holds the row above.
    const pressed = { x: middle.x - down.x / 4, y: middle.y - down.y / 4 }
    const after = (beads: number) => ({ clientX: pressed.x + along.x * beads, clientY: pressed.y + along.y * beads })
    expect(view.pointToCell({ x: after(1).clientX, y: after(1).clientY })).toEqual({ row: 1, column: 3 })

    await surface.trigger('pointerdown', { button: 0, ...after(0), pointerId: 1 })
    for (let beads = 1; beads <= 4; beads += 1) await surface.trigger('pointermove', { buttons: 1, ...after(beads), pointerId: 1 })
    await surface.trigger('pointerup', { pointerId: 1 })

    expect(wrapper.emitted('selection-press')!.map(([, cell]) => cell)).toEqual([{ row: 2, column: 2 }])
    // A column at a time (spec 1374), the row kept.
    expect(wrapper.emitted('selection-drag')!.map(([cell]) => cell)).toEqual([3, 4, 5, 6].map((column) => ({ row: 2, column })))
  })

  it('under Select, leaves a press on a bead of the selected Piece to the tool, which marks out a new Selection', async () => {
    const shape = { ...selection, cells: [{ row: 1, column: 1 }, { row: 2, column: 2 }] }
    const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ tool: 'select', selects: true, selectsAnywhere: true }), selection: shape })
    await wrapper.find('[data-testid="project-surface"]').trigger('pointerdown', { button: 0, clientX: 30, clientY: 30, pointerId: 1 })
    expect(wrapper.emitted('selection-press')).toBeUndefined()
    expect(wrapper.emitted('cell-primary-down')).toEqual([[1, 1, FRAME_ID]])
  })

  it('takes a press on the move grip of a Piece\'s shape as a drag too (ticket 1013)', async () => {
    const shape = { ...selection, cells: [{ row: 1, column: 1 }, { row: 2, column: 2 }] }
    const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can(), selection: shape })
    const surface = wrapper.find('[data-testid="project-surface"]')
    const grip = wrapper.vm as unknown as { pressAreaGrip(event: PointerEvent, area: 'selection' | 'mirror'): void }

    grip.pressAreaGrip({ button: 0, clientX: 30, clientY: 10, pointerId: 1, pointerType: 'mouse', isPrimary: true, preventDefault: () => {} } as unknown as PointerEvent, 'selection')
    await surface.trigger('pointermove', { buttons: 1, clientX: 50, clientY: 30, pointerId: 1 })
    await surface.trigger('pointerup', { pointerId: 1 })

    expect(wrapper.emitted('selection-press')!.map(([target, , area]) => [target, area])).toEqual([[{ kind: 'inside' }, 'selection']])
    expect(wrapper.emitted('selection-drag')).toHaveLength(1)
    expect(wrapper.emitted('selection-release')).toHaveLength(1)
  })

  it('scrolls the view toward the edge a resized or moved Selection is dragged to, and follows it (ticket 0660)', async () => {
    const runFrames = fakeFrames()
    const { wrapper } = await mountSurface(projectOf(20, 10), 1, { x: 0, y: 0 }, { tools: can({ selects: true }), selection })
    const surface = wrapper.find('[data-testid="project-surface"]')

    await surface.trigger('pointerdown', { button: 0, clientX: 50, clientY: 40, pointerId: 1 })
    await surface.trigger('pointermove', { buttons: 1, clientX: 999, clientY: 400, pointerId: 1 })
    const drags = wrapper.emitted('selection-drag')!.length
    runFrames()
    await nextTick()

    expect((wrapper.emitted('carry')!.at(-1) as number[])[0]).toBeLessThan(0)
    expect(wrapper.emitted('selection-drag')!.length).toBe(drags + 1)
  })
})

describe('ProjectSurface with a Frame', () => {
  const framed = () => projectOf(8, 6, { frame: { technique: 'loom' as const, row: 0, column: 0, columns: 8, rows: 6, beads: {} } })

  /** Animation frames the test hands out at the times it chooses. */
  function frameClock() {
    const runFrames = fakeFrames()
    return async (time: number) => {
      runFrames(time)
      await nextTick()
    }
  }

  /** A press at a point of the viewport, then moves and a release. */
  async function gesture(wrapper: Awaited<ReturnType<typeof mountSurface>>['wrapper'], from: [number, number], to: [number, number]) {
    const surface = wrapper.find('[data-testid="project-surface"]')
    await surface.trigger('pointerdown', { button: 0, clientX: from[0], clientY: from[1], pointerId: 1 })
    await surface.trigger('pointermove', { buttons: 1, clientX: to[0], clientY: to[1], pointerId: 1 })
    await surface.trigger('pointerup', { clientX: to[0], clientY: to[1], pointerId: 1 })
  }

  /** A press on the Move bar's button, handed to the surface the way MarginSheet does (tickets 473, 0657). */
  function pressMoveHandle(wrapper: Awaited<ReturnType<typeof mountSurface>>['wrapper'], at: [number, number], pointerType = 'mouse'): void {
    const event = { button: 0, clientX: at[0], clientY: at[1], pointerId: 1, pointerType, isPrimary: true, preventDefault: () => {} }
    ;(wrapper.vm as unknown as { pressMoveHandle(event: PointerEvent, frame: FrameId): void }).pressMoveHandle(event as unknown as PointerEvent, frameIdIn(wrapper.props('project') as Project))
  }

  it('reports the Frame\'s place always, with edit on or off, and its margin sheet 4 beads round it (ticket 0657)', async () => {
    const { wrapper } = await mountSurface(framed(), 1)
    const anchor = wrapper.emitted('frame-anchor')!.at(-1)![0] as FrameAnchor
    expect(anchor.box.left).toEqual(expect.any(Number))
    // A loom bead is 20px at 100%: the band is 4 of them, round the Frame's beads (its line stands 7px out from them).
    expect(anchor.band).toBe(80)
    expect(anchor.sheet.left).toBeCloseTo(anchor.box.left + 7 - 80)
    expect(anchor.sheet.width).toBeCloseTo(anchor.box.width - 14 + 160)
  })

  describe('with two Frames (ticket 1220)', () => {
    // The second Frame, 4 × 6 at row 10, column 14: its beads 280 to 360 across and 200 to 320 down, in 20 px beads.
    const pair = () => twoFrames({ row: 10, column: 14 })

    it('reports each Frame\'s place and margin sheet, round its own beads', async () => {
      const { wrapper } = await mountSurface(pair())
      const anchors = wrapper.emitted('frame-anchors')!.at(-1)![0] as Record<string, FrameAnchor>
      expect(Object.keys(anchors)).toEqual([frameIdIn(pair()), SECOND])
      expect(anchors[SECOND]!.sheet.left).toBeCloseTo(280 - 80)
      expect(anchors[frameIdIn(pair())]!.sheet.left).toBeCloseTo(-80)
    })

    it('grabs the handle of the Frame being set, and tells which Frame it is', async () => {
      const { wrapper } = await mountSurface(pair(), 1, { x: 0, y: 0 }, { tools: can({ settingFrame: true }), settingFrames: [SECOND] })
      // The bottom-right handle of the second Frame, 15px out from its corner.
      await gesture(wrapper, [375, 335], [385, 345])
      expect(wrapper.emitted('frame-press')!.map(([target, , frame]) => [target, frame])).toEqual([[{ kind: 'handle', edges: ['bottom', 'right'] }, SECOND]])
    })

    it('leaves the handles of a Frame whose edit is off to the tool', async () => {
      const { wrapper } = await mountSurface(pair(), 1, { x: 0, y: 0 }, { tools: can({ settingFrame: true }), settingFrames: [frameIdIn(pair())] })
      await gesture(wrapper, [375, 335], [375, 335])
      expect(wrapper.emitted('frame-press')).toBeUndefined()
    })
  })

  it('hangs the Frame\'s numbers on its margin sheet only in the full form, as bare has no room for them (ticket 0658)', async () => {
    const full = await mountSurface(framed(), 1, { x: 0, y: 0 }, { showRulers: true })
    expect(rulerNumbers(full.wrapper).length).toBeGreaterThan(0)
    // At 25% the band is 20px: under the floor, the bare form (tickets 0698, 1300).
    const bare = await mountSurface(framed(), 0.25, { x: 0, y: 0 }, { showRulers: true })
    expect(rulerNumbers(bare.wrapper)).toEqual([])
  })

  it('reports no Frame place once the Frame is scrolled wholly out of view, so no control stays on screen', async () => {
    const { wrapper } = await mountSurface(framed(), 1, { x: 5000, y: 5000 }, { tools: can({ settingFrame: true }) })
    expect(wrapper.emitted('frame-anchor')!.at(-1)![0]).toBeUndefined()
  })

  it('reads a resize drag from the middle of the bead it was pressed on, so a press on the corner\'s line that wobbles 3px reports the same bead (ticket 0977)', async () => {
    const { wrapper } = await mountSurface(framed(), 1, { x: 0, y: 0 }, { tools: can({ settingFrame: true }) })
    // Just past the corner of the Frame's last bead (8 × 6 beads of 20px), then 3px back over the line into that bead.
    await gesture(wrapper, [161, 121], [158, 118])

    const pressed = wrapper.emitted('frame-press')![0]![1]
    expect(wrapper.emitted('frame-drag')!.map(([cell]) => cell)).toEqual([pressed])
  })

  it('moves a resize drag on by a bead once the pointer has gone a bead (ticket 0977)', async () => {
    const { wrapper } = await mountSurface(framed(), 1, { x: 0, y: 0 }, { tools: can({ settingFrame: true }) })
    await gesture(wrapper, [161, 121], [141, 101])

    const pressed = wrapper.emitted('frame-press')![0]![1] as { row: number; column: number }
    expect(wrapper.emitted('frame-drag')!.map(([cell]) => cell)).toEqual([{ row: pressed.row - 1, column: pressed.column - 1 }])
  })

  it('says a resize drag is held with Alt (ticket 1347)', async () => {
    const { wrapper } = await mountSurface(framed(), 1, { x: 0, y: 0 }, { tools: can({ settingFrame: true }) })
    const surface = wrapper.get('[data-testid="project-surface"]')
    await surface.trigger('pointerdown', { button: 0, buttons: 1, clientX: 175, clientY: 135, pointerId: 1 })
    // `trigger` cannot set a modifier on the event it makes.
    const move = new MouseEvent('pointermove', { bubbles: true, buttons: 1, clientX: 195, clientY: 155, altKey: true })
    surface.element.dispatchEvent(Object.defineProperty(move, 'pointerId', { value: 1 }))

    expect(wrapper.emitted('frame-drag')!.at(-1)![2]).toBe(true)
  })

  it('reports a press on a resize handle, the drag and the release, and draws no bead', async () => {
    const { wrapper } = await mountSurface(framed(), 1, { x: 0, y: 0 }, { tools: can({ settingFrame: true }) })
    // The bottom-right handle stands in the gutter, 7.5px out from the corner of the Frame's line, which is 7px outside its beads (8 × 6 beads of 20px).
    await gesture(wrapper, [175, 135], [185, 145])

    expect(wrapper.emitted('frame-press')!.map(([target]) => target)).toEqual([{ kind: 'handle', edges: ['bottom', 'right'] }])
    expect(wrapper.emitted('frame-drag')).toHaveLength(1)
    expect(wrapper.emitted('frame-release')).toHaveLength(1)
    expect(wrapper.emitted('cell-primary-down')).toBeUndefined()
  })

  it('leaves a press inside the Frame, or away from it, to the tool', async () => {
    const { wrapper } = await mountSurface(framed(), 1, { x: 0, y: 0 }, { tools: can({ settingFrame: true }) })
    await gesture(wrapper, [60, 50], [60, 50])
    await gesture(wrapper, [500, 500], [500, 500])
    expect(wrapper.emitted('frame-press')).toBeUndefined()
    expect(wrapper.emitted('cell-primary-down')).toBeDefined()
  })

  it('has no resize handle to grab when edit is off, but the Move handle always works (tickets 452, 473)', async () => {
    const { wrapper } = await mountSurface(framed(), 1, { x: 0, y: 0 }, { tools: can() })
    await gesture(wrapper, [167, 127], [167, 127])
    expect(wrapper.emitted('frame-press')).toBeUndefined()

    pressMoveHandle(wrapper, [60, 50])
    const surface = wrapper.find('[data-testid="project-surface"]')
    await surface.trigger('pointermove', { buttons: 1, clientX: 60, clientY: 60, pointerId: 1 })
    expect(wrapper.emitted('frame-press')!.map(([target]) => target)).toEqual([{ kind: 'move' }])
    expect(wrapper.emitted('frame-drag')).toHaveLength(1)
  })

  it('carries the Frame the way the pointer goes on a turned Table (ticket 1461)', async () => {
    const carried = async (turn: number) => {
      const { wrapper } = await mountSurface(withTableTurned(framed(), turn), 1)
      pressMoveHandle(wrapper, [60, 50])
      await wrapper.find('[data-testid="project-surface"]').trigger('pointermove', { buttons: 1, clientX: 80, clientY: 90, pointerId: 1 })
      const [from, to] = [wrapper.emitted('frame-press')![0]![3], wrapper.emitted('frame-drag')![0]![1]] as { x: number; y: number }[]
      return { x: to!.x - from!.x, y: to!.y - from!.y }
    }
    const upright = await carried(0)
    for (const turn of [90, 180, 270]) {
      const seen = turnedPoint(await carried(turn), turn)
      expect(seen.x, `${turn}`).toBeCloseTo(upright.x)
      expect(seen.y, `${turn}`).toBeCloseTo(upright.y)
    }
  })

  it('moves the Frame straight along a row of peyote by its Move handle, as a Piece is carried (ticket 1150)', async () => {
    const project = projectOf(8, 6, {}, 'peyote')
    const { wrapper } = await mountSurface(project, 1, { x: 0, y: 0 }, { tools: can() })
    const view = surfaceView({ space: OPEN_SPACE, technique: 'peyote', rotation: quarterTurnOf(project), zoom: 1 })
    const middle = view.beadToPoint({ row: 2, column: 2 })
    const { column: along, row: down } = view.beadStep()
    const after = (beads: number) => ({ clientX: middle.x - down.x / 4 + along.x * beads, clientY: middle.y - down.y / 4 + along.y * beads })

    pressMoveHandle(wrapper, [after(0).clientX, after(0).clientY])
    const surface = wrapper.find('[data-testid="project-surface"]')
    for (let beads = 1; beads <= 4; beads += 1) await surface.trigger('pointermove', { buttons: 1, ...after(beads), pointerId: 1 })

    // The Frame follows the pointer continuously (spec 1234): the points of the Table it is carried to lie on one straight line,
    // one bead's step apart, whatever the stagger.
    const at = wrapper.emitted('frame-drag')!.map(([, point]) => point as { x: number; y: number })
    expect(at).toHaveLength(4)
    const steps = at.slice(1).map((point, index) => ({ x: point.x - at[index]!.x, y: point.y - at[index]!.y }))
    for (const step of steps) {
      expect(Math.hypot(step.x, step.y)).toBeGreaterThan(0)
      expect(step.x).toBeCloseTo(steps[0]!.x, 6)
      expect(step.y).toBeCloseTo(steps[0]!.y, 6)
    }
  })

  it('scrolls the view toward the edge a dragged Frame touches, and moves the Frame with it', async () => {
    const runFrames = fakeFrames()
    const { wrapper } = await mountSurface(framed(), 1, { x: 0, y: 0 }, { tools: can() })
    pressMoveHandle(wrapper, [60, 50])
    const surface = wrapper.find('[data-testid="project-surface"]')
    await surface.trigger('pointermove', { buttons: 1, clientX: 999, clientY: 400, pointerId: 1 })
    const drags = wrapper.emitted('frame-drag')!.length

    runFrames()
    await nextTick()

    const [dx, dy] = wrapper.emitted('carry')!.at(-1) as number[]
    expect(dx).toBeLessThan(0)
    expect(Math.abs(dy)).toBe(0)
    expect(wrapper.emitted('frame-drag')!.length).toBe(drags + 1)
  })

  it('does not scroll the view while the dragged Frame is away from the edges', async () => {
    const runFrames = fakeFrames()
    const { wrapper } = await mountSurface(framed(), 1, { x: 0, y: 0 }, { tools: can() })
    pressMoveHandle(wrapper, [60, 50])
    await wrapper.find('[data-testid="project-surface"]').trigger('pointermove', { buttons: 1, clientX: 500, clientY: 400, pointerId: 1 })
    runFrames()
    await nextTick()
    expect(wrapper.emitted('carry')).toBeUndefined()
  })

  it('draws beads as usual with no Frame', async () => {
    const { wrapper } = await mountSurface(projectOf(4, 3, { frame: undefined }), 1)
    await gesture(wrapper, [25, 15], [25, 15])
    expect(wrapper.emitted('frame-press')).toBeUndefined()
    expect(wrapper.emitted('frame-anchor')!.at(-1)![0]).toBeUndefined()
    expect(wrapper.emitted('cell-primary-down')).toBeDefined()
  })

  it('moves the canvas with the Hand tool inside the Frame, since only the handles take a drag', async () => {
    const { wrapper } = await mountSurface(framed(), 1, { x: 0, y: 0 }, { tools: can({ settingFrame: true, moves: true }) })
    await gesture(wrapper, [40, 30], [60, 50])
    expect(wrapper.emitted('frame-press')).toBeUndefined()
    expect(wrapper.emitted('pan')).toBeDefined()
  })

  it('drops a Frame drag when a second finger lands, and does not start another press with it', async () => {
    const { wrapper } = await mountSurface(framed(), 1, { x: 0, y: 0 }, { tools: can({ settingFrame: true }) })
    const surface = wrapper.find('[data-testid="project-surface"]')

    pressMoveHandle(wrapper, [60, 50], 'touch')
    await surface.trigger('pointerdown', { button: 0, clientX: 105, clientY: 75, pointerId: 2, pointerType: 'touch', isPrimary: false })

    expect(wrapper.emitted('frame-press')).toHaveLength(1)
    expect(wrapper.emitted('frame-cancel')).toHaveLength(1)
    await surface.trigger('pointermove', { buttons: 1, clientX: 45, clientY: 35, pointerId: 1, pointerType: 'touch', isPrimary: true })
    expect(wrapper.emitted('frame-drag')).toBeUndefined()
  })

  describe('Row done’s motion and Pattern done (ticket 0730)', () => {
    /** A Frame of 10 rows with a red bead in its first, the weaver on `row`. */
    function woven(row: number): Project {
      const project = projectOf(20, 10)
      const painted = withFrameGrid(project, frameGrid(project).map((cells, index) => (index === 0 ? cells.map((cell, at) => (at === 0 ? { color: '#e63746' } : cell)) : cells)))
      return moveToRow(painted, row, frameIdIn(painted))
    }
    inHighContrast()
    const redShown = () => context.named('fillRect').some((call) => call.fillStyle === '#e63746')
    const lastPass: RowPress = { id: 1, frame: frameIdIn(woven(10)), done: true, from: 9, to: 10, patternDone: true }
    const patternDone = (wrapper: VueWrapper) => wrapper.find('[data-testid="pattern-done"]')

    it('plays Pattern done after the press that marks the last pass, then shows the finished passes at full color', async () => {
      const at = frameClock()
      const { wrapper } = await mountSurface(woven(9))
      await at(0)
      await wrapper.setProps({ project: woven(10), rowPress: lastPass })
      await at(1000)
      await at(1000 + ROW_MOTION.patternDoneDelay - 1)
      expect(patternDone(wrapper).exists()).toBe(false)

      context.calls.length = 0
      await at(1000 + ROW_MOTION.patternDoneDelay)
      expect(patternDone(wrapper).exists()).toBe(true)
      expect(patternDone(wrapper).attributes('aria-hidden')).toBe('true')
      expect(patternDone(wrapper).findAll('.pattern-done__star')).toHaveLength(14)
      await at(1000 + ROW_MOTION.patternDoneDelay + 1)
      expect(redShown()).toBe(false)

      // From the shimmer the finished passes are at full color, and stay so once it is over.
      await at(1000 + ROW_MOTION.patternDoneDelay + ROW_MOTION.restoreDelay)
      await at(1000 + ROW_MOTION.patternDoneDelay + ROW_MOTION.restoreDelay + 1)
      expect(redShown()).toBe(true)
      await at(1000 + ROW_MOTION.patternDoneDelay + PATTERN_DONE_MS)
      expect(patternDone(wrapper).exists()).toBe(false)
      context.calls.length = 0
      await wrapper.setProps({ project: { ...woven(10) } })
      await at(9000)
      expect(redShown()).toBe(true)
    })

    it('draws every bead again after its press, in no band (spec 1234), and again once Pattern done brings the finished passes back to full color (ticket 1038)', async () => {
      const cells = recordingContext()
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
        return (this.dataset.testid === 'project-surface-cells' ? cells : context).context as unknown as CanvasRenderingContext2D
      } as never)
      const at = frameClock()
      const weaving = woven(9)
      const { wrapper } = await mountSurface(weaving)
      await at(0)
      cells.calls.length = 0

      await wrapper.setProps({ project: moveToRow(weaving, 10, frameIdIn(weaving)), rowPress: lastPass })
      await at(1000)
      // A Frame's passes are no lines of the Canvas, so nothing is cut to a band.
      expect(cells.named('rect')).toHaveLength(FRAME_CUTS)
      expect(cells.named('clearRect').map((call) => call.args)).toContainEqual([0, 0, 1000, 800])

      cells.calls.length = 0
      await at(1000 + ROW_MOTION.patternDoneDelay + ROW_MOTION.restoreDelay)
      await at(1000 + ROW_MOTION.patternDoneDelay + ROW_MOTION.restoreDelay + 1)
      // The Canvas's whole clear, then the Frame's round its sheet.
      expect(cells.named('clearRect').map((call) => call.args)).toEqual([[0, 0, 1000, 800], [-81, -81, 562, 362]])
      expect(cells.named('rect')).toHaveLength(FRAME_CUTS)
    })

    it('plays nothing when the Project comes finished without a press (opened, Undo, Redo), and shows it at full color', async () => {
      const at = frameClock()
      const { wrapper } = await mountSurface(woven(9))
      await at(0)
      await wrapper.setProps({ project: woven(10) })
      context.calls.length = 0
      await at(1000)
      await at(1000 + ROW_MOTION.patternDoneDelay)
      expect(patternDone(wrapper).exists()).toBe(false)
      expect(redShown()).toBe(true)
    })

    it('plays nothing when Row highlight is turned back on over a finished Project', async () => {
      const at = frameClock()
      const project = woven(10)
      const { wrapper } = await mountSurface(marksOff(project), 1, { x: 0, y: 0 })
      await wrapper.setProps({ project })
      context.calls.length = 0
      await at(1000)
      await at(1000 + ROW_MOTION.patternDoneDelay)
      expect(patternDone(wrapper).exists()).toBe(false)
      expect(redShown()).toBe(true)
    })

    it('stops at once when the press is taken back (Row not done) or its motion stopped (Reset progress, Undo, Remove Frame)', async () => {
      const at = frameClock()
      const { wrapper } = await mountSurface(woven(9))
      await wrapper.setProps({ project: woven(10), rowPress: lastPass })
      await at(0)
      await at(ROW_MOTION.patternDoneDelay)
      expect(patternDone(wrapper).exists()).toBe(true)
      await wrapper.setProps({ project: woven(9), rowPress: { id: 2, frame: frameIdIn(woven(9)), done: false, from: 10, to: 9, patternDone: false } })
      expect(patternDone(wrapper).exists()).toBe(false)

      await wrapper.setProps({ project: woven(10), rowPress: { ...lastPass, id: 3 } })
      await at(1000)
      await at(1000 + ROW_MOTION.patternDoneDelay)
      expect(patternDone(wrapper).exists()).toBe(true)
      await wrapper.setProps({ rowPress: undefined })
      expect(patternDone(wrapper).exists()).toBe(false)
    })

    it('under reduced motion plays nothing, and shows the finished passes at full color at once', async () => {
      vi.stubGlobal('matchMedia', fakeMatchMedia({ '(prefers-reduced-motion: reduce)': true }).matchMedia)
      const at = frameClock()
      const { wrapper } = await mountSurface(woven(9))
      context.calls.length = 0
      await wrapper.setProps({ project: woven(10), rowPress: lastPass })
      await at(0)
      expect(redShown()).toBe(true)
      await at(ROW_MOTION.patternDoneDelay)
      expect(patternDone(wrapper).exists()).toBe(false)
    })
  })

  describe('the thread through the current row (ticket 1519)', () => {
    /** A brick stitch row of two by six beads, whose resting needle has a curl of thread and its stacks stitch lines. */
    function threaded(columns = 6) {
      const project = projectOf(columns, 4, { frame: { ...frameOf(projectOf(columns, 4, {}, 'brick'))!, techniqueSettings: { brickDrop: 2 } } }, 'brick')
      const painted = withFrameGrid(project, frameGrid(project).map((cells) => cells.map(() => ({ color: '#e63746' }))))
      return { project: painted, thread: { frame: frameIdIn(painted), path: threadPathOf(painted, frameIdIn(painted))! } }
    }
    const thread = () => context.named('stroke').filter(({ strokeStyle }) => strokeStyle === DEFAULT_THEME.thread).length
    const curls = () => context.named('bezierCurveTo').length
    /** How far right the thread reaches. */
    const reach = () => Math.max(...context.named('lineTo').filter(({ strokeStyle }) => strokeStyle === DEFAULT_THEME.thread).map(({ args }) => args[0] as number))
    const VIEW = { x: -300, y: -300 }

    it('runs along the row at 240px a second and stops there, drawing nothing more', async () => {
      const at = frameClock()
      const { project, thread: shown } = threaded()
      const { wrapper } = await mountSurface(project, 1, VIEW)
      await at(0)
      expect(curls()).toBeGreaterThan(0)

      await wrapper.setProps({ thread: shown })
      await at(1000)
      await at(1000)
      context.calls.length = 0
      await at(1500)
      await at(1500)
      // The resting needle and the stitch lines are gone: one thread is all there is of that color.
      expect(curls()).toBe(0)
      expect(thread()).toBe(1)
      const line = context.calls.filter(({ name, strokeStyle }) => ['moveTo', 'lineTo'].includes(name) && strokeStyle === DEFAULT_THEME.thread).map(({ args }) => args as [number, number])
      const gone = line.slice(1).reduce((sum, [x, y], at) => sum + Math.hypot(x - line[at]![0], y - line[at]![1]), 0)
      expect(gone).toBeCloseTo(120)
      const halfASecond = reach()

      for (const time of [2000, 9000, 9001, 9002]) await at(time)
      context.calls.length = 0
      await at(9500)
      await at(9600)
      expect(context.calls).toHaveLength(0)

      await wrapper.setProps({ project: { ...project } })
      await at(9700)
      expect(reach()).toBeGreaterThan(halfASecond)

      context.calls.length = 0
      await wrapper.setProps({ thread: undefined })
      await at(9800)
      expect(curls()).toBeGreaterThan(0)
    })

    it('shows the whole thread at once under reduced motion', async () => {
      vi.stubGlobal('matchMedia', fakeMatchMedia({ '(prefers-reduced-motion: reduce)': true }).matchMedia)
      const at = frameClock()
      const { project, thread: shown } = threaded()
      const { wrapper } = await mountSurface(project, 1, VIEW)
      await at(0)
      context.calls.length = 0
      await wrapper.setProps({ thread: shown })
      await at(1)
      const whole = reach()
      expect(whole).toBeGreaterThan(300 + 5 * 20)
      context.calls.length = 0
      await at(5000)
      expect(context.calls).toHaveLength(0)
    })

    it('takes the view along a row longer than it, until the person moves it themselves', async () => {
      const at = frameClock()
      const { project, thread: shown } = threaded(200)
      const { wrapper } = await mountSurface(project, 1, { x: -300, y: -300 })
      await at(0)
      await wrapper.setProps({ thread: shown })
      /** The parent moves the view as it is asked to. */
      const run = async (time: number) => {
        const before = wrapper.emitted('carry')?.length ?? 0
        await at(time)
        const asked = (wrapper.emitted('carry') ?? []).slice(before) as [number, number][]
        const { x, y } = wrapper.props('scroll')
        for (const [dx, dy] of asked) await wrapper.setProps({ scroll: { x: x - dx, y: y - dy } })
        return asked
      }
      await run(0)
      // A brick stitch row goes up and down, so it is slow to cross: 900px of view, then the view goes with it.
      let time = 0
      while (time < 60_000 && !wrapper.emitted('carry')) await run((time += 100))
      const [first] = wrapper.emitted('carry')![0] as [number, number]
      expect(first).toBeLessThan(0)
      expect((await run((time += 2000)))[0]?.[0]).toBeLessThan(0)

      await wrapper.setProps({ scroll: { x: 0, y: -300 } })
      const count = wrapper.emitted('carry')!.length
      await run((time += 1000))
      await run((time += 1000))
      expect(wrapper.emitted('carry')).toHaveLength(count)
    })

    it('leaves the view alone along a row that fits it, even beside its edge', async () => {
      const at = frameClock()
      const { project, thread: shown } = threaded(45)
      // 900px of beads in a view 1000px wide, starting 20px in.
      const { wrapper } = await mountSurface(project, 1, { x: -20, y: -300 })
      await at(0)
      await wrapper.setProps({ thread: shown })
      for (let time = 0; time < 60_000; time += 500) await at(time)
      expect(wrapper.emitted('carry')).toBeUndefined()
    })

    it('says where each Frame\'s needle lies and whether it is seen; none once every row is done', async () => {
      const { project } = threaded()
      const ref = frameIdIn(project)
      const { wrapper } = await mountSurface(project, 1, VIEW)
      const anchor = () => (wrapper.emitted('needle-anchors')!.at(-1)![0] as Record<string, NeedleAnchor>)[ref]
      expect(anchor()).toMatchObject({ length: 32, degrees: 0, seen: true })
      expect(anchor()!.x).toBeLessThan(300)

      await wrapper.setProps({ scroll: { x: 300, y: -300 } })
      expect(anchor()!.seen).toBe(false)
      await wrapper.setProps({ project: moveToRow(project, 2, ref) })
      expect(anchor()).toBeUndefined()
    })
  })

  describe('Rotate Frame seen turning (ticket 1016)', () => {
    const turnShown = (wrapper: VueWrapper) => wrapper.find('[data-testid="project-surface-turn"]').isVisible()

    it('turns the Frame as it was drawn a quarter over FRAME_TURN_MS after a press, then shows the Frame as drawn', async () => {
      const at = frameClock()
      const { wrapper } = await mountSurface(framed())
      await at(0)
      await wrapper.setProps({ project: rotateFrame(framed(), frameIdIn(framed()))!, frameTurns: 1 })
      expect(turnShown(wrapper)).toBe(true)
      context.calls.length = 0
      await at(1000)
      await at(1000 + FRAME_TURN_MS / 2)
      const turned = context.named('rotate').at(-1)!.args[0] as number
      expect(turned).toBeGreaterThan(0)
      expect(turned).toBeLessThan(Math.PI / 2)
      expect((wrapper.get('[data-testid="project-surface-turn"]').element as HTMLCanvasElement).width).toBeGreaterThan(0)
      await at(1000 + FRAME_TURN_MS)
      expect(turnShown(wrapper)).toBe(false)
      // The copy's bitmap is let go once the turn has played (ticket 1235).
      expect((wrapper.get('[data-testid="project-surface-turn"]').element as HTMLCanvasElement).width).toBe(0)
    })

    it('jumps on a change that is not a press, such as an Undo', async () => {
      frameClock()
      const { wrapper } = await mountSurface(framed(), 1, { x: 0, y: 0 }, { frameTurns: 1 })
      await wrapper.setProps({ project: rotateFrame(framed(), frameIdIn(framed()))! })
      expect(turnShown(wrapper)).toBe(false)
    })

    it('jumps under reduced motion', async () => {
      vi.stubGlobal('matchMedia', fakeMatchMedia({ '(prefers-reduced-motion: reduce)': true }).matchMedia)
      frameClock()
      const { wrapper } = await mountSurface(framed())
      await wrapper.setProps({ project: rotateFrame(framed(), frameIdIn(framed()))!, frameTurns: 1 })
      expect(turnShown(wrapper)).toBe(false)
    })

    it('ends the turn when the view moves, as the copy lies only where the drawing was', async () => {
      frameClock()
      const { wrapper } = await mountSurface(framed())
      await wrapper.setProps({ project: rotateFrame(framed(), frameIdIn(framed()))!, frameTurns: 1 })
      await wrapper.setProps({ scroll: { x: 30, y: 0 } })
      expect(turnShown(wrapper)).toBe(false)
    })
  })
})

describe('ProjectSurface: a Select drag that slides off the glass and back (ticket 0805)', () => {
  /** What the shell has drawn once the marquee below reached the right edge: rows 20..25, columns 25..49. */
  const marked = { top: 20, left: 25, rows: 6, columns: 25 }
  let now = 0

  beforeEach(() => {
    now = 1000
    vi.spyOn(performance, 'now').mockImplementation(() => now)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  /** Marks out a Selection from (500, 400) to (x, 500), by default the right edge of the glass, where iPadOS ends the
   * touch. */
  async function markTo(pointer: Record<string, unknown> = TOUCH, x = 998) {
    const { wrapper } = await mountSurface(projectOf(60, 50), 1, { x: 0, y: 0 }, { tools: can({ selects: true, selectsAnywhere: true }) })
    const surface = wrapper.find('[data-testid="project-surface"]')
    await surface.trigger('pointerdown', { ...pointer, pointerId: 1, button: 0, buttons: 1, clientX: 500, clientY: 400 })
    await surface.trigger('pointermove', { ...pointer, pointerId: 1, buttons: 1, clientX: x, clientY: 500 })
    // The shell draws the Selection as the drag goes.
    await wrapper.setProps({ selection: marked })
    await surface.trigger('pointerup', { ...pointer, pointerId: 1, clientX: x, clientY: 500 })
    await surface.trigger('lostpointercapture', { ...pointer, pointerId: 1 })
    return { wrapper, surface }
  }

  /** The finger slides back onto the glass at (x, 470) `later` ms on, and on inward. */
  async function comeBack(surface: ReturnType<VueWrapper['find']>, { later = 300, x = 996, pointer = TOUCH }: { later?: number; x?: number; pointer?: Record<string, unknown> } = {}) {
    now += later
    await surface.trigger('pointerdown', { ...pointer, pointerId: 2, button: 0, buttons: 1, clientX: x, clientY: 470 })
    await surface.trigger('pointermove', { ...pointer, pointerId: 2, buttons: 1, clientX: 800, clientY: 470 })
  }

  it.each([['a finger', TOUCH], ['a Pencil', PEN]])('keeps marking out the same Selection when %s comes back at the same edge a moment later', async (_, pointer) => {
    const { wrapper, surface } = await markTo(pointer)
    const moves = wrapper.emitted('cell-primary-move')!.length

    await comeBack(surface, { pointer })

    expect(wrapper.emitted('selection-resume')).toEqual([['mark']])
    expect(wrapper.emitted('selection-press')).toBeUndefined()
    expect(wrapper.emitted('cell-primary-down')).toHaveLength(1)
    expect(wrapper.emitted('cell-primary-move')!.slice(moves).at(-1)).toEqual([23, 40])
  })

  it('keeps resizing the Selection by the same handle', async () => {
    const selection = { top: 10, left: 10, rows: 5, columns: 5 }
    const { wrapper } = await mountSurface(projectOf(60, 50), 1, { x: 0, y: 0 }, { tools: can({ selects: true, selectsAnywhere: true }), selection })
    const surface = wrapper.find('[data-testid="project-surface"]')
    // The box is (200, 200) to (300, 300): its bottom-right handle, dragged to the right edge.
    await surface.trigger('pointerdown', { ...TOUCH, pointerId: 1, button: 0, buttons: 1, clientX: 300, clientY: 300 })
    await surface.trigger('pointermove', { ...TOUCH, pointerId: 1, buttons: 1, clientX: 998, clientY: 500 })
    await wrapper.setProps({ selection: { top: 10, left: 10, rows: 16, columns: 40 } })
    await surface.trigger('pointerup', { ...TOUCH, pointerId: 1, clientX: 998, clientY: 500 })

    await comeBack(surface)

    expect(wrapper.emitted('selection-press')).toHaveLength(1)
    expect(wrapper.emitted('selection-resume')).toEqual([['resize']])
    expect(wrapper.emitted('selection-drag')!.at(-1)).toEqual([{ row: 23, column: 40 }])
  })

  /** The press inside the Selection moves it, as before ticket 0805. */
  it.each<[string, () => Promise<{ wrapper: VueWrapper; surface: ReturnType<VueWrapper['find']> }>]>([
    ['too late', async () => {
      const made = await markTo()
      await comeBack(made.surface, { later: 2000 })
      return made
    }],
    ['away from the edge it left by', async () => {
      const made = await markTo()
      await comeBack(made.surface, { x: 900 })
      return made
    }],
    ['after a drag that ended on the glass, away from its edges', async () => {
      const made = await markTo(TOUCH, 900)
      await comeBack(made.surface)
      return made
    }],
    ['from a mouse', async () => {
      const made = await markTo(MOUSE)
      await comeBack(made.surface, { pointer: MOUSE })
      return made
    }],
    ['from a Pencil after a finger', async () => {
      const made = await markTo()
      await comeBack(made.surface, { pointer: PEN })
      return made
    }],
    ['after a drag that left the Selection as it was, as a stamp in paste mode does', async () => {
      const { wrapper } = await mountSurface(projectOf(60, 50), 1, { x: 0, y: 0 }, { tools: can({ selects: true, selectsAnywhere: true }), selection: marked })
      const surface = wrapper.find('[data-testid="project-surface"]')
      await surface.trigger('pointerdown', { ...TOUCH, pointerId: 1, button: 0, buttons: 1, clientX: 100, clientY: 100 })
      await surface.trigger('pointermove', { ...TOUCH, pointerId: 1, buttons: 1, clientX: 998, clientY: 500 })
      await surface.trigger('pointerup', { ...TOUCH, pointerId: 1, clientX: 998, clientY: 500 })
      await comeBack(surface)
      return { wrapper, surface }
    }],
    ['after the Selection changed', async () => {
      const made = await markTo()
      await made.wrapper.setProps({ selection: { ...marked } })
      await comeBack(made.surface)
      return made
    }],
  ])('takes a press %s as a new one', async (_, act) => {
    const { wrapper } = await act()

    expect(wrapper.emitted('selection-resume')).toBeUndefined()
    expect(wrapper.emitted('selection-press')).toHaveLength(1)
  })
})

describe('a color about to be replaced (ticket 1473)', () => {
  inHighContrast()

  const [OLD, OTHER, NEW] = ['#e63746', '#2f6fed', '#2bb24c']
  const project = projectOf(2, 1, { beads: { 0: { 0: OLD, 1: OTHER } } })
  const lookOf = (shown?: { hex: string }, dims = true) => ({ beads: new Map([[frameIdIn(project), { 0: { 0: OLD } }]]), shown, dims })
  /** The colors the two beads are drawn in since the last look; a faded bead is a kept bitmap. */
  const drawnIn = (cells: ReturnType<typeof recordingContext>) => {
    const fills = cells.named('fillRect').map(({ fillStyle }) => fillStyle)
    const drawn = { colors: [OLD, OTHER, NEW].filter((color) => fills.includes(color)), faded: cells.named('drawImage').length }
    cells.calls.length = 0
    return drawn
  }

  async function mountCells() {
    const cells = recordingContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
      return (this.dataset.testid === 'project-surface-cells' ? cells : context).context as unknown as CanvasRenderingContext2D
    } as never)
    const { wrapper } = await mountSurface(project)
    const fade = () => wrapper.get<HTMLCanvasElement>('[data-testid="project-surface-look"]').element
    drawnIn(cells)
    return { wrapper, cells, fade }
  }

  it('dims the beads that stay, shows the color pointed at on the others, and draws all as it was once it is over', async () => {
    const { wrapper, cells } = await mountCells()
    await wrapper.setProps({ replaceLook: lookOf() })
    expect(drawnIn(cells)).toEqual({ colors: [OLD], faded: 1 })
    await wrapper.setProps({ replaceLook: lookOf({ hex: NEW }) })
    expect(drawnIn(cells)).toEqual({ colors: [NEW], faded: 1 })
    await wrapper.setProps({ replaceLook: undefined })
    expect(drawnIn(cells)).toEqual({ colors: [OLD, OTHER], faded: 0 })
  })

  it('draws no bead again to trace the ones of a row in a list', async () => {
    const { wrapper, cells } = await mountCells()
    context.calls.length = 0
    await wrapper.setProps({ replaceLook: lookOf(undefined, false) })
    expect(cells.calls).toEqual([])
    expect(context.named('stroke').map(({ strokeStyle }) => strokeStyle)).toContain(PROJECT_THEMES.contrast.outline)
  })

  it.each([{ reduced: false }, { reduced: true }])('fades the dim in over the drawing before it, and with reduced motion ($reduced) at once', async ({ reduced }) => {
    fakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.stubGlobal('matchMedia', fakeMatchMedia({ '(prefers-reduced-motion: reduce)': reduced }).matchMedia)
    const runFrames = fakeFrames()
    const { wrapper, fade } = await mountCells()
    runFrames()
    const beads = { ...lookOf() }
    await wrapper.setProps({ replaceLook: beads })
    expect(fade().style.display).toBe(reduced ? 'none' : '')
    if (reduced) return
    runFrames()
    runFrames()
    await nextTick()
    expect(fade().classList).toContain('project-surface__canvas--leaving')
    vi.advanceTimersByTime(400)
    await nextTick()
    expect([fade().style.display, fade().width]).toEqual(['none', 0])

    // The color alone comes with no fade.
    await wrapper.setProps({ replaceLook: { ...beads, shown: { hex: NEW } } })
    expect(fade().style.display).toBe('none')
  })
})
