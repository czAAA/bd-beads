import { frameIdIn } from '../../testUtils/frameId'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import AppDialogs from './AppDialogs.vue'
import AppPanels from './AppPanels.vue'
import CanvasPanel from '../canvas/CanvasPanel.vue'
import ProjectSurface from '../canvas/ProjectSurface.vue'
import CanvasStrip from '../canvas/CanvasStrip.vue'
import { createProject } from '../../domain/createProject'
import { withColors } from '../../domain/canvas'
import { findBead } from '../../domain/beads'
import { loadProjects, saveProjects } from '../../services/libraryStore'
import { en } from '../../i18n/en'
import { fillBlanks } from '../../domain/fillBlanks'
import { mountShellParts, mountShellPartsOn } from '../../testUtils/shellHost'
import { choosePanelOption } from '../../testUtils/choosePanelOption'
import { memoryAccount } from '../../services/memoryAccount'
import { refuseStorageWrites } from '../../testUtils/storageWrites'
import { backgroundOf, canvasOf, frameIdOf, frameOf, framesOf, layerOf } from '../../domain/layerRecord'
import { MAX_FRAMES } from '../../domain/frameLimit'
import { withFrameSheet } from '../../domain/frameSheet'
import { withLayers } from '../../testUtils/layerFields'
import { newReferenceImage, withReferenceImage } from '../../domain/referenceImage'
import { downloadFile } from '../../services/fileDownload'

vi.mock('../../services/fileDownload', () => ({ downloadFile: vi.fn() }))
// A browser that can't be asked to install, so Menu's Install app pushes its steps (ticket 1385).
vi.mock('../../composables/shell/useInstallApp', async () => {
  const { shallowRef } = await import('vue')
  return { useInstallApp: () => ({ way: shallowRef('ios'), installedApart: false, prompt: () => {} }) }
})

/** Menu, Project and Export reach their flows and dialogs without the canvas (tickets 232, 443, 0618), one
 * test per control → flow. What the panels hold is in MenuPanel and ProjectPanel, Back, Escape and focus in AppPanel
 * and useOverlayLayer, the rules in the flows, and a strip button opening its panel in the App tests. */

const moth = () => createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Moth', size: { width: 10, height: 10, unit: 'beads' } })
const other = () => (withLayers(moth(), { id: 'other', name: 'Other' }))

beforeEach(() => {
  saveProjects([moth()])
})

afterEach(() => vi.restoreAllMocks())

const mountPanels = () => mountShellParts(AppPanels, AppDialogs)
/** With the canvas box, where the Projects library page is drawn (ticket 1314). */
const mountWithLibraryPage = () => mountShellParts(AppPanels, AppDialogs, CanvasPanel)
type Mounted = ReturnType<typeof mountPanels>

const names = () => loadProjects().map((project) => canvasOf(project).name).sort()
const text = ({ wrapper }: Mounted, testId: string) => wrapper.get(`[data-testid="${testId}"]`).text()
const click = async ({ wrapper }: Mounted, testId: string) => {
  await wrapper.get(`[data-testid="${testId}"]`).trigger('click')
  await flushPromises()
}
/** Picks a value in a PanelPicker's menu or a SegmentedControl. */
const choose = async ({ wrapper }: Mounted, testId: string, value: string) => {
  const opener = wrapper.find(`[data-testid="${testId}"] button[aria-haspopup]`)
  if (opener.exists()) await opener.trigger('click')
  await wrapper.get(`[data-testid="${testId}"] [data-value="${value}"]`).trigger('click')
  await flushPromises()
}

/** Menu's Projects library, as its row opens it: the App page in the canvas box (ticket 1314). */
async function openSavedProjects(mounted: Mounted) {
  await mounted.openPanel('menu')
  await click(mounted, 'menu-saved-projects')
}

/** Delete all Projects, from the library page's rail. */
async function deleteAllFromLibrary(mounted: Mounted) {
  await click(mounted, 'library-delete-all')
}

