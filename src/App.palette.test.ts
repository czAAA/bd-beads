import { FRAME_ID } from './testUtils/frameId'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import App from './App.vue'
import { BEAD_CATALOG } from './domain/beads'
import { addedColorId, defaultPalette, defaultPaletteIds } from './domain/palette'
import { createProject } from './domain/createProject'
import { lettersOn } from './domain/layerRecord'
import { en } from './i18n/en'
import { loadProjects, saveProjects } from './services/libraryStore'
import { pressBead } from './testUtils/beads'
import { chooseCustomColor, openColorPopover } from './testUtils/pill'
import { defaultColorOf } from './testUtils/defaultColors'

// The Palette's wiring only (ticket 0601): each control reaches its flow once. What the flows decide is in
// useRemoveColorFlow, useBeadColors and useToolAndColor; what the controls show is in ColorPopover and PalettePicker;
// the rules are domain/palette's.

const cubeBead = BEAD_CATALOG.find((bead) => bead.id === 'toho/cube/1.5mm')!
const A = addedColorId('#123456')
const B = addedColorId('#abcdef')

beforeEach(() => {
  const project = createProject({ technique: 'loom', beadId: cubeBead.id, name: 'Fox', size: { width: 10, height: 10, unit: 'beads' } })
  saveProjects([{ ...project, palette: [...defaultPaletteIds(defaultPalette(cubeBead.id)), A, B] }])
})

/** The ids of the Palette the saved Project holds (ticket 0525). */
const storedPalette = () => loadProjects()[0]!.palette

async function openApp() {
  const wrapper = mount(App, { attachTo: document.body })
  await flushPromises()
  await openColorPopover(wrapper)
  return wrapper
}

/** Enters Edit palette with the popover's pencil (ticket 531). */
const editPalette = (wrapper: ReturnType<typeof mount>) => wrapper.get('[data-testid="color-popover-edit"]').trigger('click')
const confirm = (wrapper: ReturnType<typeof mount>) => wrapper.get('[data-testid="confirm-modal-confirm"]').trigger('click')
const cancel = (wrapper: ReturnType<typeof mount>) => wrapper.get('[data-testid="confirm-modal-cancel"]').trigger('click')

