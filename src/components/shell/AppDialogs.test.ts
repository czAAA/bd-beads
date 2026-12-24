import { frameIdIn } from '../../testUtils/frameId'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createProject } from '../../domain/createProject'
import { en } from '../../i18n/en'
import { refuseStorageWrites } from '../../testUtils/storageWrites'
import AppDialogs from './AppDialogs.vue'
import { mountShellParts } from '../../testUtils/shellHost'
import { seedProject } from '../../testUtils/seedProject'
import { withLayers } from '../../testUtils/layerFields'
import { saveProjects } from '../../services/libraryStore'
import { fillBlanks } from '../../domain/fillBlanks'
import { beadsOfLayer, canvasOf, frameOf, framesOf } from '../../domain/layerRecord'
import { DEFAULT_BEAD } from '../../domain/beads'
import { MAX_FRAMES } from '../../domain/frameLimit'
import type { Motif } from '../../domain/shelf'
import { moveToRow, rowProgressOf } from '../../domain/rowProgress'

/** The dialogs as the registry shows them, under the real wiring (ticket 0618). Each dialog's text is in ConfirmModal
 * and its fit in dialogsFit; which question a flow asks, and what its answers do, in that flow's test; a panel control
 * reaching its dialog in AppPanels.test. */

const pressKey = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))

afterEach(() => vi.restoreAllMocks())

describe('AppDialogs', () => {
  it('shows one dialog at a time: one asked while another shows waits, and shows once that one is answered', async () => {
    const { wrapper, dialogRegistry } = mountShellParts(AppDialogs)
    dialogRegistry.flag('delete-all').value = true
    dialogRegistry.flag('reset-progress').value = true
    await flushPromises()
    expect(wrapper.findAll('.app-modal')).toHaveLength(1)
    expect(wrapper.find('[data-testid="delete-all-modal"]').exists()).toBe(true)

    await wrapper.get('[data-testid="confirm-modal-cancel"]').trigger('click')
    expect(wrapper.find('[data-testid="delete-all-modal"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="reset-progress-modal"]').exists()).toBe(true)
  })

  it('answers Change to Brick stitch? with Cancel, or by resetting the progress (ticket 1292)', async () => {
    saveProjects([moveToRow(seedProject(15, 30), 2, frameIdIn(seedProject(15, 30)))])
    const { wrapper, canvas, dialogs } = mountShellParts(AppDialogs)
    const before = dialogs.activeProject.value!
    const press = async (button: string) => {
      canvas.frameFlow.setTechnique('brick')
      await flushPromises()
      expect(wrapper.get('[data-testid="technique-change-modal"]').text()).toContain('Change and reset progress')
      await wrapper.get(`[data-testid="confirm-modal-${button}"]`).trigger('click')
    }
    await press('cancel')
    expect(dialogs.activeProject.value).toBe(before)
    await press('confirm')
    expect(frameOf(dialogs.activeProject.value!)?.technique).toBe('brick')
    expect(rowProgressOf(dialogs.activeProject.value!, frameIdIn(dialogs.activeProject.value!))).toBe(0)
  })

  it('asks Leave the converter? in its own words, Back to converter the default (ADR 0086)', async () => {
    const { wrapper, dialogRegistry } = mountShellParts(AppDialogs)
    dialogRegistry.flag('leave-converter').value = true
    await flushPromises()
    const dialog = wrapper.get('[data-testid="leave-converter-modal"]')
    expect(dialog.text()).toContain(en.convertImage.leave.title)
    expect(dialog.text()).toContain(en.convertImage.leave.message)
    expect(dialog.get('[data-testid="confirm-modal-cancel"]').text()).toBe(en.convertImage.leave.cancelButton)
    expect(dialog.get('[data-testid="confirm-modal-confirm"]').text()).toBe(en.convertImage.leave.confirmButton)
    expect(document.activeElement).toBe(dialog.get('[data-testid="confirm-modal-cancel"]').element)
  })

  it('answers Remove Frame?, started on Merge into Canvas where that lands clean (ticket 1475), with Cancel, Remove Frame, Merge into Canvas, or Remove and copy, which turns Paste mode on in place of Mirror mode (tickets 1215, 1283, 1462)', async () => {
    const seeded = seedProject(15, 30)
    saveProjects([withLayers(seeded, { frame: { ...frameOf(seeded)!, beads: { 0: { 0: '#ff0000' } } } })])
    const { wrapper, canvas, dialogs } = mountShellParts(AppDialogs)
    const frame = () => frameOf(dialogs.activeProject.value!)
    const ask = async () => {
      canvas.frameFlow.remove()
      await flushPromises()
      expect(wrapper.find('[data-testid="remove-frame-modal"]').exists()).toBe(true)
    }
    await ask()
    expect(wrapper.get('[data-testid="confirm-modal-confirm"]').text()).toBe(en.frame.mergeButton)
    await wrapper.get('[data-testid="confirm-modal-cancel"]').trigger('click')
    expect(wrapper.find('[data-testid="remove-frame-modal"]').exists()).toBe(false)
    expect(frame()).toBeDefined()

    canvas.selectModes.onMirrorTile()
    for (const choice of ['remove', 'merge', 'copy'] as const) {
      await ask()
      await wrapper.get('[data-testid="confirm-modal-more"]').trigger('click')
      await wrapper.get(`[data-testid="confirm-modal-choice-${choice}"]`).trigger('click')
      await wrapper.get('[data-testid="confirm-modal-confirm"]').trigger('click')
      expect(frame()).toBeUndefined()
      expect(Object.keys(beadsOfLayer(dialogs.activeProject.value!, 'canvas'))).toHaveLength(choice === 'merge' ? 1 : 0)
      expect(canvas.gesture.hasClipboard()).toBe(choice === 'copy')
      expect(canvas.mirror.marking).toBe(choice !== 'copy')
      canvas.undoHistory.onUndo()
    }
    expect(canvas.gesture.pasteProjectionActive).toBe(true)
  })

  it('holds the keyboard shortcuts from the moment any dialog is asked, before it has drawn', async () => {
    saveProjects([withLayers(seedProject(15, 30), { beads: { 90: { 90: '#ff0000' } } })]) // a bead, so R has something to number (tickets 0921, 1012)
    const { canvas, dialogRegistry } = mountShellParts(AppDialogs)
    const rulers = canvas.showRulers.value
    dialogRegistry.flag('reset-progress').value = true
    pressKey('r')
    expect(canvas.showRulers.value).toBe(rulers)

    dialogRegistry.flag('reset-progress').value = false
    await flushPromises()
    pressKey('r')
    expect(canvas.showRulers.value).toBe(!rulers)
  })
})

