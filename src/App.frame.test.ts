import { frameIdIn } from './testUtils/frameId'
import { afterEach, describe, expect, it } from 'vitest'
import { frameWeave } from './domain/layerWeave'
import { weaveSettings } from './domain/weave'
import { flushPromises, mount } from '@vue/test-utils'
import App from './App.vue'
import ProjectSurface from './components/canvas/ProjectSurface.vue'
import { withColors, type FrameSheet, type Rect } from './domain/canvas'
import { changeFrame } from './domain/changeFrame'
import { createProject } from './domain/createProject'
import type { Project } from './domain/project'
import { loadProjects, saveProjects } from './services/libraryStore'
import { hoverBead, pressBead } from './testUtils/beads'
import { frameById } from './domain/layerRecord'
import { coversOf } from './domain/sheets'
import { rowProgressOf, rowProgressPosition } from './domain/rowProgress'
import { frameSheetOf, withLayers } from './testUtils/layerFields'
import { defaultColorOf } from './testUtils/defaultColors'
import { firstOf, SECOND, twoFrames } from './testUtils/twoFrames'

/** Edit Frame's wiring (tickets 233, 417, ADRs 0026, 0046, 0054): each control reaches the flow once. Its rules live in
 * `useFrameFlow`, `FramePanel` and `changeFrame`'s tests, one level each (ticket 0599, docs/testing.md). */

const RED = defaultColorOf('red').hex

afterEach(() => {
  document.body.innerHTML = ''
})

function unframedProject(): Project {
  const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Sketch', size: { width: 4, height: 4, unit: 'beads' } })
  return withLayers(base, {
frame: undefined,
    beads: withColors({}, [
      { row: 2, column: 3, color: RED },
      { row: 3, column: 3, color: RED },
      { row: 3, column: 5, color: RED },
    ]),
})
}

async function mountOpen(project = unframedProject()) {
  saveProjects([project])
  const wrapper = mount(App, { attachTo: document.body })
  await flushPromises()
  return wrapper
}

async function key(init: KeyboardEventInit) {
  window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }))
  await flushPromises()
}

/** The edit pencil above the Frame's top-right corner (tickets 452, 473). */
async function toggleEdit(wrapper: Awaited<ReturnType<typeof mountOpen>>) {
  await wrapper.get('[data-testid="frame-edit-toggle"]').trigger('click')
  await flushPromises()
}

/** The sheet's ··· button: opens the Frame's settings popover, which is no part of the pencil (tickets 510, 1222). */
async function toggleBar(wrapper: Awaited<ReturnType<typeof mountOpen>>) {
  await wrapper.get('[data-testid="margin-frame-tools"]').trigger('click')
  await flushPromises()
}

const surface = (wrapper: Awaited<ReturnType<typeof mountOpen>>) => wrapper.find('[data-testid="project-surface"]')
/** The rectangle of the saved Frame, its beads aside: its own rows and columns, and the Canvas position it starts on (the
 * place its centre lies at, spec 1234). */
const savedFrame = () => {
  const [project] = loadProjects()
  const frame = project && (frameSheetOf(project) as (FrameSheet & { centre?: unknown }) | undefined)
  if (!frame || !project) return undefined
  const { beads: _beads, name: _name, technique: _technique, centre: _centre, ...rectangle } = frame
  const { row, column } = coversOf(project)[0].frame
  return { row, column, ...rectangle }
}

/** The sketch with a Frame made round the beads in `rectangle`: they are the Frame's own (Frame from Selection). */
const framedAround = (rectangle: Rect): Project => {
  const made = changeFrame(unframedProject(), { make: rectangle }, frameIdIn(unframedProject()))
  if (made.kind !== 'changed') throw new Error('expected a Frame')
  return made.project
}
const framedProject = (): Project => framedAround({ row: 2, column: 3, rows: 2, columns: 3 })
/** A Frame big enough to step every edge in and out (ticket 473). */
const bigFramedProject = (): Project => framedAround({ row: 1, column: 2, rows: 5, columns: 5 })
/** Whether the Frame settings popover is up (tickets 473, 1222). */
const editing = (wrapper: Awaited<ReturnType<typeof mountOpen>>) => wrapper.find('[data-testid="frame-popover"]').exists()

