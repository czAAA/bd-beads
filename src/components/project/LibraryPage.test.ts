import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import ProjectRow from './ProjectRow.vue'
import { createProject } from '../../domain/createProject'
import { MAX_FRAMES } from '../../domain/frameLimit'
import { withFrameSheet } from '../../domain/frameSheet'
import { MAX_IMAGE_COLORS } from '../../domain/imageConversion'
import { frameIdOf } from '../../domain/layerRecord'
import type { DeletedItem } from '../../domain/recentlyDeleted'
import { libraryPageContext, type LibraryPageState } from '../../testUtils/libraryPageContext'
import LibraryPageHost from '../../testUtils/LibraryPageHost.vue'

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'en')
})

const make = (name: string) => createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name, size: { width: 4, height: 4, unit: 'beads' } })
const first = make('Moth')
const second = make('Fern')
const motif = (id: string) => ({ id, name: id, technique: 'loom' as const, gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [{ row: 0, column: 0, color: '#e63746' }], codes: {}, addedAt: Date.UTC(2026, 10, 12, 12) })

let library: ReturnType<typeof libraryPageContext>
function mountPage(state: LibraryPageState = {}) {
  library = libraryPageContext({ projects: [first, second], ...state })
  return mount(LibraryPageHost, { props: { context: library }, global: { stubs: { ProjectThumbnail: true } } })
}