describe('Menu', () => {
  it('closes on Escape', async () => {
    const mounted = mountPanels()
    await mounted.openPanel('menu')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(mounted.wrapper.find('[data-testid="panel-body"]').exists()).toBe(false)
  })

  it('opens the Projects library as a page and closes the Menu, and New Project as its subpanel', async () => {
    const mounted = mountWithLibraryPage()
    await openSavedProjects(mounted)
    expect(mounted.wrapper.find('[data-testid="library-page"]').exists()).toBe(true)
    expect(mounted.wrapper.find('[data-testid="panel-body"]').exists()).toBe(false)

    await mounted.openPanel('menu')
    await click(mounted, 'menu-new-project')
    expect(text(mounted, 'panel-sub-title')).toBe(en.projects.newProjectButton)
    expect(mounted.wrapper.find('[data-testid="bead-section"]').exists()).toBe(true)
  })

  it("pushes Install app's steps after Back from Keyboard shortcuts (ticket 1385)", async () => {
    const mounted = mountPanels()
    await mounted.openPanel('menu')
    await click(mounted, 'menu-item-shortcuts')
    await click(mounted, 'panel-back')
    await click(mounted, 'menu-item-install')
    expect(text(mounted, 'panel-sub-title')).toBe(en.panels.install.title)
    expect(mounted.wrapper.find('[data-testid="install-steps"]').exists()).toBe(true)
  })

  it('pushes Keyboard shortcuts from Help, wider than Menu with `?` in its header (ticket 1159)', async () => {
    const mounted = mountPanels()
    const width = () => mounted.wrapper.get<HTMLElement>('[data-testid="panel-dropdown"]').element.style.width
    await mounted.openPanel('menu')
    await click(mounted, 'menu-item-shortcuts')
    expect(text(mounted, 'panel-sub-title')).toBe(en.shortcutsHelp.title)
    expect(text(mounted, 'panel-sub-key')).toBe('?')
    expect(mounted.wrapper.find('[data-testid="shortcuts-help"]').exists()).toBe(true)
    expect(width()).toBe('var(--panel-width-wide)')

    await click(mounted, 'panel-back')
    expect(width()).toBe('')
  })

  it('opens on its root list over the converter, even with an empty library, so leaving asks first (ticket 0861)', async () => {
    saveProjects([])
    const mounted = mountPanels()
    mounted.panels.onOpenConvertImage()
    await flushPromises()
    await mounted.openPanel('menu')
    expect(mounted.wrapper.find('[data-testid="menu-new-project"]').exists()).toBe(true)
    expect(mounted.wrapper.find('[data-testid="create-project"]').exists()).toBe(false)
  })

  it('deletes every Project after a confirmation, leaving none open; Cancel keeps them', async () => {
    saveProjects([moth(), other()])
    const mounted = mountWithLibraryPage()
    await openSavedProjects(mounted)
    await deleteAllFromLibrary(mounted)
    await click(mounted, 'confirm-modal-cancel')
    expect(mounted.wrapper.find('[data-testid="delete-all-projects-modal"]').exists()).toBe(false)
    expect(loadProjects()).toHaveLength(2)

    await openSavedProjects(mounted)
    await deleteAllFromLibrary(mounted)
    await click(mounted, 'confirm-modal-confirm')

    expect(loadProjects()).toEqual([])
    expect(mounted.panels.activeProject.value).toBeUndefined()
  })

  it('asks Delete all naming how many, whose Delete and save all saves them, then deletes (tickets 0984, 1283)', async () => {
    saveProjects([moth(), other()])
    const mounted = mountWithLibraryPage()
    await openSavedProjects(mounted)
    await deleteAllFromLibrary(mounted)

    expect(text(mounted, 'delete-all-projects-modal')).toContain('Delete all 2 Projects?')
    await click(mounted, 'confirm-modal-more')
    expect(text(mounted, 'confirm-modal-choice-save-and-delete')).toBe(en.panels.menu.deleteAllAndSave)
    await click(mounted, 'confirm-modal-choice-save-and-delete')
    expect(names()).toEqual(['Moth', 'Other'])
    await click(mounted, 'confirm-modal-confirm')
    await vi.waitFor(() => expect(names()).toEqual([]))
    expect(downloadFile).toHaveBeenCalledWith(expect.stringMatching(/\.openbeads$/), expect.any(Uint8Array), 'application/json')
  })

  it('starts a Project from a Starter: a category, an option, and Create puts it in place and closes the panel (ticket 0596)', async () => {
    const mounted = mountPanels()
    await mounted.openPanel('menu')
    await click(mounted, 'menu-new-project')
    await click(mounted, 'pick-starter')
    await click(mounted, 'starter-category-shapes')
    await click(mounted, 'starter-card-star')
    await click(mounted, 'create-starter-project')

    expect(frameOf(loadProjects().find((project) => canvasOf(project).name === en.frame.shapes.star))).toMatchObject({ shape: 'star' })
    expect(mounted.wrapper.find('[data-testid="panel-body"]').exists()).toBe(false)
  })

  it('deletes a Project from the Projects library at once, asking nothing, and lists it in Recently deleted (tickets 232, 1318)', async () => {
    saveProjects([moth(), other()])
    const mounted = mountWithLibraryPage()
    await openSavedProjects(mounted)
    await click(mounted, 'remove-project-other')

    expect(mounted.wrapper.find('[data-testid="delete-project-modal"]').exists()).toBe(false)
    await vi.waitFor(() => expect(names()).toEqual(['Moth']))
    await click(mounted, 'library-list-deleted')
    expect(mounted.wrapper.findAll('[data-testid="deleted-row"]')).toHaveLength(1)
    expect(text(mounted, 'deleted-kind')).toBe(en.projects.deletedProjectKind)
    await click(mounted, 'restore-deleted-other')
    await vi.waitFor(() => expect(names()).toEqual(['Moth', 'Other']))
  })

  it('opens a picked Project at once and puts the library away, asking nothing, with no color pick waiting (tickets 232, 0860)', async () => {
    saveProjects([other(), moth()])
    const mounted = mountWithLibraryPage()
    const open = mounted.panels.activeProject.value!
    const picked = open.id === 'other' ? moth() : other()
    await openSavedProjects(mounted)
    await click(mounted, `select-project-${picked.id}`)

    expect(mounted.wrapper.find('[data-testid="switch-project-modal"]').exists()).toBe(false)
    expect(mounted.wrapper.find('[data-testid="panel-body"]').exists()).toBe(false)
    expect(mounted.panels.activeProject.value!.id).toBe(picked.id)
    expect(mounted.wrapper.getComponent(ProjectSurface).props('tools')?.picking).toBe(false)
  })

  it('asks first only when the open Project is not saved, offering Save and switch and Switch without saving (tickets 232, 0860)', async () => {
    saveProjects([other(), moth()])
    const mounted = mountWithLibraryPage()
    const picked = mounted.panels.activeProject.value!.id === 'other' ? moth() : other()
    refuseStorageWrites('openbeads:patterns')
    mounted.panels.manageProject.onRenameProject('Current')
    await openSavedProjects(mounted)
    await click(mounted, `select-project-${picked.id}`)

    expect(text(mounted, 'switch-project-modal')).toContain('“Current” is not saved')
    expect(text(mounted, 'confirm-modal-confirm')).toBe(en.switchProject.saveButton)

    await click(mounted, 'confirm-modal-confirm')
    expect(text(mounted, 'switch-project-save-failed')).toBe(en.storage.saveFailedMessage)

    await click(mounted, 'confirm-modal-more')
    expect(text(mounted, 'confirm-modal-choice-unsaved')).toBe(en.switchProject.switchWithoutButton)
    await click(mounted, 'confirm-modal-choice-unsaved')
    await click(mounted, 'confirm-modal-confirm')
    expect(mounted.panels.activeProject.value!.id).toBe(picked.id)
  })
})