describe('Edit Frame', () => {
  it('opens from the sheet\'s ··· button, apart from the pencil, and closes for Menu (tickets 473, 475, 510, 1222)', async () => {
    const wrapper = await mountOpen(framedProject())
    await toggleEdit(wrapper)
    expect(editing(wrapper)).toBe(false)
    await toggleBar(wrapper)
    expect(editing(wrapper)).toBe(true)
    await wrapper.get('[data-testid="strip-menu"]').trigger('click')
    await flushPromises()
    expect(editing(wrapper)).toBe(false)
  })

  it('carries each control of the popover to the Project: an edge, a typed size and Rotate (tickets 471, 473, 1222)', async () => {
    const wrapper = await mountOpen(bigFramedProject())
    await toggleBar(wrapper)
    await wrapper.get('[data-testid="frame-popover-size"] [aria-expanded]').trigger('click')
    await wrapper.get('[data-testid="frame-edge-right-out"]').trigger('click')
    await flushPromises()
    expect(savedFrame()).toEqual({ row: 1, column: 2, rows: 5, columns: 6 })
    await wrapper.get('[data-testid="frame-size-width"]').setValue('9')
    const field = wrapper.get('[data-testid="frame-size-height"]')
    await field.setValue('7')
    await field.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(savedFrame()).toMatchObject({ rows: 7, columns: 9 })
    await wrapper.get('[data-testid="margin-frame-tools-rotate"]').trigger('click')
    await flushPromises()
    expect(savedFrame()).toMatchObject({ quarterTurns: 1 })
  })

  it('stays open over the Replace color strip its Beads needed opens, which changes its beads alone (ticket 1471)', async () => {
    const wrapper = await mountOpen(framedProject())
    const frame = loadProjects()[0]!.layers[1]
    await toggleBar(wrapper)
    await wrapper.get('[data-testid="bead-quantities"] [aria-expanded="false"]').trigger('click')
    const opener = wrapper.get('[data-testid="quantity-row"] button')
    await opener.trigger('click')
    await flushPromises()
    const color = wrapper.get('[data-testid="replace-strip-color"][aria-pressed="false"]')
    for (const type of ['pointerdown', 'click']) await color.trigger(type)
    await flushPromises()
    expect(editing(wrapper)).toBe(true)
    expect(loadProjects()[0]!.layers[1]!.beads).not.toEqual(frame!.beads)

    await opener.trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-replace-strip]').exists()).toBe(false)
    expect(editing(wrapper)).toBe(true)
  })

  it('moves the Frame from the Move handle, by its arrows and by a drag it hands to the canvas (tickets 452, 455)', async () => {
    const wrapper = await mountOpen(framedProject())
    await toggleEdit(wrapper)
    const handle = () => wrapper.get('[data-testid="frame-move-handle"]')
    await handle().trigger('keydown', { key: 'ArrowRight' })
    expect(savedFrame()).toEqual({ row: 2, column: 4, rows: 2, columns: 3 })

    await handle().trigger('pointerdown', { button: 0, buttons: 1, isPrimary: true, pointerId: 1 })
    await hoverBead(wrapper, { row: 1, column: 4 }, { buttons: 1 })
    await surface(wrapper).trigger('pointerup')
    await flushPromises()
    expect(savedFrame()).not.toEqual({ row: 2, column: 4, rows: 2, columns: 3 })
  })

  it('removes the Frame from its sheet on confirm, the sheet going with it', async () => {
    const wrapper = await mountOpen(framedProject())
    // On this small Frame's narrow sheet Remove Frame is in the Frame tools menu (ticket 1195).
    await toggleBar(wrapper)
    await wrapper.get('[data-testid="margin-frame-tools-remove"]').trigger('click')
    expect(savedFrame()).toBeDefined()
    await wrapper.get('[data-testid="confirm-modal-confirm"]').trigger('click')
    await flushPromises()
    expect(savedFrame()).toBeUndefined()
    expect(wrapper.find('[data-testid="margin-sheet"]').exists()).toBe(false)
  })
})

describe('A Frame made on the canvas from a panel (ticket 1222)', () => {
  it('selects a frame from the Export panel: once one is set the notice goes and Export comes back (ticket 0847)', async () => {
    const wrapper = await mountOpen()
    await wrapper.get('[data-testid="strip-export"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="export-select-frame"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="export-panel"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="select-frame"]').exists()).toBe(true)

    await pressBead(wrapper, 0)
    await hoverBead(wrapper, 1, { buttons: 1 })
    await wrapper.find('.app-shell').trigger('mouseup')
    await flushPromises()

    expect(savedFrame()).toMatchObject({ rows: 1, columns: 2 })
    expect(wrapper.find('[data-testid="select-frame"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="export-panel"] [data-testid="export-png"]').exists()).toBe(true)
  })
})