describe('LibraryPage (ticket 1314)', () => {
  it('has a rail with the two lists and their counts, the current one marked', () => {
    const wrapper = mountPage({ shelf: [motif('Rose')] })
    expect(wrapper.get('[data-testid="library-list-projects"]').text()).toContain('2')
    expect(wrapper.get('[data-testid="library-list-projects"]').attributes('aria-current')).toBe('true')
    expect(wrapper.get('[data-testid="library-list-shelf"]').text()).toContain('1')
    expect(wrapper.get('[data-testid="library-list-shelf"]').attributes('aria-current')).toBeUndefined()
  })

  it('switches list from the rail', async () => {
    const wrapper = mountPage()
    await wrapper.get('[data-testid="library-list-shelf"]').trigger('click')
    expect(library.libraryView.value).toBe('shelf')
  })

  it('draws the Projects as tags under a dashed New Project row that asks for the Menu\'s New Project', async () => {
    const wrapper = mountPage({ activeProject: first })
    expect(wrapper.findAll('[data-testid="project-item"]')).toHaveLength(2)
    expect(wrapper.get(`[data-testid="select-project-${first.id}"]`).attributes('aria-pressed')).toBe('true')
    await wrapper.get('[data-testid="library-new-project"]').trigger('click')
    await wrapper.get(`[data-testid="select-project-${second.id}"]`).trigger('click')
    expect(library.onNewProject).toHaveBeenCalledTimes(1)
    expect(library.onSelectProject.mock.calls).toEqual([[second.id]])
  })

  it('searches the Projects by name', async () => {
    const wrapper = mountPage()
    await wrapper.get('[data-testid="library-search"]').setValue('fer')
    expect(wrapper.findAll('[data-testid="project-item"]')).toHaveLength(1)
    await wrapper.get('[data-testid="library-search"]').setValue('zzz')
    expect(wrapper.get('[data-testid="library-nothing"]').text()).toContain('zzz')
  })

  it('has Export library, the Library size and Delete all Projects at the rail\'s foot, in that order (ticket 1349)', async () => {
    const wrapper = mountPage()
    expect(wrapper.find('[data-testid="library-import-file"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="library-export-all"]').text()).toBe('Export library')
    const foot = wrapper.get('.library-page__foot').html()
    expect(foot.indexOf('library-export-all')).toBeLessThan(foot.indexOf('library-size'))
    expect(foot.indexOf('library-size')).toBeLessThan(foot.indexOf('library-delete-all'))
    await wrapper.get('[data-testid="library-export-all"]').trigger('click')
    await wrapper.get('[data-testid="library-delete-all"]').trigger('click')
    expect(library.exportFlow.onExportLibraryFile).toHaveBeenCalledTimes(1)
    expect(library.manageProject.onRequestDeleteAllProjects).toHaveBeenCalledTimes(1)
  })

  it('goes on into the Shelf under the Projects, but not an empty one, nor in select mode (ticket 1349)', async () => {
    expect(mountPage().find('[data-testid="library-shelf"]').exists()).toBe(false)
    const wrapper = mountPage({ shelf: [motif('Rose')] })
    const html = wrapper.html()
    expect(html.indexOf('data-testid="project-list"')).toBeLessThan(html.indexOf('data-testid="library-shelf"'))
    await wrapper.get('[data-testid="library-select"]').trigger('click')
    expect(wrapper.find('[data-testid="library-shelf"]').exists()).toBe(false)
  })

  it('says nothing is named so only when neither the Projects nor the Shelf below has it (ticket 1349)', async () => {
    const wrapper = mountPage({ shelf: [motif('Rose')] })
    await wrapper.get('[data-testid="library-search"]').setValue('ros')
    expect(wrapper.find('[data-testid="library-nothing"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="paste-motif-Rose"]').exists()).toBe(true)
    await wrapper.get('[data-testid="library-search"]').setValue('fer')
    expect(wrapper.find('[data-testid="library-shelf"]').exists()).toBe(false)
    await wrapper.get('[data-testid="library-search"]').setValue('zzz')
    expect(wrapper.findAll('[data-testid="library-nothing"]')).toHaveLength(1)
  })

  it('shows the Shelf with its sections, tags and Save Shelf on the Shelf list', async () => {
    const wrapper = mountPage({ view: 'shelf', shelf: [motif('Rose')] })
    expect(wrapper.find('[data-testid="project-list"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="shelf-section-loom"]').text()).toContain('1 / 10')
    await wrapper.get('[data-testid="save-shelf"]').trigger('click')
    await wrapper.get('[data-testid="paste-motif-Rose"]').trigger('click')
    expect(library.shelfFlow.saveShelf).toHaveBeenCalledTimes(1)
    expect(library.onPasteMotif.mock.calls).toEqual([['Rose']])
  })

  it('offers a Motif as a Frame while a Project is open, off once it holds all the Frames it may', async () => {
    const button = '[data-testid="add-motif-frame-Rose"]'
    expect(mountPage({ view: 'shelf', shelf: [motif('Rose')] }).find(button).exists()).toBe(false)
    const wrapper = mountPage({ view: 'shelf', shelf: [motif('Rose')], activeProject: first })
    await wrapper.get(button).trigger('click')
    expect(library.onAddMotifAsFrame.mock.calls).toEqual([['Rose']])
    let full = first
    for (let made = 1; made < MAX_FRAMES; made += 1) full = withFrameSheet(full, { rows: 4, columns: 4, beads: {}, technique: 'loom' }, { frame: frameIdOf({ id: `frame-${made}` }) })
    library.activeProject.value = full
    await nextTick()
    expect(wrapper.get(button).attributes('aria-disabled')).toBe('true')
  })

  it('shows three cards in an empty library, each running its action, and no dashed row', async () => {
    const wrapper = mountPage({ projects: [] })
    expect(wrapper.find('[data-testid="library-new-project"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="library-card-convert-image"]').text()).toContain(`up to ${MAX_IMAGE_COLORS} colors`)
    expect(wrapper.find('[data-testid="library-card-import-file"]').exists()).toBe(true)
    await wrapper.get('[data-testid="library-card-new-project"]').trigger('click')
    await wrapper.get('[data-testid="library-card-convert-image"]').trigger('click')
    expect(library.onNewProject).toHaveBeenCalledTimes(1)
    expect(library.onConvertImage).toHaveBeenCalledTimes(1)
  })

  it('hands a picked file to Import file from the rail and from the empty card', async () => {
    const wrapper = mountPage({ projects: [] })
    const file = new File(['x'], 'a.openbeads')
    for (const id of ['library-import-file', 'library-card-import-file']) {
      const input = wrapper.get<HTMLInputElement>(`[data-testid="${id}"]`)
      Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })
      await input.trigger('change')
    }
    expect(library.importFile.onFile.mock.calls).toEqual([[file], [file]])
  })

  describe('rows (ticket 1315)', () => {
    const peyote = { ...createProject({ technique: 'peyote', beadId: 'toho-cube-1.5mm', name: 'Zed', size: { width: 6, height: 5, unit: 'beads' } }), createdAt: 5, updatedAt: 5 }
    const sealed = { id: 'big', name: 'Huge', createdAt: 1, updatedAt: 1, layerBeads: [900], beads: 900, stored: '{}' }
    const names = (wrapper: ReturnType<typeof mountPage>) => wrapper.findAll('[data-testid^="select-project-"]').map((button) => button.attributes('aria-label')!.split(' ')[0])

    it('opens the Project from a press on its facts, not only on the tag behind them', async () => {
      const wrapper = mountPage()
      await wrapper.get('[data-testid="project-size-line"]').trigger('click')
      expect(library.onSelectProject).toHaveBeenCalledTimes(1)
    })

    it('shows what each Project is: size, edited, the Technique and Bead, with no Row progress', () => {
      const wrapper = mountPage()
      const row = wrapper.get('[data-testid="project-row"]')
      expect(row.get('[data-testid="project-size-line"]').text()).toBe('4 × 4 beads')
      expect(row.get('[data-testid="project-edited"]').text()).toMatch(/^edited .+ ago$/)
      expect(row.get('[data-testid="project-weave"]').text()).toContain('Loom')
      expect(row.text()).not.toMatch(/progress/i)
    })

    it('shows a sealed Project\'s bead count, with no pencil and no Duplicate', () => {
      const wrapper = mountPage({ sealed: [sealed] })
      const row = wrapper.findAll('[data-testid="project-row"]').find((each) => each.text().includes('Huge'))!
      expect(row.get('[data-testid="project-size-line"]').text()).toBe('900 beads')
      expect(row.find('[data-testid="rename-project-big"]').exists()).toBe(false)
      expect(row.find('[data-testid="duplicate-project-big"]').exists()).toBe(false)
      expect(row.find('[data-testid="more-duplicate-big"]').exists()).toBe(false)
    })

    it('has Save, Duplicate and Delete on every row and the same three in the more menu', async () => {
      const wrapper = mountPage()
      await wrapper.get(`[data-testid="save-project-file-${first.id}"]`).trigger('click')
      await wrapper.get(`[data-testid="duplicate-project-${first.id}"]`).trigger('click')
      await wrapper.get(`[data-testid="remove-project-${first.id}"]`).trigger('click')
      await wrapper.get(`[data-testid="project-more-${first.id}"]`).trigger('click')
      await wrapper.get(`[data-testid="more-duplicate-${first.id}"]`).trigger('click')
      expect(library.exportFlow.onDownloadFileOf.mock.calls).toEqual([[first.id]])
      expect(library.duplicateFlow.duplicate.mock.calls).toEqual([[first.id], [first.id]])
      expect(library.deleteProject.onDelete.mock.calls).toEqual([[first.id]])
    })

    it('says in editor for the open Project and in another tab when another tab draws it', async () => {
      const wrapper = mountPage({ activeProject: first })
      const kind = (id: string) => wrapper.get(`[data-testid="select-project-${id}"]`).element.parentElement!.querySelector('[data-testid="project-kind"]')!.textContent
      expect(kind(first.id)).toBe('project · in editor')
      expect(kind(second.id)).toBe('project')
      library.openElsewhere.value = true
      await nextTick()
      expect(kind(first.id)).toBe('project · in another tab')
    })

    it('writes the details Tooltip with the dates, Pieces, Frames and maker, and a sealed Project\'s two dates', () => {
      const made = { ...first, makerName: 'Mira', createdAt: Date.UTC(2026, 0, 5, 12), savedAt: Date.UTC(2026, 1, 6, 12) }
      const wrapper = mountPage({ projects: [made], sealed: [{ ...sealed, makerName: 'Ola' }] })
      const tips = wrapper.findAllComponents(ProjectRow).map((row) => row.props('tip'))
      expect(tips).toContain('Created Jan 5, 2026 · Last edited Feb 6, 2026 · 0 pieces · 1 frame · by Mira')
      expect(tips.some((tip) => tip.startsWith('made ') && tip.endsWith(' · by Ola'))).toBe(true)
    })

    it('badges a Linked file with its name', () => {
      const wrapper = mountPage({ linkedFiles: new Map([[first.id, 'moth.openbeads']]) })
      expect(wrapper.findAll('[data-testid="project-linked"]')).toHaveLength(1)
      expect(wrapper.get('[data-testid="project-linked"]').attributes('aria-label')?.replace(/\u00a0/g, ' ')).toBe('Linked file: moth.openbeads')
    })

    it('puts a quiet warning after the name of a Project with a layer over 250,000 beads, a sealed one too (ticket 1317)', () => {
      const huge = { ...sealed, layerBeads: [250_001], beads: 250_001 }
      const wrapper = mountPage({ sealed: [huge] })
      const flagged = wrapper.findAllComponents(ProjectRow).filter((row) => row.find('[data-testid="project-huge"]').exists())
      expect(flagged.map((row) => row.props('id'))).toEqual(['big'])
      expect(flagged[0]!.get('[data-testid="project-huge"]').attributes('aria-label')).toContain('add it to the Shelf and use Make Project')
      expect(mountPage().find('[data-testid="project-huge"]').exists()).toBe(false)
    })

    it('orders the rows by the sort it is given and asks for the menu\'s pick', async () => {
      const wrapper = mountPage({ projects: [first, second, peyote] })
      library.projectSort.value = 'name'
      await nextTick()
      expect(names(wrapper)).toEqual(['Fern', 'Moth', 'Zed'])
      await wrapper.get('[data-testid="library-sort"]').trigger('click')
      await wrapper.get('[data-testid="library-sort-size"]').trigger('click')
      expect(library.projectSort.value).toBe('size')
    })

    it('turns the order around with the arrow by Sort, which names it, and starts a newly picked sort forward (ticket 1349)', async () => {
      const wrapper = mountPage({ sort: 'name' })
      const arrow = () => wrapper.get('[data-testid="library-sort-order"]')
      expect(arrow().attributes('aria-label')).toBe('A to Z')
      await arrow().trigger('click')
      expect(library.projectSortReversed.value).toBe(true)
      expect(arrow().attributes('aria-label')).toBe('Z to A')
      expect(names(wrapper)).toEqual(['Moth', 'Fern'])
      await wrapper.get('[data-testid="library-sort"]').trigger('click')
      await wrapper.get('[data-testid="library-sort-size"]').trigger('click')
      expect(library.projectSortReversed.value).toBe(false)
    })

    it('filters the Projects to one Technique and back to All, sealed Projects only under All', async () => {
      const wrapper = mountPage({ projects: [first, second, peyote], sealed: [sealed] })
      expect(wrapper.findAll('[data-testid="project-item"]')).toHaveLength(4)
      await wrapper.get('[data-testid="library-filter-peyote"]').trigger('click')
      expect(names(wrapper)).toEqual(['Zed'])
      expect(wrapper.get('[data-testid="library-filter-peyote"]').attributes('aria-pressed')).toBe('true')
      await wrapper.get('[data-testid="library-filter-all"]').trigger('click')
      expect(wrapper.findAll('[data-testid="project-item"]')).toHaveLength(4)
    })

    it('leaves the Shelf without a sort or a filter', () => {
      const wrapper = mountPage({ view: 'shelf', shelf: [motif('Rose')] })
      expect(wrapper.find('[data-testid="library-sort"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="library-filter"]').exists()).toBe(false)
    })
  })

  describe('Recently deleted (ticket 1318)', () => {
    const gone: DeletedItem[] = [
      { kind: 'motif', deletedAt: Date.now() - 2 * 24 * 60 * 60 * 1000, motif: motif('Rose') },
      { kind: 'project', deletedAt: Date.now() - 60 * 60 * 1000, project: { id: 'owl', name: 'Owl', createdAt: 1, updatedAt: 1, layerBeads: [1], beads: 1, stored: '{}' } },
    ]

    it('has no rail row while it holds nothing, and one with its count when it does', () => {
      expect(mountPage().find('[data-testid="library-list-deleted"]').exists()).toBe(false)
      expect(mountPage({ deleted: gone }).get('[data-testid="library-list-deleted"]').text()).toContain('2')
    })

    it('lists each with its kind, how long ago and the days left, and its size, with Restore and Delete now', async () => {
      const wrapper = mountPage({ deleted: gone, view: 'deleted' })
      const rows = wrapper.findAll('[data-testid="deleted-row"]')
      expect(rows.map((row) => row.get('[data-testid="deleted-kind"]').text())).toEqual(['Motif', 'Project'])
      expect(rows[0]!.get('[data-testid="deleted-ago"]').text()).toBe('deleted 2 days ago · 5 days left')
      expect(rows[1]!.get('[data-testid="deleted-ago"]').text()).toBe('deleted 1 hour ago · 7 days left')
      expect(rows[1]!.get('[data-testid="deleted-size"]').text()).toBe('2\u00a0B')
      await rows[1]!.get('[data-testid="restore-deleted-owl"]').trigger('click')
      await rows[1]!.get('[data-testid="delete-now-owl"]').trigger('click')
      await wrapper.get('[data-testid="empty-deleted"]').trigger('click')
      expect(library.recentlyDeleted.restore.mock.calls).toEqual([['owl']])
      expect(library.recentlyDeleted.drop.mock.calls).toEqual([['owl']])
      expect(library.recentlyDeleted.empty).toHaveBeenCalledTimes(1)
    })

    it('goes back to the Projects when the last one has left', async () => {
      mountPage({ deleted: gone, view: 'deleted' })
      library.recentlyDeleted.items.value = []
      await nextTick()
      expect(library.libraryView.value).toBe('projects')
    })
  })
})