describe('Keep Projects (tickets 0839, 0936)', () => {
  const persist = vi.fn(async () => false)
  beforeEach(() => {
    persist.mockClear()
    Object.defineProperty(navigator, 'storage', { configurable: true, value: { persisted: async () => false, persist } })
  })
  afterEach(() => void delete (navigator as { storage?: unknown }).storage)

  it('wires Save Project file to the browser\'s ask', async () => {
    const mounted = mountPanels()
    await mounted.openPanel('project')
    await click(mounted, 'save-project-file')
    await vi.waitFor(() => expect(persist).toHaveBeenCalledOnce())
  })
})

describe('Project', () => {
  it('sets the Canvas from its Layer settings: Technique and its settings as Undo steps (ticket 0670)', async () => {
    const mounted = mountPanels()
    await mounted.openPanel('project')
    await choose(mounted, 'canvas-technique', 'brick')
    await click(mounted, 'canvas-brick-drop-more')
    const saved = () => loadProjects()[0]
    expect(layerOf(saved(), 'canvas')).toMatchObject({ weave: { technique: 'brick', techniqueSettings: { brickDrop: 2 } } })
    expect(layerOf(saved(), frameIdIn(saved()))).toMatchObject({ weave: { technique: 'loom' } })

    mounted.canvas.selectModes.onUndo()
    mounted.canvas.selectModes.onUndo()
    expect(layerOf(saved(), 'canvas')).toMatchObject({ weave: { technique: 'loom' } })
  })

  it('says the Frame stays after the Canvas takes another Technique; its actions reach the Frame\'s own change and ask for its settings popover (tickets 0935, 1222)', async () => {
    const mounted = mountPanels()
    await mounted.openPanel('project')
    await choose(mounted, 'canvas-technique', 'brick')
    const toast = () => mounted.canvas.toastFlow.toasts.find((each) => each.id === 'frame-stays')
    expect(toast()).toBeDefined()
    toast()!.action!.run()
    await flushPromises()
    expect(layerOf(loadProjects()[0]!, frameIdIn(loadProjects()[0]!))).toMatchObject({ weave: { technique: 'brick' } })

    await choose(mounted, 'canvas-technique', 'peyote')
    toast()!.secondAction!.run()
    await flushPromises()
    expect(mounted.canvas.frameFlow.popoverAsked).toBe(frameIdIn(loadProjects()[0]!))
  })

  it('removes the reference image after a confirmation, saved with no Undo step (ticket 0790)', async () => {
    saveProjects([withReferenceImage(moth(), newReferenceImage({ name: 'rose.webp', type: 'image/webp', width: 40, height: 20, bytes: 9 }, { x: 0, y: 0, width: 100, height: 100 }))])
    const mounted = mountPanels()
    await mounted.openPanel('project')
    await click(mounted, 'reference-image-remove')
    expect(mounted.wrapper.find('[data-testid="remove-reference-image-modal"]').exists()).toBe(true)
    await click(mounted, 'confirm-modal-confirm')
    await flushPromises()
    expect(loadProjects()[0]!.referenceImage).toBeUndefined()
    expect(mounted.canvas.undoHistory.canUndo).toBe(false)
  })

  it('renames from the pencil, and Try again saves what a full storage refused', async () => {
    const mounted = mountPanels()
    await mounted.openPanel('project')
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    await click(mounted, 'project-name-edit')
    await mounted.wrapper.get<HTMLInputElement>('[data-testid="project-name-input"]').setValue('Owl')
    await mounted.wrapper.get('[data-testid="project-name-form"]').trigger('submit')
    await flushPromises()
    expect(names()).toEqual(['Moth'])

    setItem.mockRestore()
    await click(mounted, 'save-try-again')
    expect(names()).toEqual(['Owl'])
    expect(text(mounted, 'save-state')).toBe(en.panels.project.savedLocal)
  })

  it('deletes the open Project at once, and the other Project opens (tickets 0842, 1318)', async () => {
    saveProjects([moth(), other()])
    const mounted = mountPanels()
    await mounted.openPanel('project')
    const open = text(mounted, 'project-name')
    await click(mounted, 'project-delete')

    expect(mounted.wrapper.find('[data-testid="delete-project-modal"]').exists()).toBe(false)
    expect(loadProjects().map((project) => canvasOf(project).name)).toEqual([open === 'Moth' ? 'Other' : 'Moth'])
    expect(mounted.panels.activeProject.value?.id).toBe(loadProjects()[0]!.id)
  })

  it('gives focus to the Project button when a question its row asked is answered Cancel or Escape, starting on Cancel (ticket 0939)', async () => {
    const stripButton = document.createElement('button')
    stripButton.dataset.testid = 'strip-project'
    document.body.append(stripButton)
    const mounted = mountPanels()
    for (const [row, close] of [['project-clear', 'cancel'], ['project-clear', 'escape']] as const) {
      await mounted.openPanel('project')
      const opener = mounted.wrapper.get(`[data-testid="${row}"]`)
      ;(opener.element as HTMLElement).focus()
      await click(mounted, row)
      expect(document.activeElement).toBe(mounted.wrapper.get('[data-testid="confirm-modal-cancel"]').element)
      if (close === 'cancel') await click(mounted, 'confirm-modal-cancel')
      else {
        document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await flushPromises()
      }
      expect(mounted.wrapper.find('.app-modal').exists()).toBe(false)
      expect(document.activeElement).toBe(stripButton)
    }
    stripButton.remove()
  })

  it('replaces the Canvas\'s Bead after a confirmation, the Frame keeping its own; Cancel keeps it (tickets 48, 0665, 0670)', async () => {
    const mounted = mountPanels()
    const pickReplacement = async () => {
      await mounted.openPanel('project')
      await choose(mounted, 'bead-type', findBead('toho/round/11-0')!.formFactor.id)
    }
    await pickReplacement()
    expect(mounted.wrapper.find('[data-testid="replace-bead-modal"]').exists()).toBe(true)
    await click(mounted, 'confirm-modal-cancel')
    expect(mounted.wrapper.find('[data-testid="replace-bead-modal"]').exists()).toBe(false)
    expect(canvasOf(loadProjects()[0]).beadId).toBe('toho/cube/1.5mm')

    await pickReplacement()
    await click(mounted, 'confirm-modal-confirm')
    expect(canvasOf(loadProjects()[0]).beadId).toBe('toho/round/11-0')
    expect(frameOf(loadProjects()[0])!.beadId).toBe('toho/cube/1.5mm')
  })
})

