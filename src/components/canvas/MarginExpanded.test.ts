import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeMatchMedia } from '../../testUtils/fakeMatchMedia'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import MarginExpanded from './MarginExpanded.vue'
import { createProject } from '../../domain/createProject'
import { moveToRow } from '../../domain/rowProgress'
import { addedColorId } from '../../domain/palette'
import { setPalette } from '../../domain/paletteEdits'
import type { Project } from '../../domain/project'
import type { ExpandedForm } from '../../rendering/expandedSheet'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import { frameIdIn } from '../../testUtils/frameId'
import { withLayers } from '../../testUtils/layerFields'
import { paintAt } from '../../testUtils/layers'
import { actionCalls, spyFrameActions } from '../../testUtils/frameActions'

beforeEach(() => {
  useCanvasBackground().margin.setTitleBlock(true)
})

type Props = InstanceType<typeof MarginExpanded>['$props']

function framed(columns = 40, rows = 11): Project {
  const bare = withLayers(createProject({ technique: 'loom', beadId: 'toho/cube/1.5mm', size: { width: 10, height: 10, unit: 'beads' } }), { frame: { technique: 'loom', row: 0, column: 0, rows, columns, beads: {}, name: 'Sun band' } })
  return paintAt(setPalette(bare, [addedColorId('#c83737')]), [{ row: 0, column: 0 }], '#c83737')
}

function mountSheet(props: Partial<Props> = {}) {
  const project = props.project ?? framed()
  return mount(MarginExpanded, { props: { project, frame: frameIdIn(project), actions: spyFrameActions(), editing: false, form: 'wide', ...props }, attachTo: document.body })
}
const control = (wrapper: ReturnType<typeof mountSheet>, testid: string) => wrapper.get(`[data-testid="${testid}"]`)
const has = (wrapper: ReturnType<typeof mountSheet>, testid: string) => wrapper.find(`[data-testid="${testid}"]`).exists()
const press = async (wrapper: ReturnType<typeof mountSheet>, testid: string) => {
  await control(wrapper, testid).trigger('click')
  await nextTick()
}

const laid = (form: ExpandedForm, props: Partial<Props> = {}) => mountSheet({ form, project: form === 'wide' ? framed(80, 11) : framed(8, 60), ...props })
const top = (wrapper: ReturnType<typeof mountSheet>) => control(wrapper, 'margin-top-line')
const sheetPopover = (testid: string) => document.querySelector(`[data-testid="${testid}"]`)