describe('the import question (tickets 154, 0860)', () => {
  const named = (name: string) => createProject({ name, technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })

  /** With Current open and the named Projects just come in from a file. */
  async function imported(names: string[], { unsaved = false } = {}) {
    saveProjects([named('Current')])
    const { wrapper, dialogs } = mountShellParts(AppDialogs)
    if (unsaved) {
      refuseStorageWrites('openbeads:patterns')
      dialogs.manageProject.onRenameProject('Current one')
    }
    dialogs.importSwitch.onImportProjects(names.map(named))
    await flushPromises()
    const modal = () => wrapper.find('[data-testid="import-switch-modal"]')
    const press = async (id: string) => {
      await wrapper.get(`[data-testid="confirm-modal-${id}"]`).trigger('click')
      await flushPromises()
    }
    return { wrapper, modal, press, openName: () => canvasOf(dialogs.activeProject.value!).name }
  }

  it.each([
    ['the one that came in', ['Fox'], fillBlanks(en.importSwitch.messageOne, { imported: 'Fox', current: 'Current' })],
    ['the name that was taken', ['Current'], fillBlanks(en.importSwitch.messageTaken, { taken: 'Current', imported: 'Current 2' })],
    ['how many came in', ['Fox', 'Owl'], fillBlanks(en.importSwitch.messageMany, { count: 2, current: 'Current' })],
    ['that some of several were renamed', ['Current', 'Fox'], fillBlanks(en.importSwitch.messageManyTaken, { count: 2 })],
  ])('names %s', async (_what, names, message) => {
    const { modal } = await imported(names)
    expect(modal().text()).toContain(message)
  })

  it('says the open Project is not saved after a failed save, and offers to save it or open the other without', async () => {
    const { wrapper, modal, press, openName } = await imported(['Fox'], { unsaved: true })
    expect(modal().text()).toContain(fillBlanks(en.importSwitch.unsavedMessage, { current: 'Current one' }))
    expect(wrapper.get('[data-testid="confirm-modal-confirm"]').text()).toBe(en.importSwitch.saveButton)

    await press('confirm')
    expect(wrapper.get('[data-testid="import-switch-save-failed"]').text()).toBe(en.storage.saveFailedMessage)

    await press('more')
    expect(wrapper.get('[data-testid="confirm-modal-choice-unsaved"]').text()).toBe(en.importSwitch.openUnsavedButton)
    await press('choice-unsaved')
    await press('confirm')
    expect(openName()).toBe('Fox')
  })

  it('Cancel leaves the open Project open', async () => {
    const { modal, press, openName } = await imported(['Fox'])
    await press('cancel')
    expect(modal().exists()).toBe(false)
    expect(openName()).toBe('Current')
  })
})