describe('The Project panel\'s Frames (ticket 1222)', () => {
  /** Unfolds "add a frame", which folds once the Project has a Frame. */
  async function unfoldAdd(mounted: Mounted) {
    if (mounted.wrapper.find('[data-testid="frame-from-starter"]').exists()) return
    await mounted.wrapper.get('[data-testid="project-frames-add"] .panel-section__header').trigger('click')
  }

  /** Frame from starter's Triangle, put on the open Project through the panel's Subpanel. */
  async function addTriangle(mounted: Mounted) {
    await mounted.openPanel('project')
    await unfoldAdd(mounted)
    await click(mounted, 'frame-from-starter')
    await click(mounted, 'starter-category-shapes')
    await click(mounted, 'starter-card-triangle')
    await click(mounted, 'create-starter-project')
  }

  it('fits a Frame to the drawing, which the panel then lists (tickets 555, 1222)', async () => {
    const open = withFrameSheet(moth(), undefined, { frame: frameIdIn(moth()) })
    saveProjects([withLayers(open, { beads: withColors({}, [{ row: 2, column: 2, color: '#ff0000' }, { row: 4, column: 5, color: '#00ff00' }]) })])
    const mounted = mountPanels()
    await mounted.openPanel('project')
    await click(mounted, 'frame-fit')

    expect(framesOf(loadProjects()[0]!)).toHaveLength(1)
    expect(mounted.wrapper.findAll('[data-testid="project-frame"]')).toHaveLength(1)
  })

  it('takes Select to draw a Frame from the panel, and Piece to frame a Piece from Export, each closing its panel (tickets 568, 0847)', async () => {
    saveProjects([withFrameSheet(moth(), undefined, { frame: frameIdIn(moth()) })])
    const mounted = mountPanels()
    for (const [panel, button, tool] of [['project', 'frame-select', 'select'], ['export', 'export-select-piece-frame', 'piece']] as const) {
      await mounted.openPanel(panel)
      await click(mounted, button)
      expect(mounted.panels.overlays.openPanel).toBeNull()
      expect(mounted.canvas.toolAndColor.activeTool).toBe(tool)
      expect(mounted.canvas.toastFlow.toasts.map((toast) => toast.id)).toEqual(['select-frame'])
    }
  })

  it('puts a Starter on the open Project as its Frame, and closes the panel (tickets 555, 0596)', async () => {
    const open = withFrameSheet(moth(), undefined, { frame: frameIdIn(moth()) })
    saveProjects([open])
    const mounted = mountPanels()
    await addTriangle(mounted)

    expect(frameOf(loadProjects()[0])).toMatchObject({ shape: 'triangle', name: fillBlanks(en.frame.defaultName, { n: 1 }) })
    expect(mounted.wrapper.find('[data-testid="panel-body"]').exists()).toBe(false)
  })

  it('adds a Starter\'s Frame beside the one there, which stays as it is', async () => {
    const mounted = mountPanels()
    const before = frameOf(loadProjects()[0])!
    await addTriangle(mounted)

    const frames = framesOf(loadProjects()[0]!)
    expect(frames).toHaveLength(2)
    expect(frames[0]).toEqual(before)
    expect(frames[1]).toMatchObject({ shape: 'triangle' })
  })

  it('lists the Frames by name, each with its own rows; Remove Frame… asks, Export this Frame… opens Export on it (tickets 1221, 1222)', async () => {
    const mounted = mountPanels()
    await addTriangle(mounted)
    await mounted.openPanel('project')
    // With two Frames "frames" is folded: unfolded to reach its rows.
    await mounted.wrapper.get('[data-testid="project-frames-list"] .panel-section__header').trigger('click')
    const listed = mounted.wrapper.findAll('[data-testid="project-frame"]')
    expect(listed).toHaveLength(2)
    const second = frameIdOf(framesOf(loadProjects()[0]!)[1]!)

    await listed[1]!.get('[data-testid="project-frame-export"]').trigger('click')
    expect(mounted.panels.overlays.openPanel).toBe('export')
    expect(mounted.panels.overlays.exportedFrame).toBe(second)
  })

  it('disables every way of making a Frame at the most Frames, saying why', async () => {
    let full = moth()
    for (let made = 1; made < MAX_FRAMES; made += 1) full = withFrameSheet(full, { rows: 5, columns: 5, technique: 'loom', beads: {} }, { frame: frameIdOf({ id: `frame-${made}` }) })
    saveProjects([full])
    const mounted = mountPanels()
    await mounted.openPanel('project')
    await unfoldAdd(mounted)
    expect(mounted.wrapper.get('[data-testid="frame-from-starter"]').attributes('aria-disabled')).toBe('true')
    expect(mounted.wrapper.get('[data-testid="frame-fit"]').attributes('aria-disabled')).toBe('true')
    expect(mounted.wrapper.get('[data-testid="frame-select"]').attributes('aria-disabled')).toBe('true')
  })
})

