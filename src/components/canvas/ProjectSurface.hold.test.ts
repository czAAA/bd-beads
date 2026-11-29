import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { FRAME_ID } from '../../testUtils/frameId'
import ProjectSurface from './ProjectSurface.vue'
import { createProject } from '../../domain/createProject'
import { DRAG_SLOP_PX } from '../../domain/dragSlop'
import { CANVAS_HOLD_MS } from '../../domain/hold'
import { MIRROR_OFF } from '../../domain/mirror'
import { toolCapabilities, type ToolCapabilities } from '../../domain/tool'
import { recordingContext } from '../../testUtils/recordingContext'

// What a held press becomes on the real pointer events (spec 1072, tickets 1065, 1268): the drawing pointer, lifted
// still after the hold's length, asks for its press to be dropped and for the Radial toolbox. The rule itself is
// `pressBecomes`'s test.
const project = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 20, height: 20, unit: 'beads' } })

function rectOf(left: number, top: number, width: number, height: number): DOMRect {
  return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }
}

beforeEach(() => {
  clock = 0
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recordingContext().context as unknown as CanvasRenderingContext2D)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return this.classList.contains('project-surface') ? rectOf(0, 0, 1000, 800) : rectOf(0, 0, 0, 0)
  })
})

afterEach(() => {
  // A lift that opened the ring eats the next click until a press comes (swallowNextClick).
  document.dispatchEvent(new Event('pointerdown'))
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const can = (on: Partial<ToolCapabilities> = {}): ToolCapabilities => ({ ...toolCapabilities(undefined), ...on })
const PAINT = can({ tool: 'paint' })

/** The events' own time, in ms, which decides a hold. */
let clock = 0

/** Sends an event to the surface, stamped with the clock; `merged` are the moves the browser merged into it. */
async function send(surface: { element: Element }, type: string, init: Record<string, unknown>, merged?: Record<string, unknown>[]) {
  const stamped = (own: Record<string, unknown>) => Object.defineProperty(new PointerEvent(type, { bubbles: true, cancelable: true, ...own }), 'timeStamp', { value: 1000 + clock })
  const event = stamped(init)
  // Vue ignores an event of the very millisecond its listener was attached in, as a quick test's first one is.
  Object.assign(event, { _vts: Date.now() + 1 })
  if (merged) Object.defineProperty(event, 'getCoalescedEvents', { value: () => merged.map(stamped) })
  surface.element.dispatchEvent(event)
  await nextTick()
}

/** Time passes, then the pointer lifts where `init` says. */
async function liftAfter(surface: { element: Element }, ms: number, init: Record<string, unknown>) {
  clock += ms
  await send(surface, 'pointerup', init)
}

/** The surface with the hold on, and what it reported upward about the hold and the ring, in order. */
async function mountSurface(extra: Record<string, unknown> = {}) {
  const said: unknown[][] = []
  const wrapper = mount(ProjectSurface, {
    props: {
      project,
      zoom: 1,
      scroll: { x: 0, y: 0 },
      tools: PAINT,
      inputMode: 'pen',
      holdOpens: true,
      onHold: (...at: unknown[]) => said.push(['hold', ...at]),
      onDropPress: () => said.push(['drop-press']),
      onCloseToolbox: () => said.push(['close-toolbox']),
      onOpenToolbox: (...where: unknown[]) => said.push(['open-toolbox', ...where]),
      ...extra,
    },
    attachTo: document.body,
  })
  await nextTick()
  await nextTick()
  return { wrapper, surface: wrapper.get('[data-testid="project-surface"]'), said }
}

/** A bead's middle on screen: a bead is 20 px at zoom 1. */
const bead = (row: number, column: number) => ({ clientX: column * 20 + 10, clientY: row * 20 + 10 })
const AT = bead(3, 5)
const POINT = { x: AT.clientX, y: AT.clientY }
const PEN = { pointerType: 'pen', isPrimary: true, pointerId: 2 }
const FINGER = { pointerType: 'touch', isPrimary: true, pointerId: 3 }
const MOUSE = { pointerType: 'mouse', isPrimary: true, pointerId: 1 }
const DOWN = { button: 0, buttons: 1 }

/** An area of 2 x 3 beads at (1, 1), its box (20, 20) to (80, 60) on screen: a point inside it, on the bead (1, 2), and
 * one on its bottom-left handle. */
const SELECT = can({ tool: 'select', selects: true, selectsAnywhere: true })
const AREA = { top: 1, left: 1, rows: 2, columns: 3 }
const INSIDE = { clientX: 50, clientY: 30 }
const ON_HANDLE = { clientX: 13, clientY: 67 }

/** What a still press lifted after the hold's length reports: the hairline goes, the press is dropped, then the ring is
 * asked for where it was pressed, on the bead position under it. */
const OPENED = [['hold', POINT], ['hold'], ['drop-press'], ['open-toolbox', POINT, { row: 3, column: 5, layer: FRAME_ID }]]
/** A press that stayed the tool's: its hairline came and went. */
const THE_TOOLS = [['hold', POINT], ['hold']]
const right = (px: number) => ({ clientX: AT.clientX + px, clientY: AT.clientY })
const TOOLS = [
  can({ tool: 'paint' }),
  can({ tool: 'fill', nearestOnPress: true }),
  can({ tool: 'select', selects: true, selectsAnywhere: true }),
  can({ tool: 'piece', selects: true }),
  can({ tool: 'erase' }),
  can({ tool: 'hand', moves: true }),
  can({ tool: 'paint', picking: true }),
]
/** The two drawing pointers: the pen in Pen mode, the finger in Mouse mode. */
const DRAWING = [[PEN, 'pen'], [FINGER, 'mouse']] as const

describe('ProjectSurface: a still press lifted after the hold opens the Radial toolbox (tickets 1065, 1268)', () => {
  it.each(DRAWING)('under every tool with the drawing pointer ($pointerType): nothing until the lift, then the ring', async (pointer, inputMode) => {
    for (const tools of TOOLS) {
      const { wrapper, surface, said } = await mountSurface({ tools, inputMode })
      await send(surface, 'pointerdown', { ...AT, ...pointer, ...DOWN })
      expect(said, tools.tool).toEqual([['hold', POINT]])
      await liftAfter(surface, CANVAS_HOLD_MS, { ...AT, ...pointer })
      expect(said, tools.tool).toEqual(OPENED)
      // The Hand's pan is dropped with the rest.
      expect(surface.classes()).not.toContain('project-surface--dragging')
      wrapper.unmount()
    }
  })

  it('never times the pointer that moves the Canvas, nor a mouse\'s left button', async () => {
    for (const [pointer, inputMode] of [[FINGER, 'pen'], [PEN, 'mouse'], [MOUSE, 'mouse'], [MOUSE, 'pen']] as const) {
      const { wrapper, surface, said } = await mountSurface({ inputMode })
      await send(surface, 'pointerdown', { ...AT, ...pointer, ...DOWN })
      await liftAfter(surface, CANVAS_HOLD_MS * 10, { ...AT, ...pointer })
      expect(said, `${pointer.pointerType} in ${inputMode} mode`).toEqual([])
      wrapper.unmount()
    }
  })

  it('starts the tool at the press and shows the hairline\'s point at once', async () => {
    const { wrapper, surface, said } = await mountSurface()
    await send(surface, 'pointerdown', { ...AT, ...PEN, ...DOWN })
    expect(wrapper.emitted('cell-primary-down')).toEqual([[3, 5, FRAME_ID]])
    expect(said).toEqual([['hold', POINT]])
    wrapper.unmount()
  })

  it('a still press lifted before the hold\'s length is the tool\'s tap', async () => {
    const { wrapper, surface, said } = await mountSurface()
    await send(surface, 'pointerdown', { ...AT, ...PEN, ...DOWN })
    await liftAfter(surface, CANVAS_HOLD_MS - 1, { ...AT, ...PEN })
    expect(said).toEqual(THE_TOOLS)
    wrapper.unmount()
  })

  it.each([100, CANVAS_HOLD_MS * 3])('a move of the drag slop %i ms after the press is the tool\'s drag, and its lift opens nothing', async (after) => {
    const { wrapper, surface, said } = await mountSurface()
    await send(surface, 'pointerdown', { ...AT, ...PEN, ...DOWN })
    clock += after
    await send(surface, 'pointermove', { ...right(DRAG_SLOP_PX), ...PEN, buttons: 1 })
    expect(said).toEqual(THE_TOOLS)
    await send(surface, 'pointermove', { ...bead(3, 7), ...PEN, buttons: 1 })
    await liftAfter(surface, CANVAS_HOLD_MS * 10, { ...bead(3, 7), ...PEN })
    expect(wrapper.emitted('cells-primary-move')).toEqual([[[{ row: 3, column: 6, layer: FRAME_ID }, { row: 3, column: 7, layer: FRAME_ID }]]])
    expect(said).toEqual(THE_TOOLS)
    wrapper.unmount()
  })

  it('a rest past the hold then a drag selects (Select)', async () => {
    const { wrapper, surface, said } = await mountSurface({ tools: SELECT })
    await send(surface, 'pointerdown', { ...AT, ...PEN, ...DOWN })
    clock += CANVAS_HOLD_MS + 50
    await send(surface, 'pointermove', { ...bead(6, 9), ...PEN, buttons: 1 })
    await liftAfter(surface, 0, { ...bead(6, 9), ...PEN })
    expect(wrapper.emitted('cell-primary-move')).toEqual([[6, 9]])
    expect(said).toEqual(THE_TOOLS)
    wrapper.unmount()
  })

  it('a wobble short of the drag slop is still a still press', async () => {
    const { wrapper, surface, said } = await mountSurface()
    await send(surface, 'pointerdown', { ...AT, ...PEN, ...DOWN })
    await send(surface, 'pointermove', { ...right(DRAG_SLOP_PX - 1), ...PEN, buttons: 1 })
    await liftAfter(surface, CANVAS_HOLD_MS, { ...right(DRAG_SLOP_PX - 1), ...PEN })
    expect(said).toEqual(OPENED)
    wrapper.unmount()
  })

  it('a move merged into a later one counts by its own place (ticket 1267): out and back is a drag', async () => {
    const { wrapper, surface, said } = await mountSurface()
    await send(surface, 'pointerdown', { ...AT, ...PEN, ...DOWN })
    await send(surface, 'pointermove', { ...right(1), ...PEN, buttons: 1 }, [{ ...right(DRAG_SLOP_PX), ...PEN }, { ...right(1), ...PEN }])
    await liftAfter(surface, CANVAS_HOLD_MS, { ...right(1), ...PEN })
    expect(said).toEqual(THE_TOOLS)
    wrapper.unmount()
  })

  it('a lift made inside the hold but heard long after is a tap: the events\' own times decide (ticket 1267)', async () => {
    vi.useFakeTimers()
    const { wrapper, surface, said } = await mountSurface()
    await send(surface, 'pointerdown', { ...AT, ...PEN, ...DOWN })
    vi.advanceTimersByTime(CANVAS_HOLD_MS * 10)
    await liftAfter(surface, CANVAS_HOLD_MS - 20, { ...AT, ...PEN })
    expect(said).toEqual(THE_TOOLS)
    wrapper.unmount()
  })

  it('a lift the drag slop away, with no move heard, is the tool\'s', async () => {
    const { wrapper, surface, said } = await mountSurface()
    await send(surface, 'pointerdown', { ...AT, ...PEN, ...DOWN })
    await liftAfter(surface, CANVAS_HOLD_MS, { ...right(DRAG_SLOP_PX), ...PEN })
    expect(said).toEqual(THE_TOOLS)
    wrapper.unmount()
  })

  it('a second finger (a pinch) makes the press no ring\'s, heard on the surface or told by the shell', async () => {
    const heard = await mountSurface({ inputMode: 'mouse' })
    await send(heard.surface, 'pointerdown', { ...AT, ...FINGER, ...DOWN })
    await send(heard.surface, 'pointerdown', { ...bead(8, 8), pointerType: 'touch', isPrimary: false, pointerId: 4, ...DOWN })
    await liftAfter(heard.surface, CANVAS_HOLD_MS, { ...AT, ...FINGER })
    expect(heard.said).toEqual(THE_TOOLS)
    heard.wrapper.unmount()

    // In the app the pinch takes the second finger before the surface hears it (usePinchPan).
    const told = await mountSurface({ inputMode: 'mouse', holdEnds: 0 })
    await send(told.surface, 'pointerdown', { ...AT, ...FINGER, ...DOWN })
    await told.wrapper.setProps({ holdEnds: 1 })
    await liftAfter(told.surface, CANVAS_HOLD_MS, { ...AT, ...FINGER })
    expect(told.said).toEqual(THE_TOOLS)
    told.wrapper.unmount()
  })

  it('a cancelled press opens nothing, however long it was still', async () => {
    const { wrapper, surface, said } = await mountSurface()
    await send(surface, 'pointerdown', { ...AT, ...PEN, ...DOWN })
    clock += CANVAS_HOLD_MS * 10
    await send(surface, 'pointercancel', { ...PEN })
    expect(said).toEqual(THE_TOOLS)
    wrapper.unmount()
  })

  it('eats the click the lifting finger makes, and no later one', async () => {
    const { wrapper, surface } = await mountSurface()
    let clicks = 0
    const count = () => (clicks += 1)
    document.body.addEventListener('click', count)
    await send(surface, 'pointerdown', { ...AT, ...PEN, ...DOWN })
    await liftAfter(surface, CANVAS_HOLD_MS, { ...AT, ...PEN })
    document.body.click()
    document.body.click()
    expect(clicks).toBe(1)
    document.body.removeEventListener('click', count)
    wrapper.unmount()
  })

  it('a still press by the edge scrolls nothing; the drag it becomes does (ticket 1268)', async () => {
    const frames: (() => void)[] = []
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => frames.push(run))
    vi.stubGlobal('cancelAnimationFrame', () => {})
    const { wrapper, surface } = await mountSurface({ tools: SELECT })
    // The surface is 1000 x 800: by its right edge.
    const edge = { clientX: 995, clientY: 400 }
    const frame = async () => {
      frames.splice(0).forEach((run) => run())
      await nextTick()
    }
    await send(surface, 'pointerdown', { ...edge, ...PEN, ...DOWN })
    await send(surface, 'pointermove', { ...edge, clientX: 996, ...PEN, buttons: 1 })
    await frame()
    expect(wrapper.emitted('carry')).toBeUndefined()
    await send(surface, 'pointermove', { ...edge, clientY: 400 + DRAG_SLOP_PX, ...PEN, buttons: 1 })
    await frame()
    expect(wrapper.emitted('carry')).toBeDefined()
    wrapper.unmount()
  })

  it('never times a press a handle takes: the Selection\'s', async () => {
    const { wrapper, surface, said } = await mountSurface({ tools: SELECT, selection: AREA })
    await send(surface, 'pointerdown', { ...ON_HANDLE, ...PEN, ...DOWN })
    await liftAfter(surface, CANVAS_HOLD_MS * 10, { ...ON_HANDLE, ...PEN })
    expect(wrapper.emitted('selection-press')!.map(([target]) => target)).toEqual([{ kind: 'handle', edges: ['bottom', 'left'] }])
    expect(wrapper.emitted('selection-release')).toHaveLength(1)
    expect(said).toEqual([])
    wrapper.unmount()
  })
})

describe('ProjectSurface: a still press inside an area (tickets 1084, 1268)', () => {
  /** The same as anywhere else, on the bead position pressed. */
  const INSIDE_POINT = { x: INSIDE.clientX, y: INSIDE.clientY }
  const OPENED_INSIDE = [['hold', INSIDE_POINT], ['hold'], ['drop-press'], ['open-toolbox', INSIDE_POINT, { row: 1, column: 2, layer: FRAME_ID }]]
  const MIRROR_MODE = { tools: can({ tool: 'select', selects: true, marksArea: true }), mirror: { ...MIRROR_OFF, mode: 'mirror' as const, place: { layer: 'canvas' as const, area: { row: 1, column: 1, rows: 2, columns: 3 } } } }
  const AREAS = [
    ['the Selection', { tools: SELECT, selection: AREA }],
    ['the Mirror\'s Area in Mirror mode', MIRROR_MODE],
  ] as const

  it.each(AREAS)('lifted still inside %s after the hold, the move is dropped and the ring asked for; the lift releases nothing', async (_name, extra) => {
    const { wrapper, surface, said } = await mountSurface(extra)
    await send(surface, 'pointerdown', { ...INSIDE, ...PEN, ...DOWN })
    expect(wrapper.emitted('selection-press')).toEqual([[{ kind: 'inside' }, { row: 1, column: 2 }]])
    await liftAfter(surface, CANVAS_HOLD_MS, { ...INSIDE, ...PEN })
    expect(said).toEqual(OPENED_INSIDE)
    expect(wrapper.emitted('selection-release')).toBeUndefined()
    wrapper.unmount()
  })

  it.each(AREAS)('a rest past the hold then a drag inside %s moves it', async (_name, extra) => {
    const { wrapper, surface, said } = await mountSurface(extra)
    await send(surface, 'pointerdown', { ...INSIDE, ...PEN, ...DOWN })
    clock += CANVAS_HOLD_MS + 50
    await send(surface, 'pointermove', { ...bead(4, 6), ...PEN, buttons: 1 })
    await liftAfter(surface, 0, { ...bead(4, 6), ...PEN })
    expect(said).toEqual([['hold', INSIDE_POINT], ['hold']])
    expect(wrapper.emitted('selection-drag')).toEqual([[{ row: 4, column: 6 }]])
    expect(wrapper.emitted('selection-release')).toHaveLength(1)
    wrapper.unmount()
  })

  it('a quick tap inside is released as today, for the tool\'s own tap', async () => {
    // In Mouse mode the finger is the drawing pointer.
    const { wrapper, surface, said } = await mountSurface({ tools: SELECT, selection: AREA, inputMode: 'mouse' })
    await send(surface, 'pointerdown', { ...INSIDE, ...FINGER, ...DOWN })
    await liftAfter(surface, 100, { ...INSIDE, ...FINGER })
    expect(said).toEqual([['hold', INSIDE_POINT], ['hold']])
    expect(wrapper.emitted('selection-release')).toHaveLength(1)
    wrapper.unmount()
  })

  it('never times a mouse\'s left button inside, nor a press where the ring would not open', async () => {
    for (const [pointer, extra] of [[MOUSE, { inputMode: 'mouse' }], [PEN, { holdOpens: false }]] as const) {
      const { wrapper, surface, said } = await mountSurface({ tools: SELECT, selection: AREA, ...extra })
      await send(surface, 'pointerdown', { ...INSIDE, ...pointer, ...DOWN })
      await liftAfter(surface, CANVAS_HOLD_MS * 10, { ...INSIDE, ...pointer })
      expect(wrapper.emitted('selection-press')).toHaveLength(1)
      expect(wrapper.emitted('selection-release')).toHaveLength(1)
      expect(said).toEqual([])
      wrapper.unmount()
    }
  })
})

describe('ProjectSurface: where the ring would not open', () => {
  it('opens nothing when the ring stops being able to open during the press (the Canvas turned read-only)', async () => {
    const { wrapper, surface, said } = await mountSurface()
    await send(surface, 'pointerdown', { ...AT, ...PEN, ...DOWN })
    await wrapper.setProps({ holdOpens: false })
    await liftAfter(surface, CANVAS_HOLD_MS, { ...AT, ...PEN })
    expect(said).toEqual(THE_TOOLS)
    wrapper.unmount()
  })

  it('times no hold where the ring would not open', async () => {
    const { wrapper, surface, said } = await mountSurface({ holdOpens: false })
    await send(surface, 'pointerdown', { ...AT, ...PEN, ...DOWN })
    await liftAfter(surface, CANVAS_HOLD_MS * 10, { ...AT, ...PEN })
    expect(said).toEqual([])
    wrapper.unmount()
  })
})

describe('ProjectSurface: a press with the ring open moves it there (ticket 1147)', () => {
  /** The surface under an open ring, and what it reported upward about the ring, in order. */
  const underRing = (extra: Record<string, unknown> = {}) => mountSurface({ toolboxOpen: true, ...extra })
  const drawn = (wrapper: Awaited<ReturnType<typeof mountSurface>>['wrapper']) =>
    Object.keys(wrapper.emitted()).filter((name) => /^(cell|cells|selection|frame)-/.test(name) && !/-anchors?$/.test(name))
  const OTHER = bead(8, 12)
  const OTHER_POINT = { x: OTHER.clientX, y: OTHER.clientY }

  it('a still drawing pointer closes the ring at the press and opens it again at its lift, drawing nothing', async () => {
    const { wrapper, surface, said } = await underRing()
    await send(surface, 'pointerdown', { ...OTHER, ...PEN, ...DOWN })
    expect(said).toEqual([['close-toolbox'], ['hold', OTHER_POINT]])
    await liftAfter(surface, CANVAS_HOLD_MS, { ...OTHER, ...PEN })
    expect(said).toEqual([['close-toolbox'], ['hold', OTHER_POINT], ['hold'], ['drop-press'], ['open-toolbox', OTHER_POINT, { row: 8, column: 12, layer: FRAME_ID }]])
    expect(drawn(wrapper)).toEqual([])
    wrapper.unmount()
  })

  it('a tap, or a stroke-long move, only closes it: no tool or handle hears the press', async () => {
    for (const { tools, selection } of [{ tools: PAINT }, { tools: SELECT, selection: AREA }]) {
      const tap = await underRing({ tools, selection })
      await send(tap.surface, 'pointerdown', { ...INSIDE, ...PEN, ...DOWN })
      await liftAfter(tap.surface, 100, { ...INSIDE, ...PEN })
      expect(tap.said).toEqual([['close-toolbox'], ['hold', { x: INSIDE.clientX, y: INSIDE.clientY }], ['hold']])
      expect(drawn(tap.wrapper)).toEqual([])
      tap.wrapper.unmount()

      const stroke = await underRing({ tools, selection })
      await send(stroke.surface, 'pointerdown', { ...ON_HANDLE, ...PEN, ...DOWN })
      await send(stroke.surface, 'pointermove', { ...bead(9, 9), ...PEN, buttons: 1 })
      await send(stroke.surface, 'pointermove', { ...bead(12, 12), ...PEN, buttons: 1 })
      await liftAfter(stroke.surface, CANVAS_HOLD_MS * 10, { ...bead(12, 12), ...PEN })
      expect(stroke.said.map(([name]) => name)).toEqual(['close-toolbox', 'hold', 'hold'])
      expect(drawn(stroke.wrapper).filter((name) => name !== 'cell-hover')).toEqual([])
      stroke.wrapper.unmount()
    }
  })

  it('a right click closes it at the press and opens it where it lifts; a right drag pans with it closed', async () => {
    const click = await underRing()
    await click.surface.trigger('pointerdown', { ...OTHER, ...MOUSE, button: 2, buttons: 2 })
    expect(click.said).toEqual([['close-toolbox']])
    await click.surface.trigger('pointerup', { ...OTHER, ...MOUSE, button: 2 })
    expect(click.said).toEqual([['close-toolbox'], ['open-toolbox', OTHER_POINT, { row: 8, column: 12, layer: FRAME_ID }]])
    click.wrapper.unmount()

    const drag = await underRing()
    await drag.surface.trigger('pointerdown', { ...OTHER, ...MOUSE, button: 2, buttons: 2 })
    await drag.surface.trigger('pointermove', { clientX: OTHER.clientX + 40, clientY: OTHER.clientY, ...MOUSE, buttons: 2 })
    await drag.surface.trigger('pointerup', { clientX: OTHER.clientX + 40, clientY: OTHER.clientY, ...MOUSE, button: 2 })
    expect(drag.said).toEqual([['close-toolbox']])
    expect(drag.wrapper.emitted('pan')).toBeTruthy()
    drag.wrapper.unmount()
  })

  it('tells the ring which presses on it open the ring: the right button and the drawing pointer that times a hold', async () => {
    const { wrapper, surface } = await underRing()
    const opens = (event: Record<string, unknown>, target: Element = surface.element) =>
      (wrapper.vm as unknown as { opensToolbox: (event: PointerEvent) => boolean }).opensToolbox({ ...event, target } as unknown as PointerEvent)
    expect(opens({ ...MOUSE, button: 2 })).toBe(true)
    expect(opens({ ...PEN, button: 0 })).toBe(true)
    // A mouse's left click, the finger that moves the Canvas in Pen mode, a second finger, and a press off the surface.
    expect(opens({ ...MOUSE, button: 0 })).toBe(false)
    expect(opens({ ...FINGER, button: 0 })).toBe(false)
    expect(opens({ ...PEN, isPrimary: false, pointerType: 'touch', button: 0 })).toBe(false)
    expect(opens({ ...MOUSE, button: 2 }, document.body)).toBe(false)
    wrapper.unmount()
  })
})
