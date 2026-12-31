import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { FRAME_ID } from '../../testUtils/frameId'
import ProjectSurface from './ProjectSurface.vue'
import { createProject } from '../../domain/createProject'
import { withFrameSheet } from '../../domain/frameSheet'
import type { FrameId } from '../../domain/grid'
import { CANVAS_HOLD_MS } from '../../domain/hold'
import { toolCapabilities, type ToolCapabilities } from '../../domain/tool'
import type { SheetArea } from '../../composables/tools/selectionBarPlacement'
import { recordingContext } from '../../testUtils/recordingContext'
import { fakeFrames } from '../../testUtils/fakeClock'

const project = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 20, height: 20, unit: 'beads' } })
const noFrame = withFrameSheet(project, undefined, { frame: FRAME_ID })

function rectOf(width: number, height: number): DOMRect {
  return { left: 0, top: 0, width, height, right: width, bottom: height, x: 0, y: 0, toJSON: () => ({}) }
}

let clock = 0

beforeEach(() => {
  clock = 1000
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recordingContext().context as unknown as CanvasRenderingContext2D)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return this.classList.contains('project-surface') ? rectOf(1000, 800) : rectOf(0, 0)
  })
})

afterEach(() => {
  // A lift that opened the ring eats the next click until a press comes (swallowNextClick).
  document.dispatchEvent(new Event('pointerdown'))
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const can = (on: Partial<ToolCapabilities> = {}): ToolCapabilities => ({ ...toolCapabilities(undefined), ...on })
const PAINT = can({ tool: 'paint' })
const SELECT = can({ tool: 'select', selects: true, selectsAnywhere: true })
const HAND = can({ moves: true })
const AREA = { top: 1, left: 1, rows: 2, columns: 3 }

const FINGER = { pointerType: 'touch', isPrimary: true, pointerId: 1 }
const SECOND_FINGER = { pointerType: 'touch', isPrimary: false, pointerId: 2 }
const PEN = { pointerType: 'pen', isPrimary: true, pointerId: 3 }

/** A bead's middle on screen: a bead is 20 px at zoom 1. */
const bead = (row: number, column: number) => ({ clientX: column * 20 + 10, clientY: row * 20 + 10 })
/** In `AREA`, whose box is (20, 20) to (80, 60) on screen, and on its bottom-left handle. */
const INSIDE = bead(1, 2)
const ON_HANDLE = { clientX: 13, clientY: 67 }

const GESTURE_REPORTS = [
  'cell-primary-down', 'cell-primary-move', 'cells-primary-move', 'pan',
  'frame-press', 'frame-drag', 'frame-release', 'frame-cancel',
  'selection-press', 'selection-drag', 'selection-release', 'selection-resume', 'drop-press', 'open-toolbox',
]

async function mountSurface(extra: Record<string, unknown> = {}) {
  const wrapper = mount(ProjectSurface, { props: { project, zoom: 1, scroll: { x: 0, y: 0 }, tools: PAINT, ...extra }, attachTo: document.body })
  await nextTick()
  await nextTick()
  const surface = wrapper.get('[data-testid="project-surface"]')

  async function send(type: string, init: Record<string, unknown>) {
    const event = Object.defineProperty(new PointerEvent(type, { bubbles: true, cancelable: true, ...init }), 'timeStamp', { value: clock })
    // Vue ignores an event of the very millisecond its listener was attached in, as a quick test's first one is.
    surface.element.dispatchEvent(Object.assign(event, { _vts: Date.now() + 1 }))
    await nextTick()
  }
  const down = (pointer: object, at: object) => send('pointerdown', { ...pointer, ...at, button: 0, buttons: 1 })
  const move = (pointer: object, at: object) => send('pointermove', { ...pointer, ...at, buttons: 1 })
  const up = (pointer: object, at: object) => send('pointerup', { ...pointer, ...at })

  /** Handed over from the Move bar and an area bar's move grip, which lie outside the surface. */
  const grips = wrapper.vm as unknown as { pressMoveHandle(event: PointerEvent, frame: FrameId): void; pressAreaGrip(event: PointerEvent, area: SheetArea): void }
  const press = (pointer: object, at: object) => new PointerEvent('pointerdown', { ...pointer, ...at, button: 0, buttons: 1 })
  const grabFrame = (pointer: object, at: object) => grips.pressMoveHandle(press(pointer, at), FRAME_ID)
  const grabArea = (pointer: object, at: object) => grips.pressAreaGrip(press(pointer, at), 'selection')

  const count = (name: string) => wrapper.emitted(name)?.length ?? 0
  async function reports(act: () => Promise<unknown>): Promise<Record<string, number>> {
    const before = GESTURE_REPORTS.map(count)
    await act()
    return Object.fromEntries(GESTURE_REPORTS.map((name, index) => [name, count(name) - before[index]!] as const).filter(([, more]) => more > 0))
  }
  return { wrapper, send, down, move, up, grabFrame, grabArea, reports }
}

type Surface = Awaited<ReturnType<typeof mountSurface>>

const GESTURES: [name: string, extra: Record<string, unknown>, start: (surface: Surface, pointer: object) => unknown, moves: string, release: Record<string, number>][] = [
  ['a pan', { tools: HAND }, ({ down }, pointer) => down(pointer, bead(8, 8)), 'pan', {}],
  ['a Frame move', {}, ({ grabFrame }, pointer) => grabFrame(pointer, bead(8, 8)), 'frame-drag', { 'frame-release': 1 }],
  ['a Selection move', { tools: SELECT, selection: AREA }, ({ down }, pointer) => down(pointer, INSIDE), 'selection-drag', { 'selection-release': 1 }],
  ['a Selection resize', { tools: SELECT, selection: AREA }, ({ down }, pointer) => down(pointer, ON_HANDLE), 'selection-drag', { 'selection-release': 1 }],
  ['a marking drag', { tools: SELECT }, ({ down }, pointer) => down(pointer, bead(8, 8)), 'cell-primary-move', {}],
  ['a stroke', {}, ({ down }, pointer) => down(pointer, bead(8, 8)), 'cells-primary-move', {}],
]

describe('ProjectSurface: one gesture at a time holds the press (ticket 1554)', () => {
  describe.each(GESTURES)('%s', (_name, extra, start, moves, release) => {
    it.each(['pointerup', 'pointercancel'])('reports its moves and its end on %s, once, and no move after it', async (end) => {
      const surface = await mountSurface(extra)
      await start(surface, FINGER)
      expect(await surface.reports(() => surface.move(FINGER, bead(8, 12)))).toEqual({ [moves]: 1 })
      expect(await surface.reports(() => surface.send(end, { ...FINGER, ...bead(8, 12) }))).toEqual(release)
      expect(await surface.reports(async () => {
        await surface.send('lostpointercapture', FINGER)
        await surface.move(FINGER, bead(8, 14))
      })).toEqual({})
    })
  })

  describe('a Select press', () => {
    it.each([['on a bead', project, bead(8, 8)], ['on empty background', noFrame, { clientX: 990, clientY: 790 }]])('%s marks out the Selection bead by bead and paints no stroke', async (_name, on, at) => {
      const { down, move, reports } = await mountSurface({ project: on, tools: SELECT })
      expect(await reports(() => down(PEN, at))).toEqual({ 'cell-primary-down': 1 })
      expect(await reports(() => move(PEN, bead(8, 12)))).toEqual({ 'cell-primary-move': 1 })
    })

    it('is over once the pointer moves with no button down, and leaves no stroke behind', async () => {
      const { down, send, move, reports } = await mountSurface({ tools: SELECT })
      await down(PEN, bead(8, 8))
      expect(await reports(async () => {
        await send('pointermove', { ...PEN, ...bead(8, 10), buttons: 0 })
        await move(PEN, bead(8, 12))
      })).toEqual({})
    })

    it('refused where no Selection starts still strokes over the beads it goes on to', async () => {
      // Mirror mode marks out no Area on a Frame (ADR 0082).
      const { down, move, reports } = await mountSurface({ tools: { ...SELECT, marksArea: true } })
      expect(await reports(() => down(PEN, bead(8, 8)))).toEqual({})
      expect(await reports(() => move(PEN, bead(8, 12)))).toEqual({ 'cells-primary-move': 1 })
    })
  })

  it('a press refused in the margin leaves a marking drag to the pointer that holds it', async () => {
    const { down, move, reports } = await mountSurface({ tools: SELECT })
    await down(PEN, bead(8, 8))
    // The Frame is 20 beads wide.
    expect(await reports(() => down(FINGER, bead(8, 21)))).toEqual({})
    expect(await reports(() => move(PEN, bead(8, 12)))).toEqual({ 'cell-primary-move': 1 })
  })

  describe('a second finger', () => {
    it('cancels a Frame drag, whose finger then moves and releases nothing', async () => {
      const { grabFrame, down, move, up, reports } = await mountSurface()
      grabFrame(FINGER, bead(8, 8))
      expect(await reports(() => down(SECOND_FINGER, bead(3, 3)))).toEqual({ 'frame-cancel': 1 })
      expect(await reports(async () => {
        await move(FINGER, bead(8, 12))
        await up(FINGER, bead(8, 12))
      })).toEqual({})
    })

    it.each(GESTURES.filter(([name]) => name !== 'a Frame move'))('starts nothing and leaves %s to the first', async (_name, extra, start, moves, release) => {
      const surface = await mountSurface(extra)
      await start(surface, FINGER)
      expect(await surface.reports(() => surface.down(SECOND_FINGER, bead(3, 3)))).toEqual({})
      expect(await surface.reports(() => surface.move(FINGER, bead(8, 12)))).toEqual({ [moves]: 1 })
      expect(await surface.reports(() => surface.up(FINGER, bead(8, 12)))).toEqual(release)
    })

    it('with no Frame presses the bead under it, and a Selection drag goes on', async () => {
      const { down, move, up, reports } = await mountSurface({ project: noFrame, tools: SELECT, selection: { ...AREA, layer: 'canvas' } })
      await down(FINGER, INSIDE)
      expect(await reports(() => down(SECOND_FINGER, bead(8, 8)))).toEqual({ 'cell-primary-down': 1 })
      expect(await reports(() => move(FINGER, bead(8, 12)))).toEqual({ 'selection-drag': 1 })
      expect(await reports(() => up(FINGER, bead(8, 12)))).toEqual({ 'selection-release': 1 })
    })

    it('stops the edge scroll', async () => {
      const runFrames = fakeFrames()
      const { wrapper, down, move } = await mountSurface({ tools: SELECT, selection: AREA })
      await down(FINGER, INSIDE)
      await move(FINGER, { clientX: 999, clientY: 400 })
      await down(SECOND_FINGER, bead(3, 3))
      runFrames()
      expect(wrapper.emitted('carry')).toBeUndefined()
    })
  })

  describe('the pointer that moves the Canvas, landing while the Pencil holds the press', () => {
    it.each([['a stroke', PAINT], ['a marking drag', SELECT]])('takes it from %s: the moves pan', async (_name, tools) => {
      const { down, move, reports } = await mountSurface({ tools, inputMode: 'pen' })
      await down(PEN, bead(8, 8))
      await down(FINGER, bead(3, 3))
      expect(await reports(() => move(PEN, bead(8, 12)))).toEqual({ pan: 1 })
    })

    it('leaves it to a Selection drag', async () => {
      const { down, move, up, reports } = await mountSurface({ tools: SELECT, selection: AREA, inputMode: 'pen' })
      await down(PEN, INSIDE)
      await down(FINGER, bead(10, 10))
      expect(await reports(() => move(PEN, bead(8, 12)))).toEqual({ 'selection-drag': 1 })
      expect(await reports(() => up(PEN, bead(8, 12)))).toEqual({ 'selection-release': 1 })
    })

    it('keeps it when the Pencil lands after: the press reaches the tool, the moves pan', async () => {
      const { down, move, reports } = await mountSurface({ inputMode: 'pen' })
      await down(FINGER, bead(3, 3))
      expect(await reports(() => down(PEN, bead(8, 8)))).toEqual({ 'cell-primary-down': 1 })
      expect(await reports(() => move(PEN, bead(8, 12)))).toEqual({ pan: 1 })
    })
  })

  it.each(['the Frame first', 'the Selection first'])('a Frame and a Selection grabbed at once, %s: the moves are the Frame\'s, and each press gets its one release', async (order) => {
    const { grabFrame, grabArea, move, up, reports } = await mountSurface({ selection: AREA })
    const grabs = [() => grabFrame(PEN, bead(8, 8)), () => grabArea(FINGER, INSIDE)]
    expect(await reports(async () => {
      for (const grab of order === 'the Frame first' ? grabs : grabs.reverse()) grab()
      await move(FINGER, bead(8, 12))
      await up(FINGER, bead(8, 12))
      await up(PEN, bead(8, 8))
    })).toEqual({ 'frame-press': 1, 'frame-drag': 1, 'frame-release': 1, 'selection-press': 1, 'selection-release': 1 })
  })

  it.each(GESTURES.filter(([name]) => ['a Selection move', 'a marking drag', 'a stroke'].includes(name)))('%s the hold\'s ring takes is dropped, not released, and moves nothing after', async (_name, extra, start) => {
    const surface = await mountSurface({ ...extra, inputMode: 'pen', holdOpens: true })
    await start(surface, PEN)
    clock += CANVAS_HOLD_MS
    const at = extra.selection ? INSIDE : bead(8, 8)
    expect(await surface.reports(() => surface.up(PEN, at))).toEqual({ 'drop-press': 1, 'open-toolbox': 1 })
    expect(await surface.reports(() => surface.move(PEN, bead(8, 12)))).toEqual({})
  })

  it.each([['a pan', { tools: HAND }], ['a stroke', {}]])('%s by the edge scrolls nothing', async (_name, extra) => {
    const runFrames = fakeFrames()
    const { wrapper, down, move } = await mountSurface(extra)
    await down(PEN, bead(8, 8))
    await move(PEN, { clientX: 999, clientY: 400 })
    runFrames()
    expect(wrapper.emitted('carry')).toBeUndefined()
  })

  describe('back on the glass', () => {
    const EDGE = { clientX: 998, clientY: 300 }

    it.each([
      ['a marking drag', 'mark', { tools: SELECT }, bead(8, 8), 'cell-primary-move', {}],
      ['a resize', 'resize', { tools: SELECT, selection: AREA }, ON_HANDLE, 'selection-drag', { 'selection-release': 1 }],
    ] as const)('%s goes on, ends as usual, and slides off and back again', async (_name, kind, extra, from, moves, release) => {
      const { wrapper, down, move, up, reports } = await mountSurface(extra)
      await down(PEN, from)
      await move(PEN, EDGE)
      await wrapper.setProps({ selection: { top: 1, left: 1, rows: 14, columns: 19 } })
      expect(await reports(() => up(PEN, EDGE))).toEqual(release)
      for (const _time of ['once', 'twice']) {
        clock += 300
        expect(await reports(() => down(PEN, EDGE))).toEqual({ 'selection-resume': 1, [moves]: 1 })
        expect(wrapper.emitted('selection-resume')!.at(-1)).toEqual([kind])
        expect(await reports(() => move(PEN, bead(8, 12)))).toEqual({ [moves]: 1 })
        await move(PEN, EDGE)
        expect(await reports(() => up(PEN, EDGE))).toEqual(release)
      }
    })

    it('a Selection move is not picked up again', async () => {
      const { wrapper, down, move, up, reports } = await mountSurface({ tools: SELECT, selection: AREA })
      await down(PEN, INSIDE)
      await move(PEN, EDGE)
      await wrapper.setProps({ selection: { ...AREA, left: 17 } })
      await up(PEN, EDGE)
      expect((await reports(() => down(PEN, EDGE)))['selection-resume']).toBeUndefined()
    })
  })
})
