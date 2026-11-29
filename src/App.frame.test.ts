import { frameIdIn } from './testUtils/frameId'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { frameWeave } from './domain/layerWeave'
import { weaveSettings } from './domain/weave'
import { flushPromises, mount } from '@vue/test-utils'
import App from './App.vue'
import ProjectSurface from './components/canvas/ProjectSurface.vue'
import { withColors, type FrameSheet, type Rect } from './domain/canvas'
import { changeFrame } from './domain/changeFrame'
import { createProject } from './domain/createProject'
import type { Project } from './domain/project'
import { designSizes, STARTER_BEAD_ID, starterById, starterProject } from './domain/starters'
import { loadProjects, saveProjects } from './services/libraryStore'
import { hoverBead, pressBead } from './testUtils/beads'
import { pickColor, pressBar, selectAll } from './testUtils/pill'
import { frameIdOf, frameOf } from './domain/layerRecord'
import { coversOf } from './domain/sheets'
import { rowProgressOf } from './domain/rowProgress'
import { frameSheetOf, pointersOf, withLayers } from './testUtils/layerFields'
import { fakeMatchMedia } from './testUtils/fakeMatchMedia'
import { defaultColorOf } from './testUtils/defaultColors'

/** Edit Frame's wiring (tickets 233, 417, ADRs 0026, 0046, 0054): each control reaches the flow once. Its rules live in
 * `useFrameFlow`, `FramePanel` and `changeFrame`'s tests, one level each (ticket 0599, docs/testing.md). */

const RED = defaultColorOf('red').hex

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'en')
})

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