describe('Backgrounds (ticket 0666)', () => {
  it('saves the Canvas\'s from the Project panel and the Frame\'s from its Margin color popover, each on its own', async () => {
    const mounted = mountPanels()
    await mounted.openPanel('project')
    await click(mounted, 'background-color-stone')
    expect(backgroundOf(loadProjects()[0], 'canvas')).toBe(2)

    mounted.canvas.backgroundFlow.setBackground(frameIdIn(loadProjects()[0]!), 3)
    expect(backgroundOf(loadProjects()[0], frameIdIn(loadProjects()[0]!))).toBe(3)
    expect(backgroundOf(loadProjects()[0], 'canvas')).toBe(2)
  })

  it('starts a new Project\'s layers on the last one picked', async () => {
    const mounted = mountPanels()
    await mounted.openPanel('project')
    await click(mounted, 'background-color-stone')
    await mounted.openPanel('menu')
    await click(mounted, 'menu-new-project')
    await click(mounted, 'pick-starter')
    await click(mounted, 'starter-category-shapes')
    await click(mounted, 'starter-card-star')
    await click(mounted, 'create-starter-project')

    const star = loadProjects().find((project) => canvasOf(project).name === en.frame.shapes.star)!
    expect([backgroundOf(star, 'canvas'), backgroundOf(star, frameIdIn(star))]).toEqual([2, 2])
  })
})