describe('the Palette reaches its flows', () => {
  it('a picked Custom color joins the saved Palette, selected (ticket 227)', async () => {
    const wrapper = await openApp()
    await chooseCustomColor(wrapper, '#fedcba')
    expect(storedPalette()).toContain(addedColorId('#fedcba'))
    await openColorPopover(wrapper)
    expect(wrapper.get(`[data-color-id="${addedColorId('#fedcba')}"]`).attributes('aria-pressed')).toBe('true')
  })

  it('the Remove icon in Edit palette asks, Cancel keeps the swatch, Confirm removes it, and the toast\'s Undo puts it back (ticket 228)', async () => {
    const wrapper = await openApp()
    await editPalette(wrapper)
    await wrapper.get(`[data-color-id="${A}"]`).trigger('click')
    await wrapper.get('[data-testid="palette-chosen-remove"]').trigger('click')
    expect(wrapper.get('[data-testid="remove-color-modal"]').text()).toContain('#123456')
    await cancel(wrapper)
    expect(wrapper.find('[data-testid="remove-color-modal"]').exists()).toBe(false)
    await wrapper.get('[data-testid="palette-chosen-remove"]').trigger('click')
    await confirm(wrapper)
    expect(storedPalette()).toEqual([...defaultPaletteIds(defaultPalette(cubeBead.id)), B])
    expect(wrapper.text()).toContain(en.palette.removed)
    await wrapper.get('[data-testid="toast-action"]').trigger('click')
    expect(storedPalette()).toEqual([...defaultPaletteIds(defaultPalette(cubeBead.id)), A, B])
  })

  it('the Replace icon in Edit palette and in the Project panel opens the Replace color strip, and the toast\'s Undo takes it back (ticket 1470)', async () => {
    const wrapper = await openApp()
    await wrapper.get(`[data-color-id="${A}"]`).trigger('click')
    await pressBead(wrapper, { row: 0, column: 0 })
    await openColorPopover(wrapper)
    await editPalette(wrapper)
    await wrapper.get(`[data-color-id="${A}"]`).trigger('click')
    await wrapper.get('[data-testid="palette-chosen-replace"]').trigger('click')
    expect(wrapper.find('[data-testid="color-popover"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="replace-strip-count"]').text()).toBe('1 bead')
    await wrapper.get('[data-testid="replace-strip-close"]').trigger('click')

    await wrapper.get('[data-testid="strip-project"]').trigger('click')
    await wrapper.get('[data-testid="project-colors-used"]').trigger('click')
    await wrapper.get('[data-hex="#123456"] [data-testid="color-used-replace"]').trigger('click')
    await wrapper.get('[data-testid="replace-strip-color"][data-hex="#abcdef"]').trigger('click')
    await wrapper.get('[data-testid="replace-strip-close"]').trigger('click')
    expect(storedPalette()).toEqual([...defaultPaletteIds(defaultPalette(cubeBead.id)), B])
    await wrapper.get('[data-testid="toast-action"]').trigger('click')
    expect(storedPalette()).toEqual([...defaultPaletteIds(defaultPalette(cubeBead.id)), A, B])
  })

  it('Remove section on Custom colors asks with the count, Cancel keeps the colors, Confirm removes them all (tickets 0532, 1226)', async () => {
    const wrapper = await openApp()
    await editPalette(wrapper)
    const custom = () => wrapper.get('[data-section-id="custom"] [data-testid="palette-section-remove"]')
    await custom().trigger('click')
    expect(wrapper.get('[data-testid="remove-section-modal"]').text()).toContain('2 colors will leave the Palette.')
    await cancel(wrapper)
    expect(wrapper.find('[data-testid="remove-section-modal"]').exists()).toBe(false)
    await custom().trigger('click')
    await confirm(wrapper)
    expect(storedPalette()).toEqual(defaultPaletteIds(defaultPalette(cubeBead.id)))
  })

  it('Alt+Right moves a swatch to the next slot of the saved Palette (ticket 398)', async () => {
    const wrapper = await openApp()
    const [first, second, ...rest] = storedPalette()
    await wrapper.get(`[data-color-id="${first}"]`).trigger('keydown', { key: 'ArrowRight', altKey: true })
    await flushPromises()
    expect(storedPalette()).toEqual([second, first, ...rest])
  })

  it('Pick color from canvas takes the pressed bead\'s color and ends the pick (ticket 398)', async () => {
    const wrapper = await openApp()
    await wrapper.get(`[data-color-id="${A}"]`).trigger('click')
    await pressBead(wrapper, 0)
    await wrapper.trigger('mouseup')
    await openColorPopover(wrapper)
    await wrapper.get(`[data-color-id="${defaultColorOf('red', cubeBead.id).id}"]`).trigger('click')
    await openColorPopover(wrapper)
    await wrapper.get('[data-testid="pick-color-button"]').trigger('click') // arming closes the popover
    await pressBead(wrapper, 0)
    await wrapper.trigger('mouseup')
    await flushPromises()
    await openColorPopover(wrapper)
    expect(wrapper.get('[data-testid="pick-color-button"]').attributes('aria-pressed')).toBe('false')
    expect(wrapper.get(`[data-color-id="${A}"]`).attributes('aria-pressed')).toBe('true')
  })

  it('the Bead colors list’s foot row opens a color Report on the Project’s Bead (ticket 0700)', async () => {
    const wrapper = await openApp()
    await wrapper.get('[data-testid="add-color-button"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="bead-colors-report"]').trigger('click')
    expect(wrapper.get('[data-testid="feedback-sheet"]').attributes('data-kind')).toBe('bead-color')
    expect(wrapper.get('[data-testid="feedback-brand"]').text()).toContain(cubeBead.brand.name)
  })

  it('a code pressed in the Bead colors list joins the Palette as the current color, and a second press takes it out with no question (ticket 1092)', async () => {
    const wrapper = await openApp()
    /** The list, opened again where this environment re-creates the popover after an Edit (a browser keeps it open; the visual check holds that). */
    const openList = async () => {
      if (!wrapper.find('[data-testid="bead-colors"]').exists()) await wrapper.get('[data-testid="add-color-button"]').trigger('click')
      await vi.waitFor(() => wrapper.get('[data-testid="bead-color"]'))
    }
    await openList()
    const row = wrapper.get('[data-testid="bead-color"]:not([data-held])')
    const code = row.attributes('data-code')!
    const before = storedPalette()

    await row.trigger('click')

    const joined = storedPalette().find((id) => !before.includes(id))!
    expect(wrapper.get(`[data-color-id="${joined}"]`).attributes('aria-pressed')).toBe('true')
    expect(wrapper.find('[data-testid="color-popover"]').exists()).toBe(true)

    await openList()
    await wrapper.get(`[data-testid="bead-color"][data-code="${code}"]`).trigger('click')

    expect(storedPalette()).toEqual(before)
    expect(wrapper.find('[data-testid="remove-color-modal"]').exists()).toBe(false)
    expect(wrapper.text()).toContain(en.palette.removed)
  })

  it('the Palette\'s Letters switch is the Canvas\'s own, saved with the Project, and a letter typed in Edit palette is saved too (ticket 1092)', async () => {
    const wrapper = await openApp()
    await wrapper.get('[data-testid="palette-letters"]').trigger('click')
    expect([lettersOn(loadProjects()[0]!, 'canvas'), lettersOn(loadProjects()[0]!, FRAME_ID)]).toEqual([true, false])
    expect(wrapper.findAll('[data-testid="palette-swatch-letter"]').length).toBeGreaterThan(0)

    await editPalette(wrapper)
    await wrapper.get('[data-testid="swatch-letter"]').trigger('click')
    await wrapper.get('[data-testid="swatch-letter-field"]').setValue('q')
    await wrapper.get('.swatch-letter__form').trigger('submit')

    expect(Object.values(loadProjects()[0]!.paletteLetters!)).toContain('Q')
  })
})