/** The Project panel's button in the Canvas strip, which holds the ways to add a Frame (ticket 1222). */
async function toggleProject(wrapper: Awaited<ReturnType<typeof mountOpen>>) {
  await wrapper.get('[data-testid="strip-project"]').trigger('click')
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
  it('opens and closes from the sheet\'s ··· button, apart from the pencil; Escape or Menu closes it (tickets 473, 475, 510, 1222)', async () => {
    const wrapper = await mountOpen(framedProject())
    const button = () => wrapper.get('[data-testid="margin-frame-tools"]')
    await toggleEdit(wrapper)
    expect(editing(wrapper)).toBe(false)
    await toggleBar(wrapper)
    expect(editing(wrapper)).toBe(true)
    expect(button().attributes('aria-expanded')).toBe('true')
    await toggleBar(wrapper)
    expect(editing(wrapper)).toBe(false)

    await toggleBar(wrapper)
    await key({ key: 'Escape' })
    expect(editing(wrapper)).toBe(false)
    await toggleBar(wrapper)
    await wrapper.get('[data-testid="strip-menu"]').trigger('click')
    await flushPromises()
    expect(editing(wrapper)).toBe(false)
  })

  it('carries each control of the popover to the Project as one Undo step: an edge, a typed size and Rotate (tickets 471, 473, 1222)', async () => {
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
    expect(savedFrame()).toMatchObject({ rows: 7, columns: 9, quarterTurns: 1 })

    for (let step = 0; step < 3; step++) await key({ key: 'z', ctrlKey: true })
    expect(savedFrame()).toEqual({ row: 1, column: 2, rows: 5, columns: 5 })
  })

  it('does not open the bar when a Frame is set from a Selection (ticket 473)', async () => {
    const wrapper = await mountOpen()
    await selectAll(wrapper)
    await pressBar(wrapper, 'frame')
    await flushPromises()
    expect(savedFrame()).toBeDefined()
    expect(editing(wrapper)).toBe(false)
  })

  it('moves the Frame from the Move handle, by its arrows (Shift resizes) and by a drag it hands to the canvas (tickets 452, 455)', async () => {
    const wrapper = await mountOpen(framedProject())
    await toggleEdit(wrapper)
    const handle = () => wrapper.get('[data-testid="frame-move-handle"]')
    await handle().trigger('keydown', { key: 'ArrowRight' })
    expect(savedFrame()).toEqual({ row: 2, column: 4, rows: 2, columns: 3 })
    await handle().trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    await handle().trigger('keydown', { key: 'ArrowDown' })
    expect(savedFrame()).toEqual({ row: 3, column: 4, rows: 2, columns: 4 })

    await handle().trigger('pointerdown', { button: 0, buttons: 1, isPrimary: true, pointerId: 1 })
    await hoverBead(wrapper, { row: 2, column: 4 }, { buttons: 1 })
    await surface(wrapper).trigger('pointerup')
    await flushPromises()
    expect(savedFrame()).not.toEqual({ row: 3, column: 4, rows: 2, columns: 4 })
  })

  /** Remove Frame, from the band or, on this small Frame's narrow sheet, from the Frame tools menu (ticket 1195). */
  async function removeFromSheet(wrapper: Awaited<ReturnType<typeof mountOpen>>) {
    if (!wrapper.find('[data-testid="frame-chrome-remove"]').exists()) {
      await wrapper.get('[data-testid="margin-frame-tools"]').trigger('click')
      await flushPromises()
      await wrapper.get('[data-testid="margin-frame-tools-remove"]').trigger('click')
    } else await wrapper.get('[data-testid="frame-chrome-remove"]').trigger('click')
  }

  it('removes the Frame on confirm and not on Cancel, goes with it, and is closed again for a Frame brought back by Undo', async () => {
    const wrapper = await mountOpen(framedProject())
    await toggleEdit(wrapper)
    await removeFromSheet(wrapper)
    await wrapper.get('[data-testid="confirm-modal-cancel"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="remove-frame-modal"]').exists()).toBe(false)
    expect(savedFrame()).toEqual({ row: 2, column: 3, rows: 2, columns: 3 })

    // The dialog took focus, so the handles closed, as Menu and Project do (ticket 475).
    await toggleEdit(wrapper)
    await removeFromSheet(wrapper)
    await wrapper.get('[data-testid="confirm-modal-confirm"]').trigger('click')
    await flushPromises()
    expect(savedFrame()).toBeUndefined()
    expect(wrapper.find('[data-testid="frame-edit-toggle"]').exists()).toBe(false)

    await key({ key: 'z', ctrlKey: true })
    expect(savedFrame()).toEqual({ row: 2, column: 3, rows: 2, columns: 3 })
    expect(editing(wrapper)).toBe(false)
  })

  it('merges the Frame into the Canvas once picked: the Frame goes, one Undo brings it back (ticket 1283)', async () => {
    const wrapper = await mountOpen(framedProject())
    await toggleEdit(wrapper)
    await removeFromSheet(wrapper)
    await wrapper.get('[data-testid="confirm-modal-more"]').trigger('click')
    await wrapper.get('[data-testid="confirm-modal-choice-merge"]').trigger('click')
    await wrapper.get('[data-testid="confirm-modal-confirm"]').trigger('click')
    await flushPromises()
    expect(savedFrame()).toBeUndefined()

    await key({ key: 'z', ctrlKey: true })
    expect(savedFrame()).toEqual({ row: 2, column: 3, rows: 2, columns: 3 })
  })

  it('removes and copies once picked in the dialog: the Frame goes and Paste mode is on (tickets 1215, 1283)', async () => {
    const wrapper = await mountOpen(framedProject())
    await toggleEdit(wrapper)
    await removeFromSheet(wrapper)
    await wrapper.get('[data-testid="confirm-modal-more"]').trigger('click')
    await wrapper.get('[data-testid="confirm-modal-choice-copy"]').trigger('click')
    await wrapper.get('[data-testid="confirm-modal-confirm"]').trigger('click')
    await flushPromises()
    expect(savedFrame()).toBeUndefined()
    expect(wrapper.find('[data-testid="pill-tool-paste"]').attributes('aria-pressed')).toBe('true')
  })
})