describe('The Export panel', () => {
  it('exports the whole Project as a Project file from the strip\'s panel (ticket 1343)', async () => {
    vi.mocked(downloadFile).mockClear()
    saveProjects([withLayers(moth(), { frame: { row: 2, column: 3, rows: 6, columns: 5, technique: 'loom', beads: withColors({}, [{ row: 0, column: 0, color: '#ff0000' }]) } })])
    const mounted = mountPanels()
    await mounted.openPanel('export')
    await click(mounted, 'export-project-file')
    await vi.waitFor(() => expect(downloadFile).toHaveBeenCalledWith(expect.stringMatching(/\.openbeads$/), expect.any(Uint8Array), 'application/json'))
  })

  it('saves the Frame as a Motif file from the panel\'s Motif button', async () => {
    vi.mocked(downloadFile).mockClear()
    saveProjects([withLayers(moth(), { frame: { row: 2, column: 3, rows: 6, columns: 5, technique: 'loom', beads: withColors({}, [{ row: 0, column: 0, color: '#ff0000' }]) } })])
    const mounted = mountPanels()
    await mounted.openPanel('export')
    await click(mounted, 'export-motif-file')
    await vi.waitFor(() => expect(downloadFile).toHaveBeenCalledWith(expect.stringMatching(/\.openbeads$/), expect.any(Uint8Array), 'application/json'))
  })

  it('sets the maker name on the Project from Name on exports, and shows it (tickets 443, 554)', async () => {
    const mounted = mountPanels()
    await mounted.openPanel('export')
    await click(mounted, 'export-maker-name-add')
    await mounted.wrapper.get('[data-testid="export-maker-name-input"]').setValue('Maria Kovaleva')
    await mounted.wrapper.get('[data-testid="export-maker-name-form"]').trigger('submit')
    await flushPromises()

    expect(loadProjects()[0]!.makerName).toBe('Maria Kovaleva')
    expect(text(mounted, 'export-maker-name')).toBe('Maria Kovaleva')
  })

  it('is not opened by the Project panel\'s Export row, which unfolds the rows in Project and saves nothing (ticket 1058)', async () => {
    vi.mocked(downloadFile).mockClear()
    const mounted = mountPanels()
    await mounted.openPanel('project')
    await click(mounted, 'project-export')
    await nextTick()

    expect(mounted.wrapper.find('[data-testid="project-panel"]').exists()).toBe(true)
    expect(mounted.wrapper.find('[data-testid="export-panel"]').exists()).toBe(false)
    expect(downloadFile).not.toHaveBeenCalled()
  })

  it('opens on its first row, Picture, from its strip button (ticket 0939)', async () => {
    saveProjects([withLayers(moth(), { beads: withColors({}, [{ row: 2, column: 2, color: '#ff0000' }]) })])
    const mounted = mountPanels()
    await mounted.openPanel('export')
    await flushPromises()
    expect(document.activeElement).toBe(mounted.wrapper.get('[data-testid="export-png"]').element)
  })

  it('fits a frame to the drawing from the no-Frame view, then shows the exports (ticket 0652)', async () => {
    const open = withFrameSheet(moth(), undefined, { frame: frameIdIn(moth()) })
    saveProjects([withLayers(open, { beads: withColors({}, [{ row: 2, column: 2, color: '#ff0000' }, { row: 4, column: 5, color: '#00ff00' }]) })])
    const mounted = mountPanels()
    await mounted.openPanel('export')
    expect(mounted.wrapper.find('[data-testid="export-png"]').exists()).toBe(false)

    await click(mounted, 'export-fit')

    expect(frameOf(loadProjects()[0])).toBeDefined()
    expect(mounted.wrapper.find('[data-testid="export-png"]').exists()).toBe(true)
  })
})