describe('Row progress follows the Frame (tickets 411, 426, 443)', () => {
  const savedProgress = () => rowProgressOf(loadProjects()[0], frameIdIn(loadProjects()[0]))

  it('asks before Reset progress, then takes the rows back to the first (ticket 455)', async () => {
    const wrapper = await mountOpen(withLayers(unframedProject(), { frame: { technique: 'loom' as const, row: 2, column: 3, rows: 2, columns: 3, beads: {} } }))
    await wrapper.get('[data-testid="margin-progress-next"]').trigger('click')
    expect((savedProgress())).toBe(1)

    await wrapper.get('[data-testid="margin-progress-strip-reset"]').trigger('click')
    expect(wrapper.find('[data-testid="reset-progress-modal"]').exists()).toBe(true)
    await wrapper.get('[data-testid="confirm-modal-cancel"]').trigger('click')
    expect((savedProgress())).toBe(1)

    await wrapper.get('[data-testid="margin-progress-strip-reset"]').trigger('click')
    await wrapper.get('[data-testid="confirm-modal-confirm"]').trigger('click')
    await flushPromises()
    expect(savedProgress()).toBe(0)
  })
})

describe('the margin sheet (ticket 0657, MarginSheet card)', () => {
  const sheetProject = () => (withLayers(unframedProject(), { frame: { technique: 'loom' as const, row: 2, column: 3, rows: 2, columns: 3, beads: {} } }))

  it('acts on the Frame whose sheet was pressed, never on the other', async () => {
    const project = twoFrames()
    const wrapper = await mountOpen(project)
    const second = wrapper.get(`[data-testid="margin-sheet"][data-frame="${SECOND}"]`)
    await second.get('[data-testid="margin-progress-next"]').trigger('click')
    await second.get('[data-testid="margin-frame-tools"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="margin-frame-tools-rotate"]').trigger('click')
    await flushPromises()

    const saved = loadProjects()[0]!
    expect([firstOf(saved), SECOND].map((id) => rowProgressPosition(saved, id).current)).toEqual([0, 1])
    expect(frameById(saved, firstOf(saved))).toEqual(frameById(project, firstOf(project)))
    expect(frameById(saved, SECOND)).not.toEqual(frameById(project, SECOND))
  })

  it('expands the Frame from its first button, into its sheet, the Tool pill kept on its edge and the Row progress strip on the sheet, and Escape goes back, each announced (tickets 1169, 1176, 1259)', async () => {
    const wrapper = await mountOpen(sheetProject())
    const surface = () => wrapper.findComponent(ProjectSurface)
    await wrapper.get('[data-testid="margin-expand-frame"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="announcer"]').text()).toBe('Frame expanded')
    expect(wrapper.get('[data-testid="margin-expand-frame"]').attributes('aria-label')).toBe('Back to the Canvas')
    expect(wrapper.get('[data-testid="tool-pill-layer"]').attributes('inert')).toBeUndefined()
    const pill = () => wrapper.get('[data-testid="tool-pill"]').attributes('data-position')
    expect(pill()).toBe('bottom')
    // A move while expanded holds until Back to the Canvas, the device's own edge left as it was.
    await wrapper.get('[data-testid="tool-pill-grip"]').trigger('keydown', { key: 'ArrowRight' })
    expect(pill()).toBe('right')
    expect(wrapper.get('.margin-rails__area').classes()).toContain('margin-rails__area--right')
    // The expanded sheet stands in the sheet's place, and the surface draws the paper under them.
    expect(wrapper.find('[data-testid="margin-rails"]').exists()).toBe(true)
    expect(surface().props('expanded')).toBeDefined()
    await key({ key: 'Escape' })
    expect(wrapper.get('[data-testid="announcer"]').text()).toBe('Back to the Canvas')
    expect(wrapper.get('[data-testid="margin-expand-frame"]').attributes('aria-label')).toBe('Expand the Frame')
    expect(wrapper.find('[data-testid="margin-progress-strip"]').exists()).toBe(true)
    expect(surface().props('expanded')).toBeUndefined()
    expect(pill()).toBe('bottom')
  })

  it('opens the Export panel from the Frame tools menu where its sheet is too narrow for the Export button (ticket 1195)', async () => {
    const wrapper = await mountOpen(sheetProject())
    await wrapper.get('[data-testid="margin-frame-tools"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="margin-frame-tools-export"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="export-panel"]').exists()).toBe(true)
  })

  it('sets the Frame\'s Drop from its chip\'s stepper in the sheet\'s band (tickets 0698, 1258)', async () => {
    const wrapper = await mountOpen(withLayers(unframedProject(), { frame: { technique: 'brick' as const, row: 2, column: 3, rows: 2, columns: 20, beads: {} } }))
    // Zoomed in twice, the sheet is full (from 100% since ticket 1213) and wide enough for the name and its chips.
    for (const _ of [1, 2]) {
      await wrapper.get('[data-testid="zoom-in"]').trigger('click')
      await flushPromises()
    }
    await wrapper.get('[data-testid="margin-brick-drop-edit"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="margin-brick-drop-stepper-more"]').trigger('click')
    await flushPromises()
    expect(weaveSettings(frameWeave(loadProjects()[0]!, frameIdIn(loadProjects()[0])))).toEqual({ brickDrop: 2 })
  })
})
