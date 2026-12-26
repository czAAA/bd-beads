import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import MarginRails from './MarginRails.vue'
import { createProject } from '../../domain/createProject'
import { moveToRow } from '../../domain/rowProgress'
import { addedColorId } from '../../domain/palette'
import { setPalette } from '../../domain/paletteEdits'
import type { Project } from '../../domain/project'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import { frameIdIn } from '../../testUtils/frameId'
import { withLayers } from '../../testUtils/layerFields'
import { paintAt } from '../../testUtils/layers'
import { actionCalls, spyFrameActions } from '../../testUtils/frameActions'

beforeEach(() => {
  useCanvasBackground().margin.setTitleBlock(true)
})

function framed(columns = 40, rows = 11): Project {
  const bare = withLayers(createProject({ technique: 'loom', beadId: 'toho/cube/1.5mm', size: { width: 10, height: 10, unit: 'beads' } }), { frame: { technique: 'loom', row: 0, column: 0, rows, columns, beads: {}, name: 'Sun band' } })
  return paintAt(setPalette(bare, [addedColorId('#c83737')]), [{ row: 0, column: 0 }], '#c83737')
}

function mountRails(props: Partial<InstanceType<typeof MarginRails>['$props']> = {}) {
  const project = props.project ?? framed()
  return mount(MarginRails, { props: { project, frame: frameIdIn(project), actions: spyFrameActions(), editing: false, ...props }, attachTo: document.body })
}
const control = (wrapper: ReturnType<typeof mountRails>, testid: string) => wrapper.get(`[data-testid="${testid}"]`)
const has = (wrapper: ReturnType<typeof mountRails>, testid: string) => wrapper.find(`[data-testid="${testid}"]`).exists()
const press = async (wrapper: ReturnType<typeof mountRails>, testid: string) => {
  await control(wrapper, testid).trigger('click')
  await nextTick()
}

const laid = (tablet: 'tall' | 'wide', props: Partial<InstanceType<typeof MarginRails>['$props']> = {}) => mountRails({ tablet, project: tablet === 'tall' ? framed(8, 60) : framed(80, 11), ...props })
const top = (wrapper: ReturnType<typeof mountRails>) => control(wrapper, 'margin-top-line')
const sheetPopover = (testid: string) => document.querySelector(`[data-testid="${testid}"]`)

