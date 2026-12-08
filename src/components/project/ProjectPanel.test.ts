import { frameIdIn } from '../../testUtils/frameId'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import { fakeMatchMedia } from '../../testUtils/fakeMatchMedia'
import ProjectPanel from './ProjectPanel.vue'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import { createProject } from '../../domain/createProject'
import { en } from '../../i18n/en'
import { frameOf } from '../../domain/layerRecord'
import { withFrameSheet } from '../../domain/frameSheet'
import { TECHNIQUES } from '../../domain/weave'
import { withLayers } from '../../testUtils/layerFields'
import { withFrame } from '../../testUtils/withFrame'

afterEach(() => {
  vi.unstubAllGlobals()
  useCanvasBackground().remember(1)
})

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'en')
})

const project = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Moth', size: { width: 4, height: 4, unit: 'beads' } })
const base = { project, saveFailed: false, unsaved: false }

function mountPanel(props: Record<string, unknown> = {}) {
  return mount(ProjectPanel, { props: { ...base, ...props }, attachTo: document.body })
}

describe('ProjectPanel (tickets 443, 554, 0670)', () => {
  it('has the head, then the Canvas\'s Layer settings, the reference image and the Project\'s own rows, in that order', () => {
    const wrapper = mountPanel()
    const order = ['project-head', 'project-frames', 'canvas-technique', 'bead-brand', 'canvas-section', 'reference-image-add', 'save-project-file', 'project-export', 'project-clear', 'project-delete']
    const html = wrapper.html()
    const positions = order.map((id) => html.indexOf(`data-testid="${id}"`))
    expect(positions.every((position) => position >= 0)).toBe(true)
    expect(positions).toEqual([...positions].sort((a, b) => a - b))
    expect(wrapper.findAll('.panel-section__label').map((label) => label.text())).toEqual(['add a frame', 'frames', 'Canvas, outside the Frame', 'reference image'])
    expect(wrapper.get('[data-testid="project-rows"]').find('.panel-section__header').exists()).toBe(false)
    expect(wrapper.get('[data-testid="project-delete"]').classes()).toContain('panel-item--danger')
    expect(wrapper.get('[data-testid="project-clear"]').text()).toBe(en.panels.project.clear)
    expect(wrapper.get('[data-testid="save-project-file"]').text()).toBe(`${en.panels.project.saveFile}.openbeads`)
  })

  it('says quietly that a layer is over 250,000 beads, with an Info button, and says nothing otherwise (ticket 1317)', () => {
    expect(mountPanel().find('[data-testid="project-huge"]').exists()).toBe(false)
    const beads = Object.fromEntries(Array.from({ length: 251 }, (_row, row) => [row, Object.fromEntries(Array.from({ length: 1000 }, (_cell, column) => [column, '#000']))]))
    const wrapper = mountPanel({ project: withLayers(project, { beads }) })
    expect(wrapper.get('[data-testid="project-huge"] p').text()).toBe('Over 250,000 beads in a layer')
    expect(wrapper.find('[data-testid="project-huge-info"]').exists()).toBe(true)
  })

  it('saves the Frame as a Motif file from the unfolded Export rows (ticket 1335)', async () => {
    const drawn = withLayers(project, { frame: { row: 0, column: 0, rows: 4, columns: 4, technique: 'loom', beads: { 0: { 0: '#ff0000' } } } })
    const wrapper = mountPanel({ project: drawn })
    await wrapper.get('[data-testid="project-export"]').trigger('click')
    await wrapper.get('[data-testid="export-motif-file"]').trigger('click')
    expect(wrapper.emitted('save-motif-file')).toHaveLength(1)
  })

  it('unfolds the export rows under its Export row, with the fold mark, and folds them again (ticket 1058)', async () => {
    const wrapper = mountPanel()
    const row = wrapper.get('[data-testid="project-export"]')
    expect(row.text()).toBe(en.panels.project.exportHeading)
    expect(row.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('[data-testid="project-export-rows"]').exists()).toBe(false)

    await row.trigger('click')
    expect(row.attributes('aria-expanded')).toBe('true')
    const rows = wrapper.get('[data-testid="project-export-rows"]')
    expect(row.attributes('aria-controls')).toBe(rows.attributes('id'))
    // The Export panel's rows, without the Frame panel's Letters.
    expect(rows.find('[data-testid="export-png"]').exists()).toBe(true)
    expect(rows.text()).not.toContain(en.frame.lettersLabel)

    await row.trigger('click')
    expect(row.attributes('aria-expanded')).toBe('false')
    expect(wrapper.find('[data-testid="project-export-rows"]').exists()).toBe(false)
  })

  it('opens folded every time, keeping the unfolded export rows nowhere (ticket 1058)', async () => {
    const first = mountPanel()
    await first.get('[data-testid="project-export"]').trigger('click')
    first.unmount()

    const again = mountPanel()
    expect(again.get('[data-testid="project-export"]').attributes('aria-expanded')).toBe('false')
    expect(again.find('[data-testid="project-export-rows"]').exists()).toBe(false)
  })

  it('saves from the unfolded rows, which wait while an export runs (ticket 1058)', async () => {
    const wrapper = mountPanel()
    await wrapper.get('[data-testid="project-export"]').trigger('click')
    await wrapper.get('[data-testid="export-png"]').trigger('click')
    await wrapper.get('[data-testid="export-pdf"]').trigger('click')
    expect(wrapper.emitted('export-png')).toEqual([[undefined]])
    expect(wrapper.emitted('export-pdf')).toEqual([[undefined]])

    await wrapper.setProps({ exporting: 'png' })
    expect(wrapper.get('[data-testid="export-png"]').attributes('aria-disabled')).toBe('true')
  })

  it('with no Frame, passes on Drag a Frame from the unfolded rows (ticket 1058)', async () => {
    const wrapper = mountPanel({ project: withFrameSheet(project, undefined, { frame: frameIdIn(project) }) })
    await wrapper.get('[data-testid="project-export"]').trigger('click')
    const rows = wrapper.get('[data-testid="project-export-rows"]')
    await rows.get('[data-testid="export-select-frame"]').trigger('click')
    expect(wrapper.emitted('select-frame')).toEqual([[]])
    await rows.get('[data-testid="export-select-piece-frame"]').trigger('click')
    expect(wrapper.emitted('select-piece-frame')).toEqual([[]])
  })

  it('names the last saved file on the Save row, and offers Save as only where the browser can link a file (ADR 0090)', async () => {
    const wrapper = mountPanel()
    expect(wrapper.find('[data-testid="save-project-file-as"]').exists()).toBe(false)

    await wrapper.setProps({ lastFileName: 'Moth.openbeads', canSaveAs: true })
    expect(wrapper.get('[data-testid="save-project-file"]').text()).toBe(`${en.panels.project.saveFile}Moth.openbeads`)
    await wrapper.get('[data-testid="save-project-file-as"]').trigger('click')
    expect(wrapper.emitted('save-project-file-as')).toHaveLength(1)
  })

  it('has none of what moved to the Frame panel or went away', () => {
    const wrapper = mountPanel()
    for (const gone of ['canvas-technique-row', 'project-technique', 'frame-technique', 'size-estimate-row', 'frame-from-starter', 'project-bead-row', 'bead-shape', 'project-name-on-exports', 'frame-edit', 'frame-fit', 'frame-remove']) {
      expect(wrapper.find(`[data-testid="${gone}"]`).exists(), gone).toBe(false)
    }
    expect(wrapper.text()).not.toContain('Beads needed')
    expect(wrapper.text()).not.toContain('Estimated size')
  })

  it('sets the Canvas in its Layer settings: each ask names the Canvas (ticket 0670)', async () => {
    const wrapper = mountPanel()
    await wrapper.get('[data-testid="canvas-technique"] button').trigger('click')
    await wrapper.get('[data-testid="canvas-technique"] [data-value="peyote"]').trigger('click')
    await wrapper.get('[data-testid="bead-brand"] button').trigger('click')
    await wrapper.get('[data-testid="bead-brand"] [data-value="miyuki"]').trigger('click')
    await wrapper.get('[data-testid="canvas-section"] [data-testid="background-color-pebble"]').trigger('click')
    expect(wrapper.emitted('set-technique')).toEqual([['canvas', 'peyote']])
    expect(wrapper.emitted('replace-bead')?.[0]?.[0]).toBe('canvas')
    expect(wrapper.emitted('set-background')).toEqual([['canvas', 3]])
  })

  it('shows the Canvas\'s own Weave under a Frame woven otherwise, and none of the Frame\'s (tickets 0670, 0935)', () => {
    const framed = withLayers(project, { frame: { ...frameOf(project)!, technique: 'peyote' as const } })
    const wrapper = mountPanel({ project: framed })
    expect(wrapper.get('[data-testid="canvas-technique"] button').attributes('aria-label')).toBe('Technique: Loom')
    expect(wrapper.get('[data-testid="canvas-section"]').text()).not.toContain('Peyote')
  })

  it('heads the Canvas section Canvas, outside the Frame with a Frame on the Canvas, and Canvas with none (ticket 0935)', () => {
    const label = (wrapper: ReturnType<typeof mountPanel>) => wrapper.get('[data-testid="canvas-section"]').element.closest('.panel-section')!.querySelector('.panel-section__label')!.textContent
    expect(label(mountPanel())).toBe(en.layerSettings.canvasOutsideFrame)
    expect(label(mountPanel({ project: withFrame(project, undefined, frameIdIn(project)) }))).toBe(en.panels.project.canvas)
  })

  it('changes the Canvas\'s Technique while a Frame exists, every one offered, even once a Row progress pass is done', async () => {
    const triangle = { ...frameOf(project)!, technique: 'peyote' as const, shape: 'triangle' as const, settings: { rounds: 4 } }
    const wrapper = mountPanel({ project: withLayers(project, { frame: triangle, rowProgress: 1 }) })
    const picker = wrapper.get('[data-testid="canvas-technique"] button')
    expect(picker.attributes('aria-disabled')).toBeUndefined()
    await picker.trigger('click')
    expect(wrapper.findAll('[data-testid="canvas-technique"] [role="menuitemradio"]')).toHaveLength(TECHNIQUES.length)
  })

  it('writes saved, unsaved or failed beside its icon in a polite live region, failed with the reason and a press to try again', async () => {
    const wrapper = mountPanel()
    const state = () => wrapper.get('[data-testid="save-state"]')
    expect(state().text()).toBe(en.panels.project.savedLocal)
    expect(state().attributes('role')).toBe('status')
    expect(state().attributes('aria-live')).toBe('polite')
    // Saved is a check: the floppy means only the Save Project file action (ticket 0858).
    expect(wrapper.find('[data-testid="save-icon"] [data-icon="check"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="project-head"] [data-icon="save"]').exists()).toBe(false)
    expect(wrapper.find('[data-icon="cloud"]').exists()).toBe(false)

    await wrapper.setProps({ unsaved: true })
    expect(state().text()).toBe(en.panels.project.notSavedYet)
    expect(state().classes()).toContain('project-head__state--unsaved')
    expect(wrapper.find('[data-testid="project-head"] [data-icon="save"]').exists()).toBe(false)

    await wrapper.setProps({ saveFailed: true })
    expect(state().text()).toContain('Not saved. ')
    await wrapper.get('[data-testid="save-try-again"]').trigger('click')
    expect(wrapper.emitted('save')).toHaveLength(1)
  })

  it('says the reference image is not saved in this browser while the device won\'t keep its picture (ticket 0790)', () => {
    const wrapper = mountPanel({ reference: { preparing: false, notSaved: true } })
    expect(wrapper.get('[data-testid="save-state"]').text()).toBe(en.referenceImage.notSaved)
    expect(wrapper.get('[data-testid="save-state"]').classes()).toContain('project-head__state--unsaved')
  })

  it('says nothing is saved here while the Project is open in another tab, never Saved in this browser (ticket 0937)', () => {
    const wrapper = mountPanel({ openElsewhere: true })
    expect(wrapper.get('[data-testid="save-state"]').text()).toBe(en.storage.notSavedHere)
    expect(wrapper.get('[data-testid="save-state"]').classes()).toContain('project-head__state--unsaved')
  })

  it('passes the reference image section\'s asks on (ticket 0790)', async () => {
    const wrapper = mountPanel()
    const input = wrapper.get<HTMLInputElement>('[data-testid="reference-image-input"]')
    const file = new File(['x'], 'rose.png', { type: 'image/png' })
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    expect(wrapper.emitted('pick-reference-image')).toEqual([[file]])
  })

  it('opens the keyboard when the pencil is tapped on a touch device (ticket 520)', async () => {
    vi.stubGlobal('matchMedia', fakeMatchMedia({ '(pointer: coarse)': true }).matchMedia)
    const wrapper = mountPanel()
    await wrapper.get('[data-testid="project-name-edit"]').trigger('click')
    await nextTick()
    expect(document.activeElement).toBe(wrapper.get('[data-testid="project-name-input"]').element)
  })

  it('renames: the pencil opens a field with Save and Cancel and its placeholder; Enter saves', async () => {
    const wrapper = mountPanel()
    expect(wrapper.get('[data-testid="project-name-edit"]').attributes('aria-label')).toBe('Rename Moth')
    await wrapper.get('[data-testid="project-name-edit"]').trigger('click')
    const input = wrapper.get<HTMLInputElement>('[data-testid="project-name-input"]')
    expect(input.element.value).toBe('Moth')
    expect(input.attributes('placeholder')).toBe(en.fields.projectName)
    expect(wrapper.find('[data-testid="project-name-save"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="project-name-cancel"]').exists()).toBe(true)

    await input.setValue('Owl')
    await wrapper.get('[data-testid="project-name-form"]').trigger('submit')
    expect(wrapper.emitted('rename')).toEqual([['Owl']])
    expect(wrapper.find('[data-testid="project-name-form"]').exists()).toBe(false)
  })

  it('refuses an empty name with "A Project needs a name." and Cancel puts the name back', async () => {
    const wrapper = mountPanel()
    await wrapper.get('[data-testid="project-name-edit"]').trigger('click')
    await wrapper.get('[data-testid="project-name-input"]').setValue('  ')
    await wrapper.get('[data-testid="project-name-form"]').trigger('submit')
    expect(wrapper.get('[data-testid="project-name-error"]').text()).toBe(en.panels.project.nameRequired)
    expect(wrapper.emitted('rename')).toBeUndefined()

    await wrapper.get('[data-testid="project-name-cancel"]').trigger('click')
    expect(wrapper.find('[data-testid="project-name-form"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="project-name"]').text()).toBe('Moth')
  })

  it('cancels a rename on Escape', async () => {
    const wrapper = mountPanel()
    await wrapper.get('[data-testid="project-name-edit"]').trigger('click')
    await wrapper.get('[data-testid="project-name-input"]').setValue('Heron')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-testid="project-name-form"]').exists()).toBe(false)
    expect(wrapper.emitted('rename')).toBeUndefined()
  })

  it('shows no maker line: Name on exports is the Export panel\'s (ticket 1210)', () => {
    const wrapper = mountPanel()
    expect(wrapper.find('[data-testid="project-maker-row"]').exists()).toBe(false)
  })

  it('in high contrast replaces the swatches of the canvas section with a line', async () => {
    document.documentElement.dataset.theme = 'contrast'
    try {
      await new Promise((resolve) => setTimeout(resolve))
      const wrapper = mountPanel()
      expect(wrapper.get('[data-testid="canvas-stays-white"]').text()).toBe(en.panels.project.whiteInContrast)
    } finally {
      document.documentElement.dataset.theme = 'light'
    }
  })

  it('emits Clear, Delete and Save', async () => {
    const wrapper = mountPanel()
    await wrapper.get('[data-testid="project-clear"]').trigger('click')
    await wrapper.get('[data-testid="project-delete"]').trigger('click')
    await wrapper.get('[data-testid="save-project-file"]').trigger('click')
    expect(['clear', 'delete', 'save-project-file'].map((name) => wrapper.emitted(name)?.length)).toEqual([1, 1, 1])
    expect(wrapper.find('[data-testid="export-png"]').exists()).toBe(false)
  })

  it('folds a section shut and shows its summary', async () => {
    localStorage.removeItem('openbeads:panel-sections-closed')
    const wrapper = mountPanel()
    const header = wrapper.get('[data-testid="canvas-technique"]').element.closest('.panel-section')!.querySelector<HTMLElement>('.panel-section__header')!
    header.click()
    await nextTick()
    expect(header.getAttribute('aria-expanded')).toBe('false')
    expect(header.textContent).toContain('Loom · TOHO Cube 1.5mm')
  })

  it('says whether the Project file is saved on this device with a tick or a cross, the rest in its Tooltip', async () => {
    const wrapper = mountPanel()
    const row = () => wrapper.get('[data-testid="file-state"]')
    expect(row().text()).toBe(en.panels.project.savedDevice)
    expect(row().attributes('aria-label')).toBe(en.panels.project.notSavedDevice)
    expect(row().find('[data-testid="file-state-cross"]').exists()).toBe(true)

    await wrapper.setProps({ sinceFile: { beads: 200, lastFileAt: 1 } })
    expect(row().find('[data-testid="file-state-cross"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="save-note-dismiss"]').exists()).toBe(false)

    await wrapper.setProps({ sinceFile: { beads: 0, lastFileAt: 1 } })
    expect(row().text()).toBe(en.panels.project.savedDevice)
    expect(row().attributes('aria-label')).toBe(en.panels.project.savedDevice)
    expect(row().find('[data-testid="file-state-tick"]').exists()).toBe(true)
  })

  it('offers Save Project file just after the cross once the save ring has left the Canvas', async () => {
    const wrapper = mountPanel()
    expect(wrapper.find('[data-testid="save-reminder-in-panel"]').exists()).toBe(false)
    await wrapper.setProps({ saveReminder: true })
    await wrapper.get('[data-testid="save-reminder-in-panel"]').trigger('click')
    expect(wrapper.emitted('save-project-file')).toHaveLength(1)
  })
})