describe('A Frame from the Project panel (ticket 1222)', () => {
  it('fits one to the drawing from the panel, which then lists it by name (tickets 555, 1222)', async () => {
    const wrapper = await mountOpen()
    await toggleProject(wrapper)
    await wrapper.get('[data-testid="frame-fit"]').trigger('click')
    await flushPromises()
    expect(savedFrame()).toEqual({ row: 2, column: 3, rows: 2, columns: 3 })
    expect(wrapper.get('[data-testid="project-frame"] .panel-list-row__name').text()).toBe('Frame 1')
  })

  it('selects a frame from the panel: Select becomes the tool and the next drag becomes the Frame on release, Escape cancels (ticket 568)', async () => {
    const wrapper = await mountOpen()
    await toggleProject(wrapper)
    await wrapper.get('[data-testid="frame-select"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="project-panel"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="pill-tool-select"]').attributes('aria-pressed')).toBe('true')

    await pressBead(wrapper, 0)
    await hoverBead(wrapper, 1, { buttons: 1 })
    expect(savedFrame()).toBeUndefined()
    await wrapper.find('.app-shell').trigger('mouseup')
    await flushPromises()
    expect(savedFrame()).toMatchObject({ rows: 1, columns: 2 })

    await toggleProject(wrapper)
    // "add a frame" folds once there is a Frame.
    await wrapper.get('[data-testid="project-frames-add"] .panel-section__header').trigger('click')
    await wrapper.get('[data-testid="frame-select"]').trigger('click')
    await key({ key: 'Escape' })
    await pressBead(wrapper, 0)
    await wrapper.find('.app-shell').trigger('mouseup')
    await flushPromises()
    expect(savedFrame()).toMatchObject({ rows: 1, columns: 2 })
  })

  it('selects a Piece to frame from the Export panel: Piece becomes the tool and the next tap frames that Piece at once', async () => {
    const wrapper = await mountOpen()
    await wrapper.get('[data-testid="strip-export"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="export-select-piece-frame"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-testid="export-panel"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="pill-tool-piece"]').attributes('aria-pressed')).toBe('true')
    expect(savedFrame()).toBeUndefined()

    await pressBead(wrapper, { row: 2, column: 3 })
    await wrapper.find('.app-shell').trigger('mouseup')
    await flushPromises()
    expect(savedFrame()).toEqual({ row: 2, column: 3, rows: 2, columns: 1 })
    expect(wrapper.find('[data-testid="select-frame"]').exists()).toBe(false)
  })

  it('selects a frame from the Export panel: Escape drops the notice; once one is set the notice goes and Export comes back (ticket 0847)', async () => {
    const wrapper = await mountOpen()
    const selectFromExport = async () => {
      await wrapper.get('[data-testid="strip-export"]').trigger('click')
      await flushPromises()
      await wrapper.get('[data-testid="export-select-frame"]').trigger('click')
      await flushPromises()
    }
    await selectFromExport()
    expect(wrapper.find('[data-testid="export-panel"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="select-frame"]').exists()).toBe(true)
    await key({ key: 'Escape' })
    expect(wrapper.find('[data-testid="select-frame"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="export-panel"]').exists()).toBe(false)

    await selectFromExport()

    await pressBead(wrapper, 0)
    await hoverBead(wrapper, 1, { buttons: 1 })
    await wrapper.find('.app-shell').trigger('mouseup')
    await flushPromises()

    expect(savedFrame()).toMatchObject({ rows: 1, columns: 2 })
    expect(wrapper.find('[data-testid="select-frame"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="export-panel"] [data-testid="export-png"]').exists()).toBe(true)
  })

  async function selectFrameNotice(wrapper: Awaited<ReturnType<typeof mountOpen>>) {
    await wrapper.get('[data-testid="strip-export"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="export-select-frame"]').trigger('click')
    await flushPromises()
    return wrapper.get('[data-testid="select-frame"]').text()
  }

  it('with a keyboard, the Drag a Frame notice says Escape cancels (ticket 0954)', async () => {
    const wrapper = await mountOpen()
    expect(await selectFrameNotice(wrapper)).toContain('Drag over the Canvas to select the Frame. Escape cancels.')
    wrapper.unmount()
  })

  it('on touch, the Drag a Frame notice names no key: a tool cancels, as picking one does (ticket 0954)', async () => {
    vi.stubGlobal('matchMedia', fakeMatchMedia({ '(pointer: coarse)': true }).matchMedia)
    const wrapper = await mountOpen()
    try {
      const notice = await selectFrameNotice(wrapper)
      expect(notice).toContain('Drag over the Canvas to select the Frame. Pick a tool to cancel.')
      expect(notice).not.toContain('Escape')
      await wrapper.get('[data-testid="pill-tool-paint"]').trigger('click')
      await flushPromises()
      expect(wrapper.find('[data-testid="select-frame"]').exists()).toBe(false)
    } finally {
      wrapper.unmount()
      vi.unstubAllGlobals()
    }
  })

})