describe('the expanded sheet (MarginSheet card, Expand the Frame; ticket 1498)', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each(['wide', 'stacked'] as const)('stands Beads needed on Row progress under a %s Frame, capped where it would reach the Frame or the Tool pill (tickets 1549, 1559)', async (form) => {
    const wrapper = laid(form, { window: { top: 60, right: 20, bottom: 70, left: 30 } })
    await nextTick()
    const place = (wrapper.get('.margin-expanded__beads').element as HTMLElement).style
    expect([place.top, place.height]).toEqual(['', ''])
    expect(place.bottom).toBe('0px')
    expect(place.maxHeight).toContain('px')
  })

  it('cuts the window its rows are seen in out of the paper (ticket 1500)', () => {
    const wrapper = mountSheet({ window: { top: 60, right: 20, bottom: 70, left: 30 } })
    expect((control(wrapper, 'margin-expanded-window').element as HTMLElement).style.top).toBe('60px')
    expect((wrapper.get('.margin-expanded__paper').element as HTMLElement).style.clipPath).toContain('26px 56px')
  })

  it('has the same top line over a long and a wide Frame, with a mouse and on touch', async () => {
    for (const wrapper of [mountSheet(), laid('long'), laid('wide')]) {
      const words = top(wrapper).text()
      for (const word of ['Sun band', 'Loom', '≈', 'TOHO Cube 1.5mm']) expect(words, word).toContain(word)
      expect(control(wrapper, 'margin-expand-frame').attributes('aria-label')).toBe('Back to the Canvas')
      expect(has(wrapper, 'margin-frame-tools')).toBe(false)
      expect(has(wrapper, 'frame-move-handle')).toBe(false)
      await press(wrapper, 'margin-expand-frame')
      expect(actionCalls(wrapper, 'toggleExpand')).toHaveLength(1)
      wrapper.unmount()
    }
  })

  it('takes Tab from Back to the Canvas to the facts, the tools and then Beads needed', () => {
    const wrapper = mountSheet()
    const order = [...wrapper.element.querySelectorAll('[data-testid="margin-expand-frame"], [data-testid="margin-top-facts"], [data-testid="margin-top-tools"], [data-testid="margin-beads"]')].map((el) => (el as HTMLElement).dataset.testid)
    expect(order).toEqual(['margin-expand-frame', 'margin-top-facts', 'margin-top-tools', 'margin-beads'])
  })

  it('opens the size fields under the size with a mouse, settling held steppers as they close', async () => {
    const wrapper = mountSheet()
    expect(sheetPopover('margin-size-popover')).toBeNull()
    await press(wrapper, 'margin-size-edit')
    expect(control(wrapper, 'margin-size-edit').attributes('aria-expanded')).toBe('true')
    expect(sheetPopover('margin-size-popover')!.querySelector('input')).not.toBeNull()
    await press(wrapper, 'margin-size-edit')
    expect(sheetPopover('margin-size-popover')).toBeNull()
    expect(actionCalls(wrapper, 'settleSettings')).toHaveLength(1)
  })

  it('shows the size as plain text on touch', () => {
    vi.stubGlobal('matchMedia', fakeMatchMedia({ '(pointer: coarse)': true }).matchMedia)
    const wrapper = laid('long')
    expect(has(wrapper, 'margin-size-edit')).toBe(false)
    expect(control(wrapper, 'margin-size').text()).toBe('8 × 60')
  })

  it('opens the name, the Technique and the Bead from their own words', async () => {
    const wrapper = mountSheet()
    await press(wrapper, 'margin-frame-name-edit')
    expect(sheetPopover('margin-frame-name-form')).not.toBeNull()
    const technique = wrapper.get('[data-testid="margin-technique-picker"] button')
    await technique.trigger('click')
    expect(technique.attributes('aria-expanded')).toBe('true')
    await press(wrapper, 'margin-bead-change')
    expect(sheetPopover('margin-bead-popover')).not.toBeNull()
  })

  it('keeps Beads needed, Letters and the buttons with Name and size on the margin off', () => {
    useCanvasBackground().margin.setTitleBlock(false)
    const wrapper = mountSheet()
    expect(has(wrapper, 'margin-top-facts')).toBe(false)
    expect(has(wrapper, 'margin-expand-frame')).toBe(true)
    expect(has(wrapper, 'margin-top-tools')).toBe(true)
    expect(has(wrapper, 'bead-quantities')).toBe(true)
    expect(has(wrapper, 'margin-letters')).toBe(true)
  })

  it('holds the Letters, Color counts and Bead order switches in Beads needed\'s heading (tickets 1278, 1517, 1518)', async () => {
    const wrapper = laid('long')
    await wrapper.get('[data-testid="bead-quantities"] h3 [data-testid="margin-letters"]').trigger('click')
    expect(actionCalls(wrapper, 'setLetters')).toHaveLength(1)
    await wrapper.get('[data-testid="bead-quantities"] h3 [data-testid="color-counts"]').trigger('click')
    expect(actionCalls(wrapper, 'setColorCounts')).toEqual([[false]])
    await wrapper.get('[data-testid="bead-quantities"] h3 [data-testid="bead-order"]').trigger('click')
    expect(actionCalls(wrapper, 'setBeadOrder')).toEqual([[true]])
  })

  it('has Beads needed folded until its heading opens it, the total and the switches showing, and keeps it open (ticket 1549)', async () => {
    const wrapper = laid('wide')
    const heading = () => wrapper.get('[data-testid="bead-quantities"] button[aria-expanded]')
    expect(heading().attributes('aria-expanded')).toBe('false')
    expect(has(wrapper, 'beads-table-total')).toBe(false)
    expect(has(wrapper, 'quantity-total')).toBe(true)
    expect(has(wrapper, 'margin-letters')).toBe(true)
    await heading().trigger('click')
    expect(has(wrapper, 'beads-table-total')).toBe(true)
    wrapper.unmount()

    const again = laid('wide')
    expect(has(again, 'beads-table-total')).toBe(true)
  })

  it('gives each color a row with Replace, whatever the sheet\'s form (tickets 1471, 1505)', async () => {
    for (const form of ['long', 'wide'] as const) {
      const wrapper = laid(form)
      // Opened once, it stays open for the next form.
      const heading = wrapper.get('[data-testid="bead-quantities"] button[aria-expanded]')
      if (heading.attributes('aria-expanded') === 'false') await heading.trigger('click')
      expect(wrapper.classes()).toContain(`margin-expanded--${form}`)
      expect(wrapper.findAll('[data-testid="color-used-replace"]'), form).toHaveLength(1)
      expect(wrapper.get('[data-testid="beads-table-total"]').text(), form).toContain('Total · 1 color')
    }
  })

  it('names the tools with the band’s ids, each a second trigger, Export asking for its panel', async () => {
    const wrapper = mountSheet()
    for (const id of ['margin-mirror-frame', 'margin-rotate-frame', 'frame-edit-toggle', 'margin-add-to-shelf', 'frame-chrome-remove', 'margin-export']) await press(wrapper, id)
    expect([actionCalls(wrapper, 'mirror'), actionCalls(wrapper, 'rotate'), actionCalls(wrapper, 'toggleEdit'), actionCalls(wrapper, 'addToShelf'), actionCalls(wrapper, 'remove')].map((calls) => calls.length)).toEqual([1, 1, 1, 1, 1])
    expect(actionCalls(wrapper, 'openExport')).toEqual([['margin-export']])
  })

  it('shows Mirror and Edit Frame on, and Edit Frame disabled once a row is done', async () => {
    const on = mountSheet({ mirrorOnFrame: true, editing: true })
    expect(control(on, 'margin-mirror-frame').attributes('aria-pressed')).toBe('true')
    expect(control(on, 'margin-mirror-frame').attributes('aria-label')).toBe('Mirror off')
    expect(control(on, 'frame-edit-toggle').classes()).toContain('icon-btn--selected')
    on.unmount()
    const project = framed()
    const done = mountSheet({ project: moveToRow(project, 1, frameIdIn(project)) })
    expect(control(done, 'frame-edit-toggle').attributes('aria-disabled')).toBe('true')
    await press(done, 'frame-edit-toggle')
    expect(actionCalls(done, 'toggleEdit')).toEqual([])
  })

  it('opens Margin color under its button', async () => {
    const wrapper = mountSheet()
    await press(wrapper, 'margin-color')
    await nextTick()
    expect(control(wrapper, 'margin-color').attributes('aria-expanded')).toBe('true')
    expect(sheetPopover('margin-color-popover')).not.toBeNull()
  })

  it('answers a popover asked for, everything it holds being on the sheet', () => {
    expect(mountSheet({ popoverAsked: true }).emitted('popover-opened')).toHaveLength(1)
  })
})
