import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import MarginPhone from './MarginPhone.vue'
import { createProject } from '../../domain/createProject'
import type { Project } from '../../domain/project'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import { frameIdIn } from '../../testUtils/frameId'
import { withLayers } from '../../testUtils/layerFields'
import { paintAt } from '../../testUtils/layers'
import { mountWithReplaceColor, OLD, replaceColorHarness } from '../../testUtils/replaceColorHarness'
import { actionCalls, spyFrameActions } from '../../testUtils/frameActions'

beforeEach(() => {
  useCanvasBackground().margin.setTitleBlock(true)
})

afterEach(() => {
  document.body.innerHTML = ''
})

function framed(): Project {
  const bare = withLayers(createProject({ technique: 'loom', beadId: 'toho/cube/1.5mm', size: { width: 10, height: 10, unit: 'beads' } }), { frame: { technique: 'loom', row: 0, column: 0, rows: 11, columns: 40, beads: {}, name: 'Sun band' } })
  return paintAt(bare, [{ row: 0, column: 0 }], '#c83737')
}

function mountPhone(props: Partial<InstanceType<typeof MarginPhone>['$props']> = {}) {
  const project = framed()
  return mount(MarginPhone, { props: { project, frame: frameIdIn(project), actions: spyFrameActions(), layout: { sideways: false, bar: 'sides' }, ...props }, attachTo: document.body })
}
const inPage = (testid: string) => document.querySelector<HTMLElement>(`[data-testid="${testid}"]`)
const press = async (testid: string) => {
  inPage(testid)!.click()
  await nextTick()
  await nextTick()
}
const corner = () => [...document.querySelectorAll('.margin-phone__buttons button')].map((button) => button.getAttribute('data-testid'))

describe('the expanded Frame on a phone (MarginSheet card, Expanded on a phone; ticket 1290)', () => {
  it('opens the sheet at Beads needed from a color of the line, and gives it the focus back (ticket 1501)', async () => {
    mountPhone()
    const color = inPage('margin-phone-legend-color')!
    expect(color.getAttribute('aria-label')).toContain('1')
    await press('margin-phone-legend-color')
    expect(document.activeElement).toBe(inPage('margin-phone-sheet-beads'))
    await press('margin-phone-sheet-close')
    expect(document.activeElement).toBe(color)
    await press('margin-frame-tools')
    expect(document.activeElement).toBe(inPage('margin-phone-sheet'))
  })

  it('lists every color in its sheet, with no “Show all colors” (ticket 1501)', async () => {
    const colors = ['#c83737', '#27ae60', '#2f6fed', '#f2c94c', '#2fb6ae', '#f2994a']
    const project = colors.reduce((painted, color, column) => paintAt(painted, [{ row: 0, column }], color), framed())
    mountPhone({ project, frame: frameIdIn(project) })
    await press('margin-frame-tools')
    expect(document.querySelectorAll('[data-testid="margin-phone-sheet"] [data-testid="quantity-row"]')).toHaveLength(colors.length)
    expect(inPage('quantities-toggle')).toBeNull()
  })

  it('names the Frame in the top row, not with Name and size on the margin off', async () => {
    mountPhone({ layout: { sideways: false, bar: 'row' } })
    expect(inPage('margin-phone-name')!.textContent).toBe('Sun band')
    useCanvasBackground().margin.setTitleBlock(false)
    await nextTick()
    expect(inPage('margin-phone-name')).toBeNull()
  })

  it('stands ··· over Undo and Redo in a column, and last in a row', async () => {
    const wrapper = mountPhone()
    expect(corner()).toEqual(['margin-frame-tools', 'margin-phone-undo', 'margin-phone-redo'])
    await wrapper.setProps({ layout: { sideways: false, bar: 'row' } })
    expect(corner()).toEqual(['margin-phone-undo', 'margin-phone-redo', 'margin-frame-tools'])
  })

  it('goes back to the Canvas and asks for Undo and Redo only where there is something to', async () => {
    const wrapper = mountPhone({ canUndo: true, canRedo: false })
    await press('margin-expand-frame')
    await press('margin-phone-undo')
    await press('margin-phone-redo')
    expect(actionCalls(wrapper, 'toggleExpand')).toHaveLength(1)
    expect(wrapper.emitted('undo')).toHaveLength(1)
    expect(wrapper.emitted('redo')).toBeUndefined()
  })

  it('holds Row progress with Back a row, Reset progress, Show row marks and Row done', () => {
    mountPhone()
    for (const part of ['previous', 'strip-reset', 'strip-marks', 'next']) expect(inPage(`margin-progress-${part}`), part).not.toBeNull()
  })

  it('keeps the facts, the seven tools and Beads needed behind ···, and returns the focus to it on Close', async () => {
    mountPhone()
    expect(inPage('margin-phone-sheet')).toBeNull()
    await press('margin-frame-tools')
    const words = inPage('margin-phone-sheet')!.textContent
    for (const word of ['Frame tools', 'Sun band', '40 × 11', 'Loom', 'TOHO Cube 1.5mm', 'Beads needed', 'Letters']) expect(words, word).toContain(word)
    expect(document.querySelectorAll('.frame-popover__tile')).toHaveLength(7)
    await press('margin-phone-sheet-close')
    expect(inPage('margin-phone-sheet')).toBeNull()
    expect(document.activeElement).toBe(inPage('margin-frame-tools'))
  })

  it('shuts the sheet on Escape and on a press outside', async () => {
    mountPhone()
    await press('margin-frame-tools')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(inPage('margin-phone-sheet')).toBeNull()
    await press('margin-frame-tools')
    inPage('margin-phone-scrim')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }))
    await nextTick()
    expect(inPage('margin-phone-sheet')).toBeNull()
  })

  it('opens the sheet where the Frame’s settings are asked for, and closes it before Reset progress asks', async () => {
    const wrapper = mountPhone({ popoverAsked: true })
    await nextTick()
    expect(wrapper.emitted('popover-opened')).toHaveLength(1)
    expect(inPage('margin-phone-sheet')).not.toBeNull()
    await press('margin-frame-tools-remove')
    expect(actionCalls(wrapper, 'remove')).toHaveLength(1)
    expect(inPage('margin-phone-sheet')).toBeNull()
  })

  it('closes the sheet for a tool, as the ··· popover does, but stays for a Rotate with no question', async () => {
    const wrapper = mountPhone()
    await press('margin-frame-tools')
    await press('margin-frame-tools-rotate')
    expect(actionCalls(wrapper, 'rotate')).toHaveLength(1)
    expect(inPage('margin-phone-sheet')).not.toBeNull()
    await press('margin-frame-tools-export')
    expect(actionCalls(wrapper, 'openExport')).toEqual([['margin-frame-tools']])
    expect(inPage('margin-phone-sheet')).toBeNull()
  })

  it('gives its sheet up for the Replace color strip, and ··· the focus once that closes (ticket 1471)', async () => {
    const harness = replaceColorHarness({ framed: { 0: { 0: OLD } } })
    const project = harness.harness.project
    mountWithReplaceColor(MarginPhone, harness, () => ({ project, frame: frameIdIn(project), actions: spyFrameActions(), layout: { sideways: false, bar: 'sides' } }))
    await press('margin-frame-tools')
    expect(inPage('margin-phone-sheet')).not.toBeNull()
    await press('color-used-replace')
    expect(inPage('margin-phone-sheet')).toBeNull()
    ;(document.activeElement as HTMLElement).blur()
    harness.flow.close()
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(inPage('margin-frame-tools'))
  })
})