describe('Painting a Custom frame', () => {
  it('paints a bead whose place lies past the Frame\'s columns: the press stays on the Frame (ADR 0077)', async () => {
    const triangle = starterById('triangle')
    const wrapper = await mountOpen(starterProject(triangle, { name: 'Triangle', beadId: STARTER_BEAD_ID, sizes: designSizes(triangle), useDesign: false }))
    await pickColor(wrapper, defaultColorOf('red', STARTER_BEAD_ID).id)
    const { columns } = frameOf(loadProjects()[0])!
    // Round 7 of a 10-round Triangle runs one place past the Frame's last column.
    const own = { row: 7, column: columns }

    await pressBead(wrapper, { row: own.row, column: own.column, layer: frameIdOf(frameOf(loadProjects()[0])!) })
    await wrapper.find('.app-shell').trigger('mouseup')
    await flushPromises()

    expect(frameOf(loadProjects()[0])!.beads[own.row]?.[own.column]).toBe(defaultColorOf('red', STARTER_BEAD_ID).hex)
  })
})

describe('Row progress follows the Frame (tickets 411, 426, 443)', () => {
  const savedProgress = () => rowProgressOf(loadProjects()[0], frameIdIn(loadProjects()[0]))

  it('draws no Row progress strip while the Project has no Frame (ticket 1223)', async () => {
    const wrapper = await mountOpen()
    expect(wrapper.find('[data-testid="margin-progress-strip"]').exists()).toBe(false)
  })

  it('draws the strip on the Frame\'s sheet once the Project has a Frame, and no Progress bar (ticket 1223)', async () => {
    const wrapper = await mountOpen(withLayers(unframedProject(), { frame: { technique: 'loom' as const, row: 2, column: 3, rows: 2, columns: 3, beads: {} } }))
    expect(wrapper.find('[data-testid="margin-progress-strip"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="progress-bar"]').exists()).toBe(false)
  })

  it('asks before Reset progress, then takes the rows back to the first, keeping the Frame (ticket 455)', async () => {
    const wrapper = await mountOpen(withLayers(unframedProject(), { frame: { technique: 'loom' as const, row: 2, column: 3, rows: 2, columns: 3, beads: {} } }))
    await wrapper.get('[data-testid="margin-progress-next"]').trigger('click')
    expect((savedProgress().down ?? 0)).toBe(1)

    await wrapper.get('[data-testid="margin-progress-settings"]').trigger('click')
    await wrapper.get('[data-testid="margin-progress-reset"]').trigger('click')
    expect(wrapper.find('[data-testid="reset-progress-modal"]').exists()).toBe(true)
    await wrapper.get('[data-testid="confirm-modal-cancel"]').trigger('click')
    expect((savedProgress().down ?? 0)).toBe(1)

    await wrapper.get('[data-testid="margin-progress-settings"]').trigger('click')
    await wrapper.get('[data-testid="margin-progress-reset"]').trigger('click')
    await wrapper.get('[data-testid="confirm-modal-confirm"]').trigger('click')
    await flushPromises()
    expect(pointersOf(savedProgress())).toEqual({})
    expect(savedFrame()).toEqual({ row: 2, column: 3, rows: 2, columns: 3 })
    await wrapper.get('[data-testid="margin-progress-settings"]').trigger('click')
    expect(wrapper.get('[data-testid="margin-progress-reset"]').attributes('aria-disabled')).toBe('true')
  })
})

describe('the margin sheet (ticket 0657, MarginSheet card)', () => {
  const sheetProject = () => (withLayers(unframedProject(), { frame: { technique: 'loom' as const, row: 2, column: 3, rows: 2, columns: 3, beads: {} } }))

  it('moves the one pointer from its Row done, which its counter then shows', async () => {
    const wrapper = await mountOpen(sheetProject())
    await wrapper.get('[data-testid="margin-progress-next"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="margin-progress-compact-position"] .row-progress__count-short').text()).toBe('2/2')
  })

  it('expands the Frame from its first button, into two rails, the Tool pill kept on its edge and the Row progress strip on the sheet, and Escape goes back, each announced (tickets 1169, 1176, 1259)', async () => {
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
    // The rails stand in the sheet's place, and the surface draws the paper under them.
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