describe('Account (ticket 0078)', () => {
  const ann = { email: 'ann@example.com', plan: 'free' } as const
  const mountOn = (account: ReturnType<typeof memoryAccount>) => mountShellPartsOn({ account }, AppPanels, AppDialogs)

  it('opens the Sign in Subpanel from the Menu’s Sign in, and Continue with Google starts the sign-in with the check’s token', async () => {
    const account = memoryAccount()
    const mounted = mountOn(account)
    await mounted.openPanel('menu')
    await click(mounted, 'menu-sign-in')
    expect(text(mounted, 'panel-sub-title')).toBe(en.account.signIn)
    expect(document.activeElement).toBe(mounted.wrapper.get('[data-testid="sign-in-google"]').element)
    await click(mounted, 'sign-in-google')
    expect(account.state.started).toEqual(['memory-token'])
    expect(text(mounted, 'sign-in-google')).toBe(en.account.openingGoogle)
  })

  it('opens nothing and shows the toast when the backend can’t be reached, the row still enabled', async () => {
    const mounted = mountOn(memoryAccount({ backend: { ok: false, reason: 'unavailable', retryAfterSeconds: 900 } }))
    await mounted.openPanel('menu')
    await click(mounted, 'menu-sign-in')
    expect(mounted.wrapper.find('[data-testid="sign-in-panel"]').exists()).toBe(false)
    expect(mounted.wrapper.get('[data-testid="menu-sign-in"]').attributes('aria-disabled')).toBeUndefined()
    expect(mounted.canvas.toastFlow.toasts.map((toast) => [toast.text, toast.tone])).toEqual([['Signing in is temporarily unavailable. Try again in 15 min.', 'warning']])
  })

  it('opens the Menu on its Account section back from Google signed in, with no toast, also when the section was folded and the library is empty', async () => {
    saveProjects([])
    localStorage.setItem('openbeads:panel-sections-closed', 'menu:account')
    const mounted = mountOn(memoryAccount({ returned: 'signed-in', session: ann }))
    await flushPromises()
    expect(mounted.panels.overlays.openPanel).toBe('menu')
    expect(text(mounted, 'menu-account-email')).toBe('ann@example.com')
    expect(mounted.wrapper.find('[data-testid="create-project"]').exists()).toBe(false)
    expect(mounted.canvas.toastFlow.toasts).toEqual([])
  })

  it('opens the Menu on the Sign in Subpanel back from Google refused, with the reason, and forgets it once the Subpanel is left', async () => {
    const mounted = mountOn(memoryAccount({ returned: 'paused' }))
    await flushPromises()
    expect(text(mounted, 'panel-sub-title')).toBe(en.account.signIn)
    expect(text(mounted, 'sign-in-refusal')).toBe(en.account.paused)
    await click(mounted, 'panel-back')
    await click(mounted, 'menu-sign-in')
    expect(mounted.wrapper.find('[data-testid="sign-in-refusal"]').exists()).toBe(false)
  })

  it('deletes the account from the Menu once “Delete your account?” is confirmed, and the Menu shows the Guest’s Sign in (ticket 0082)', async () => {
    const account = memoryAccount({ remembered: ann, session: ann })
    const mounted = mountOn(account)
    await mounted.openPanel('menu')
    await click(mounted, 'menu-delete-account')
    expect(text(mounted, 'delete-account-modal')).toContain(en.account.deleteTitle)
    await click(mounted, 'confirm-modal-cancel')
    expect(account.state.session).toEqual(ann)
    await mounted.openPanel('menu')
    await click(mounted, 'menu-delete-account')
    await click(mounted, 'confirm-modal-confirm')
    expect(account.state.session).toBeUndefined()
    await mounted.openPanel('menu')
    expect(mounted.wrapper.find('[data-testid="menu-sign-in"]').exists()).toBe(true)
  })

  it('links About to the privacy policy, in a new tab (ticket 0082)', async () => {
    const mounted = mountOn(memoryAccount())
    await mounted.openPanel('menu')
    const row = mounted.wrapper.get('[data-testid="menu-item-privacy"]')
    expect(row.attributes('href')).toBe('/privacy/')
    expect(row.attributes('target')).toBe('_blank')
  })

  it('signs out from the Menu, which then shows the Guest’s Sign in, and New Project still opens its own subpanel', async () => {
    const account = memoryAccount({ remembered: ann, session: ann })
    const mounted = mountOn(account)
    await mounted.openPanel('menu')
    await click(mounted, 'menu-sign-out')
    expect(account.state.session).toBeUndefined()
    expect(mounted.wrapper.find('[data-testid="menu-account"]').exists()).toBe(false)
    await click(mounted, 'menu-sign-in')
    await click(mounted, 'panel-back')
    await click(mounted, 'menu-new-project')
    expect(text(mounted, 'panel-sub-title')).toBe(en.projects.newProjectButton)
  })

  it('starts the Feedback sheet’s Email as the account’s, with its hint, until the address is changed', async () => {
    const mounted = mountOn(memoryAccount({ remembered: ann, session: ann }))
    await mounted.openPanel('menu')
    await click(mounted, 'menu-item-feedback')
    const email = mounted.wrapper.get('[data-testid="feedback-email"]')
    expect((email.element as HTMLInputElement).value).toBe('ann@example.com')
    expect(mounted.wrapper.text()).toContain(en.feedback.emailHintAccount)
    await email.setValue('')
    expect(mounted.wrapper.text()).not.toContain(en.feedback.emailHintAccount)
    expect(mounted.wrapper.text()).toContain(en.feedback.emailHint)
  })

  describe('the Settings kept in step (ticket 1086)', () => {
    const KEYS = ['openbeads:locale', 'openbeads:theme']
    afterEach(() => {
      for (const key of KEYS) localStorage.removeItem(key)
      for (const name of ['lang', 'data-theme', 'style']) document.documentElement.removeAttribute(name)
    })

    it('takes the account’s language and theme as the app opens, the way the Menu sets them', async () => {
      const at = Date.now() - 1000
      const settings = { language: { value: 'ru', changedAt: at }, theme: { value: 'dark', changedAt: at } } as const
      const account = memoryAccount({ remembered: ann, session: ann, settings })
      const mounted = mountOn(account)
      await flushPromises()
      expect(document.documentElement.lang).toBe('ru')
      expect(document.documentElement.dataset.theme).toBe('dark')
      expect(KEYS.map((key) => localStorage.getItem(key))).toEqual(['ru', 'dark'])
      await mounted.openPanel('menu')
      expect(document.documentElement.lang).toBe('ru')
      expect(account.state.sent).toEqual([])
      expect(mounted.canvas.toastFlow.toasts).toEqual([])
    })

    it('sends a signed-in person’s pick in the Menu at once', async () => {
      const at = Date.now() - 1000
      const settings = { language: { value: 'en', changedAt: at }, theme: { value: 'device', changedAt: at } } as const
      const account = memoryAccount({ remembered: ann, session: ann, settings })
      const mounted = mountShellPartsOn({ account }, AppPanels, AppDialogs, CanvasStrip)
      await flushPromises()
      await mounted.openPanel('menu')
      await choosePanelOption(mounted.wrapper, 'theme-picker', 'dark')
      await choosePanelOption(mounted.wrapper, 'language-switcher', 'pl')
      await flushPromises()
      expect(account.state.settings).toMatchObject({ language: { value: 'pl' }, theme: { value: 'dark' } })
      expect(account.state.waiting).toEqual({})
    })
  })
})