const plain = (text: string) => text.replace(/\u00a0/g, ' ')

describe('Library size and storage (ticket 1319)', () => {
  const bytes = new Map([[first.id, 1_234_000], [second.id, 940]])

  it('tells each row\'s size, the Library size and a Motif tag\'s facts', () => {
    const wrapper = mountPage({ projectBytes: bytes, libraryBytes: 48_200_000 })
    expect(wrapper.findAll('[data-testid="project-bytes"]').map((each) => plain(each.text())).sort()).toEqual(['1.2 MB', '940 B'])
    expect(plain(wrapper.get('[data-testid="library-size"]').text())).toBe('48.2 MB')
    expect(wrapper.get('[data-testid="library-size"]').attributes('aria-label')?.replace(/\u00a0/g, ' ')).toBe('Library size: 48.2 MB')
  })

  it('tells a Motif its beads, day and size on the Shelf', () => {
    const wrapper = mountPage({ view: 'shelf', shelf: [motif('Rose')], motifBytes: new Map([['Rose', 3100]]) })
    expect(plain(wrapper.get('[data-testid="motif-facts"]').text())).toBe('1 bead · added Nov 12 · 3.1 KB')
  })

  it('says the browser keeps it, or that it may clear it, with an Info', () => {
    expect(mountPage({ persisted: true }).get('[data-testid="storage-kept"]').text()).toBe('Kept by this browser')
    const wrapper = mountPage({ persisted: false })
    expect(wrapper.get('[data-testid="storage-may-clear"]').text()).toContain('Stored only in browser')
    expect(wrapper.find('[data-testid="storage-info"]').exists()).toBe(true)
  })

  it('shows the nudge only under pressure', () => {
    expect(mountPage().find('[data-testid="storage-nudge"]').exists()).toBe(false)
    expect(mountPage({ pressed: true }).get('[data-testid="storage-nudge"]').text()).toContain('This browser is short of room for your Projects.')
  })

  it('offers Recently deleted first, then the biggest Projects, never the open one', async () => {
    const gone: DeletedItem = { kind: 'motif', deletedAt: Date.now(), motif: motif('Old') }
    const wrapper = mountPage({ pressed: true, deleted: [gone], projectBytes: bytes, deletedBytes: 2000, activeProject: second })
    const offers = wrapper.findAll('[data-testid^="offer-"]:not(button)').map((each) => plain(each.text()))
    expect(offers[0]).toContain('Empty Recently deleted · 2.0 KB')
    expect(offers[1]).toContain('Moth · 1.2 MB')
    expect(offers).toHaveLength(2)
    await wrapper.get('[data-testid="offer-empty-deleted-button"]').trigger('click')
    await wrapper.get(`[data-testid="offer-save-delete-${first.id}"]`).trigger('click')
    expect(library.recentlyDeleted.empty).toHaveBeenCalledTimes(1)
    expect(library.manageProject.onSaveAndDeleteProject.mock.calls).toEqual([[first.id]])
  })

  it('leaves out the Recently deleted offer while it holds nothing', () => {
    expect(mountPage({ pressed: true, projectBytes: bytes }).find('[data-testid="offer-empty-deleted"]').exists()).toBe(false)
  })
})