describe('Where should this Motif go? (ticket 1465)', () => {
  const daisy = (extra: Partial<Motif> = {}): Motif => ({ id: 'daisy', name: 'daisy', technique: 'loom', gridSettings: {}, beadId: DEFAULT_BEAD.id, cells: [{ row: 0, column: 0, color: '#3a7bd5' }], codes: {}, addedAt: 1, ...extra })
  async function ask(motif: Motif, project = seedProject(15, 30)) {
    saveProjects([project])
    const parts = mountShellParts(AppDialogs)
    const { wrapper, dialogs } = parts
    await dialogs.shelfFlow.importMotifFile([motif])
    await flushPromises()
    expect(wrapper.get('[data-testid="place-motif-modal"]').text()).toContain('daisy is on the Shelf.')
    return { ...parts, run: () => wrapper.get('[data-testid="confirm-modal-confirm"]').trigger('click'), button: () => wrapper.get('[data-testid="confirm-modal-confirm"]').text() }
  }
  async function pick(wrapper: ReturnType<typeof mountShellParts>['wrapper'], id: string) {
    await wrapper.get('[data-testid="confirm-modal-more"]').trigger('click')
    return wrapper.get(`[data-testid="confirm-modal-choice-${id}"]`)
  }

  it('places the beads of a Motif woven as the open layer, by Paste mode', async () => {
    const { canvas, dialogs, button, run } = await ask(daisy())
    const before = dialogs.activeProject.value
    expect(button()).toBe(en.projects.placeBeads)
    await run()
    expect(canvas.gesture.hasClipboard()).toBe(true)
    expect(dialogs.activeProject.value).toBe(before)
  })

  it('offers a Frame first for another Technique, with Place beads greyed', async () => {
    const { wrapper, dialogs, button, run } = await ask(daisy({ technique: 'peyote' }))
    expect(button()).toBe(en.projects.addMotifAsFrame)
    expect((await pick(wrapper, 'beads')).attributes('disabled')).toBeDefined()
    await run()
    expect(framesOf(dialogs.activeProject.value!)).toHaveLength(2)
  })

  it('greys Add Motif as Frame at the most Frames', async () => {
    const seeded = seedProject(15, 30)
    const [frame] = framesOf(seeded)
    const full = { ...seeded, layers: [canvasOf(seeded), ...Array.from({ length: MAX_FRAMES }, (_each, at) => ({ ...frame!, id: `f${at}` }))] } as typeof seeded
    const { wrapper, button } = await ask(daisy({ technique: 'peyote' }), full)
    expect(button()).toBe(en.projects.openAsProject)
    expect((await pick(wrapper, 'frame')).attributes('disabled')).toBeDefined()
  })

  it('opens it as a Project at once, with no second question', async () => {
    const { wrapper, dialogs, run } = await ask(daisy())
    await (await pick(wrapper, 'project')).trigger('click')
    await run()
    await flushPromises()
    expect(wrapper.find('.app-modal').exists()).toBe(false)
    expect(canvasOf(dialogs.activeProject.value!).name).toBe('daisy')
  })

  it('still asks before leaving a Project whose last save failed', async () => {
    const { wrapper, canvas, dialogs, run } = await ask(daisy())
    refuseStorageWrites()
    canvas.frameFlow.setTechnique('brick')
    await vi.waitFor(() => expect(dialogs.saveFailed.value).toBe(true))
    const before = dialogs.activeProject.value!.id
    await (await pick(wrapper, 'project')).trigger('click')
    await run()
    await flushPromises()
    expect(wrapper.find('[data-testid="import-switch-modal"]').exists()).toBe(true)
    expect(dialogs.activeProject.value!.id).toBe(before)
  })
})