describe('the expanded sheet (MarginSheet card, Expand the Frame; ticket 1498)', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('keeps paper for the Tool pill on the side it is on, and none without a pill (ticket 1259)', async () => {
    const wrapper = mountRails({ pillEdge: 'left' })
    expect(has(wrapper, 'margin-rails-pill-place')).toBe(true)
    await wrapper.setProps({ pillEdge: undefined })
    expect(has(wrapper, 'margin-rails-pill-place')).toBe(false)
  })

  it('has the same top line over a tall and a wide Frame, with a mouse and on touch', async () => {
    for (const wrapper of [mountRails(), laid('tall'), laid('wide')]) {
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
    const wrapper = mountRails()
    const order = [...wrapper.element.querySelectorAll('[data-testid="margin-expand-frame"], [data-testid="margin-top-facts"], [data-testid="margin-top-tools"], [data-testid="margin-beads"]')].map((el) => (el as HTMLElement).dataset.testid)
    expect(order).toEqual(['margin-expand-frame', 'margin-top-facts', 'margin-top-tools', 'margin-beads'])
  })

  it('opens the size fields under the size with a mouse, settling held steppers as they close', async () => {
    const wrapper = mountRails()
    expect(sheetPopover('margin-size-popover')).toBeNull()
    await press(wrapper, 'margin-size-edit')
    expect(control(wrapper, 'margin-size-edit').attributes('aria-expanded')).toBe('true')
    expect(sheetPopover('margin-size-popover')!.querySelector('input')).not.toBeNull()
    await press(wrapper, 'margin-size-edit')
    expect(sheetPopover('margin-size-popover')).toBeNull()
    expect(actionCalls(wrapper, 'settleSettings')).toHaveLength(1)
  })

  it('shows the size as plain text on touch', () => {
    const wrapper = laid('tall')
    expect(has(wrapper, 'margin-size-edit')).toBe(false)
    expect(control(wrapper, 'margin-size').text()).toBe('8 × 60')
  })

  it('opens the name, the Technique and the Bead from their own words', async () => {
    const wrapper = mountRails()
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
    const wrapper = mountRails()
    expect(has(wrapper, 'margin-top-facts')).toBe(false)
    expect(has(wrapper, 'margin-expand-frame')).toBe(true)
    expect(has(wrapper, 'margin-top-tools')).toBe(true)
    expect(has(wrapper, 'bead-quantities')).toBe(true)
    expect(has(wrapper, 'margin-letters')).toBe(true)
  })

  it('holds the Letters switch in Beads needed\'s heading (ticket 1278)', async () => {
    const wrapper = laid('tall')
    await wrapper.get('[data-testid="bead-quantities"] h3 [data-testid="margin-letters"]').trigger('click')
    expect(actionCalls(wrapper, 'setLetters')).toHaveLength(1)
  })

  it('gives each color a row with Replace, in the legend, one column beside a long Frame (tickets 1471, 1499)', () => {
    for (const tablet of ['tall', 'wide'] as const) {
      const wrapper = laid(tablet)
      expect(wrapper.classes()).toContain(`margin-rails--${tablet}`)
      expect(wrapper.findAll('[data-testid="color-used-replace"]'), tablet).toHaveLength(1)
      expect(wrapper.find('.bead-legend--column').exists(), tablet).toBe(tablet === 'tall')
    }
  })

  it('names the tools with the band’s ids, each a second trigger, Export asking for its panel', async () => {
    const wrapper = mountRails()
    for (const id of ['margin-mirror-frame', 'margin-rotate-frame', 'frame-edit-toggle', 'margin-add-to-shelf', 'frame-chrome-remove', 'margin-export']) await press(wrapper, id)
    expect([actionCalls(wrapper, 'mirror'), actionCalls(wrapper, 'rotate'), actionCalls(wrapper, 'toggleEdit'), actionCalls(wrapper, 'addToShelf'), actionCalls(wrapper, 'remove')].map((calls) => calls.length)).toEqual([1, 1, 1, 1, 1])
    expect(actionCalls(wrapper, 'openExport')).toEqual([['margin-export']])
  })

  it('shows Mirror and Edit Frame on, and Edit Frame disabled once a row is done', async () => {
    const on = mountRails({ mirrorOnFrame: true, editing: true })
    expect(control(on, 'margin-mirror-frame').attributes('aria-pressed')).toBe('true')
    expect(control(on, 'margin-mirror-frame').attributes('aria-label')).toBe('Mirror off')
    expect(control(on, 'frame-edit-toggle').classes()).toContain('icon-btn--selected')
    on.unmount()
    const project = framed()
    const done = mountRails({ project: moveToRow(project, 1, frameIdIn(project)) })
    expect(control(done, 'frame-edit-toggle').attributes('aria-disabled')).toBe('true')
    await press(done, 'frame-edit-toggle')
    expect(actionCalls(done, 'toggleEdit')).toEqual([])
  })

  it('opens Margin color under its button', async () => {
    const wrapper = mountRails()
    await press(wrapper, 'margin-color')
    await nextTick()
    expect(control(wrapper, 'margin-color').attributes('aria-expanded')).toBe('true')
    expect(sheetPopover('margin-color-popover')).not.toBeNull()
  })

  it('answers a popover asked for, everything it holds being on the sheet', () => {
    expect(mountRails({ popoverAsked: true }).emitted('popover-opened')).toHaveLength(1)
  })
})