describe('Select mode (ticket 1320)', () => {
  const bytes = new Map([[first.id, 1000], [second.id, 2500]])
  const enter = async (state: LibraryPageState = {}) => {
    const wrapper = mountPage({ projectBytes: bytes, ...state })
    await wrapper.get('[data-testid="library-select"]').trigger('click')
    return wrapper
  }

  it('enters from the header, puts a box on each row and ticks a row by a press instead of opening it', async () => {
    const wrapper = await enter()
    expect(wrapper.findAll('[data-testid="project-box"]')).toHaveLength(2)
    await wrapper.get(`[data-testid="select-project-${first.id}"]`).trigger('click')
    expect(library.onSelectProject).not.toHaveBeenCalled()
    expect(wrapper.get(`[data-testid="select-project-${first.id}"]`).attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid="select-count"]').text()).toBe('1 selected · 1.0\u00a0KB')
    await wrapper.get(`[data-testid="select-project-${first.id}"]`).trigger('click')
    expect(wrapper.get('[data-testid="select-count"]').text()).toContain('0 selected')
  })

  it('has no Select button on an empty library, and no row actions in select mode', async () => {
    expect(mountPage({ projects: [] }).find('[data-testid="library-select"]').exists()).toBe(false)
    const wrapper = await enter()
    expect(wrapper.find(`[data-testid="remove-project-${first.id}"]`).exists()).toBe(false)
  })

  it('saves the ticked Projects as one file, and Save as file and Delete wait for a tick', async () => {
    const wrapper = await enter()
    expect(wrapper.get('[data-testid="select-save"]').attributes('aria-disabled')).toBe('true')
    await wrapper.get(`[data-testid="select-project-${second.id}"]`).trigger('click')
    await wrapper.get('[data-testid="select-save"]').trigger('click')
    expect(library.exportFlow.onExportProjectsFile.mock.calls).toEqual([[[second.id]]])
    expect(wrapper.find('[data-testid="select-bar"]').exists()).toBe(true)
  })

  it('deletes the ticked Projects in one go and leaves select mode', async () => {
    const wrapper = await enter()
    await wrapper.get(`[data-testid="select-project-${first.id}"]`).trigger('click')
    await wrapper.get(`[data-testid="select-project-${second.id}"]`).trigger('click')
    await wrapper.get('[data-testid="select-delete"]').trigger('click')
    expect(library.deleteProject.onDeleteMany).toHaveBeenCalledTimes(1)
    expect([...library.deleteProject.onDeleteMany.mock.calls[0]![0]].sort()).toEqual([first.id, second.id].sort())
    expect(wrapper.find('[data-testid="select-bar"]').exists()).toBe(false)
  })

  it('turns the header\'s Select into Done while selecting (ticket 1349)', async () => {
    const wrapper = mountPage()
    const button = () => wrapper.get('[data-testid="library-select"]')
    await button().trigger('click')
    expect(button().text()).toBe('Done')
    await button().trigger('click')
    expect(wrapper.find('[data-testid="select-bar"]').exists()).toBe(false)
    expect(button().text()).toBe('Select')
  })

  it('leaves by Done and by Escape, the first Escape leaving select mode and not the page', async () => {
    const wrapper = await enter()
    await wrapper.get('[data-testid="select-done"]').trigger('click')
    expect(wrapper.find('[data-testid="select-bar"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-testid="project-box"]')).toHaveLength(0)

    await wrapper.get('[data-testid="library-select"]').trigger('click')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(wrapper.find('[data-testid="select-bar"]').exists()).toBe(false)
    expect(library.appPage.leave).not.toHaveBeenCalled()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(library.appPage.leave).toHaveBeenCalledTimes(1)
  })

  it('counts only the Projects shown, and ends when another list is chosen', async () => {
    const wrapper = await enter()
    await wrapper.get(`[data-testid="select-project-${first.id}"]`).trigger('click')
    await wrapper.get('[data-testid="library-search"]').setValue('fer')
    expect(wrapper.get('[data-testid="select-count"]').text()).toContain('0 selected')
    library.libraryView.value = 'shelf'
    await nextTick()
    library.libraryView.value = 'projects'
    await nextTick()
    expect(wrapper.find('[data-testid="select-bar"]').exists()).toBe(false)
  })
})

describe('Activity map (ticket 1321)', () => {
  const today = new Date()
  const key = (daysAgo: number) => {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo, 12)
    return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
  }
  const log = { [key(0)]: { [first.id]: 30, 'gone': 4 }, [key(1)]: { [second.id]: 5 } }
  // First opened 40 days ago: "Last year" is the 12 months from that month's 1st (ticket 1327).
  const since = key(40)

  it('is folded by default: the year\'s count and Show days over one row of week beads, remembered by the app', async () => {
    const wrapper = mountPage({ activity: log, activitySince: since })
    expect(wrapper.get('[data-testid="activity-heading"]').text()).toBe('39 beads changed in the last year')
    expect(wrapper.get('[data-testid="activity-toggle"]').text()).toBe('Show days')
    expect([53, 54]).toContain(wrapper.findAll('[data-testid="activity-weeks"] > span').length)
    expect(wrapper.find('[data-testid="activity-grid"]').exists()).toBe(false)
    await wrapper.get('[data-testid="activity-toggle"]').trigger('click')
    expect(library.activityOpen.value).toBe(true)
  })

  it('says so when nothing was changed yet', () => {
    expect(mountPage({ activity: {} }).get('[data-testid="activity-heading"]').text()).toBe('No beads changed yet. Each day you draw shows here.')
  })

  it('open: Hide days, year chips, a bead for every day of the year by 7 labelled weekdays, and a Tooltip text naming the Projects of a day', () => {
    const wrapper = mountPage({ activity: log, activityOpen: true, activitySince: since })
    expect(wrapper.get('[data-testid="activity-toggle"]').text()).toBe('Hide days')
    expect(wrapper.get('[data-testid="activity-years"]').text()).toContain('Last year')
    expect(wrapper.get('[data-testid="activity-years"]').text()).toContain(String(today.getFullYear()))
    expect(wrapper.findAll('.activity-map__weekday').map((each) => each.text())).toHaveLength(7)
    const label = wrapper.get(`[data-testid="activity-day-${key(0)}"]`).attributes('aria-label')!
    expect(label).toMatch(/^34 beads on .+ · Moth$/)
    expect(wrapper.get(`[data-testid="activity-day-${key(2)}"]`).attributes('aria-label')).toMatch(/^No beads on /)
    expect([365, 366]).toContain(wrapper.findAll('[data-testid^="activity-day-"]').length)
    // A day after today is an empty bead still to fill, not a button.
    const tomorrow = wrapper.get(`[data-testid="activity-day-${key(-1)}"]`)
    expect(tomorrow.element.tagName).toBe('SPAN')
    expect(tomorrow.attributes('data-level')).toBe('0')
    // Nothing before the month of the first open: 40 days back, then that day's date more, is the last day of the month before.
    const before = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 40, 12)
    expect(wrapper.find(`[data-testid="activity-day-${key(40 + before.getDate())}"]`).exists()).toBe(false)
  })

  it('a day whose Projects are all deleted since says its count and day in a sentence of its own (ticket 1333)', () => {
    const wrapper = mountPage({ activity: { [key(3)]: { gone: 4 } }, activityOpen: true, activitySince: since })
    expect(wrapper.get(`[data-testid="activity-day-${key(3)}"]`).attributes('aria-label')).toMatch(/^4 beads on [^·]+$/)
  })

  it('a pressed day shows only the Projects changed that day with their count, a chip clears it, a second press clears it too', async () => {
    const wrapper = mountPage({ activity: log, activityOpen: true, activitySince: since })
    await wrapper.get(`[data-testid="activity-day-${key(1)}"]`).trigger('click')
    expect(wrapper.findAll('[data-testid="project-item"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="project-edited"]').text()).toBe('5 beads that day')
    expect(wrapper.get(`[data-testid="activity-day-${key(1)}"]`).attributes('aria-pressed')).toBe('true')
    await wrapper.get('[data-testid="activity-day-chip"]').trigger('click')
    expect(wrapper.findAll('[data-testid="project-item"]')).toHaveLength(2)
    await wrapper.get(`[data-testid="activity-day-${key(0)}"]`).trigger('click')
    expect(wrapper.findAll('[data-testid="project-item"]')).toHaveLength(1)
    await wrapper.get(`[data-testid="activity-day-${key(0)}"]`).trigger('click')
    expect(wrapper.findAll('[data-testid="project-item"]')).toHaveLength(2)
    expect(wrapper.find('[data-testid="activity-day-chip"]').exists()).toBe(false)
  })

  it('is not there for an empty library', () => {
    expect(mountPage({ projects: [], activity: log }).find('[data-testid="activity-map"]').exists()).toBe(false)
  })
})
