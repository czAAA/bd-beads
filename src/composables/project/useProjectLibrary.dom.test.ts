import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { effectScope, type EffectScope } from 'vue'
import { BEAD_CATALOG } from '../../domain/beads'
import { createProject } from '../../domain/createProject'
import type { Project } from '../../domain/project'
import { paintAt } from '../../testUtils/layers'
import { browserLibraryStore, loadProjects } from '../../services/libraryStore'
import type { ProjectLocks } from '../../services/projectLocks'
import { sharedProjectLocks } from '../../testUtils/projectLocks'
import { projectNameOf } from '../../domain/layerRecord'
import { refuseStorageWrites, spyOnStorageWrites } from '../../testUtils/storageWrites'
import { useProjectLibrary } from './useProjectLibrary'
import { memoryLibraryStore } from '../../services/memoryLibraryStore'
import { frameGrid } from '../../testUtils/frameGrid'
import { frameOf } from '../../domain/layerRecord'
import { type LayersChange, withLayers } from '../../testUtils/layerFields'
import { storedHugeProject, storeLibrary } from '../../testUtils/hugeProject'

const STORAGE_KEY = 'openbeads:patterns'

const cubeBead = BEAD_CATALOG.find((bead) => bead.id === 'toho/cube/1.5mm')!

function makeProject(overrides: LayersChange = {}): Project {
  return withLayers(
    createProject({
      technique: 'loom',
      beadId: cubeBead.id,
      size: { width: 15, height: 15, unit: 'mm' },
    }),
    overrides,
  )
}

/** The color at a column of the Frame's first row. */
const painted = (project: Project | undefined, column = 0) => frameGrid(project!)[0]![column]!.color

/** One painted cell, the way a stroke's per-cell commit arrives at replaceProject. */
function withPaintedCell(project: Project, row: number, column: number): Project {
  return paintAt(project, [{ row, column }], '#e63746')
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useProjectLibrary', () => {
  it('removes every Project at once, opens none, and saves the empty library', () => {
    const library = useProjectLibrary()
    library.addProject(makeProject())
    library.addProject(makeProject())

    library.removeAllProjects()

    expect(library.projects.value).toEqual([])
    expect(library.activeProjectId.value).toBeUndefined()
    expect(loadProjects()).toEqual([])
  })

  it('starts from what was saved, with the most recently updated Project open', () => {
    const older = makeProject({ updatedAt: 1000 })
    const newer = makeProject({ updatedAt: 2000 })
    localStorage.setItem(STORAGE_KEY, JSON.stringify([older, newer]))

    const library = useProjectLibrary()

    expect(library.projects.value.map((project) => project.id)).toEqual([newer.id, older.id])
    expect(library.activeProjectId.value).toBe(newer.id)
    expect(library.activeProject.value?.id).toBe(newer.id)
  })

  it('opens nothing when nothing has been saved yet', () => {
    const library = useProjectLibrary()

    expect(library.projects.value).toEqual([])
    expect(library.activeProjectId.value).toBeUndefined()
    expect(library.activeProject.value).toBeUndefined()
  })

  it('adds a Project, opens it, and persists straight away', () => {
    const library = useProjectLibrary()

    library.addProject(makeProject())

    expect(library.activeProjectId.value).toBe(library.projects.value[0]!.id)
    expect(loadProjects()).toEqual(library.projects.value)
  })

  it('persists a replaced Project straight away by default', () => {
    const library = useProjectLibrary()
    const project = makeProject()
    library.addProject(project)

    library.replaceProject(withPaintedCell(project, 0, 0))

    expect(frameGrid(loadProjects()[0]!)[0]![0]!.color).toBe('#e63746')
  })

  it('holds each Project as it was handed in, not a reactive copy, since an edit replaces it whole (ticket 0616)', () => {
    const library = useProjectLibrary()
    library.addProject(makeProject())
    const changed = withPaintedCell(library.activeProject.value!, 2, 3)

    library.replaceProject(changed, { deferSave: true })

    expect(frameOf(library.activeProject.value)).toBe(frameOf(changed))
    expect(frameOf(library.projects.value[0])).toBe(frameOf(changed))
  })

  it('holds back a deferred replace until the pending save is flushed', () => {
    const library = useProjectLibrary()
    const project = makeProject()
    library.addProject(project)

    library.replaceProject(withPaintedCell(project, 0, 0), { deferSave: true })

    expect(frameGrid(library.activeProject.value!)[0]![0]!.color).toBe('#e63746')
    expect(frameGrid(loadProjects()[0]!)[0]![0]!.color).toBeNull()

    library.flushPendingSave()

    expect(frameGrid(loadProjects()[0]!)[0]![0]!.color).toBe('#e63746')
  })

  it('writes once for a whole stroke of deferred cells, not once per cell', () => {
    const library = useProjectLibrary()
    library.addProject(makeProject())

    const writes = spyOnStorageWrites()
    for (let column = 0; column < 10; column++) {
      library.replaceProject(withPaintedCell(library.activeProject.value!, 0, column), { deferSave: true })
    }
    expect(writes.count).toBe(0)

    library.flushPendingSave()

    expect(writes.count).toBe(1)
    expect(frameGrid(loadProjects()[0]!)[0]!.every((cell) => cell.color === '#e63746')).toBe(true)
  })

  it('flushing with nothing pending writes nothing', async () => {
    const library = useProjectLibrary()
    library.addProject(makeProject())
    await flushPromises()

    const writes = spyOnStorageWrites()
    library.flushPendingSave()

    expect(writes.count).toBe(0)
  })

  it('persists an immediate change together with whatever a deferred one left pending', () => {
    const library = useProjectLibrary()
    const project = makeProject()
    library.addProject(project)

    library.replaceProject(withPaintedCell(project, 0, 0), { deferSave: true })
    library.replaceProject(withPaintedCell(library.activeProject.value!, 1, 1))

    const grid = frameGrid(loadProjects()[0]!)
    expect(grid[0]![0]!.color).toBe('#e63746')
    expect(grid[1]![1]!.color).toBe('#e63746')
  })

  it('replaces a Project by an imported one of its id: at the front, saved now, still open, and Undo brings the old one back (ticket 1308)', () => {
    const library = useProjectLibrary()
    const mine = makeProject({ updatedAt: 1000 })
    const other = makeProject({ updatedAt: 500 })
    library.addProject(other)
    library.addProject(mine)
    library.openProject(mine.id)

    const undo = library.replaceImported(withPaintedCell({ ...mine, updatedAt: 2000 }, 0, 0))

    expect(library.projects.value.map((project) => project.id)).toEqual([mine.id, other.id])
    expect(painted(library.activeProject.value)).toBe('#e63746')
    expect(library.activeProjectId.value).toBe(mine.id)
    expect(painted(loadProjects().find((project) => project.id === mine.id))).toBe('#e63746')

    undo()

    expect(library.projects.value).toHaveLength(2)
    expect(painted(library.projects.value.find((project) => project.id === mine.id))).toBeNull()
    expect(painted(loadProjects().find((project) => project.id === mine.id))).toBeNull()
  })

  it('removes a Project, persists the removal, and opens another remaining one, or none once the last is gone', () => {
    const library = useProjectLibrary()
    const first = makeProject({ updatedAt: 1000 })
    const second = makeProject({ updatedAt: 2000 })
    library.addProject(first)
    library.addProject(second)

    library.removeProject(second.id)

    expect(library.projects.value.map((project) => project.id)).toEqual([first.id])
    expect(library.activeProjectId.value).toBe(first.id)
    expect(loadProjects().map((project) => project.id)).toEqual([first.id])

    library.removeProject(first.id)
    expect(library.activeProjectId.value).toBeUndefined()
    expect(loadProjects()).toEqual([])
  })

  it('leaves the open Project alone when a different one is removed', () => {
    const library = useProjectLibrary()
    const first = makeProject({ updatedAt: 1000 })
    const second = makeProject({ updatedAt: 2000 })
    library.addProject(first)
    library.addProject(second)

    library.removeProject(first.id)

    expect(library.activeProjectId.value).toBe(second.id)
  })

  it('holds a removed Project in memory, and Undo puts it back as it was and opens it again (ticket 0983)', () => {
    const library = useProjectLibrary()
    const first = makeProject({ updatedAt: 1000 })
    const second = makeProject({ updatedAt: 2000 })
    library.addProject(first)
    library.addProject(second)
    const removed = library.activeProject.value!

    library.removeProject(second.id)
    expect(library.removed.value).toEqual([{ project: removed, wasOpen: true }])
    expect(loadProjects().map((project) => project.id)).toEqual([first.id])

    library.restoreRemoved()
    expect(library.removed.value).toEqual([])
    expect(library.projects.value.map((project) => project.id)).toEqual([second.id, first.id])
    expect(library.activeProject.value).toBe(removed)
    expect(loadProjects().map((project) => project.id)).toEqual([second.id, first.id])
  })

  it('restores a removed Project that was not open without opening it', () => {
    const library = useProjectLibrary()
    const first = makeProject({ updatedAt: 1000 })
    const second = makeProject({ updatedAt: 2000 })
    library.addProject(first)
    library.addProject(second)

    library.removeProject(first.id)
    library.restoreRemoved()

    expect(library.activeProjectId.value).toBe(second.id)
    expect(library.projects.value).toHaveLength(2)
  })

  it('removes several Projects at once and one Undo brings them all back, the open one open again (ticket 1320)', () => {
    const library = useProjectLibrary()
    const [first, second, third] = [makeProject({ updatedAt: 1000 }), makeProject({ updatedAt: 2000 }), makeProject({ updatedAt: 3000 })]
    for (const project of [first, second, third]) library.addProject(project)
    expect(library.activeProjectId.value).toBe(third.id)

    library.removeProjects([third.id, first.id])
    expect(library.projects.value.map((project) => project.id)).toEqual([second.id])
    expect(library.activeProjectId.value).toBe(second.id)
    expect(library.removed.value.map((each) => each.project.id).sort()).toEqual([first.id, third.id].sort())

    library.restoreRemoved()
    expect(library.projects.value).toHaveLength(3)
    expect(library.activeProjectId.value).toBe(third.id)
    expect(library.removed.value).toEqual([])
  })

  it('restores nothing once the hold is let go, or once every Project is removed', () => {
    const library = useProjectLibrary()
    const first = makeProject({ updatedAt: 1000 })
    const second = makeProject({ updatedAt: 2000 })
    library.addProject(first)
    library.addProject(second)

    library.removeProject(first.id)
    library.forgetRemoved()
    library.restoreRemoved()
    expect(loadProjects().map((project) => project.id)).toEqual([second.id])

    library.removeProject(second.id)
    library.removeAllProjects()
    library.restoreRemoved()
    expect(loadProjects()).toEqual([])
  })

  it('adds imported Projects and persists them', () => {
    const library = useProjectLibrary()
    const imported = [makeProject({ updatedAt: 1000 }), makeProject({ updatedAt: 2000 })]

    library.addProjects(imported)

    expect(loadProjects().map((project) => project.id)).toEqual([imported[1]!.id, imported[0]!.id])
    expect(library.activeProjectId.value).toBe(imported[1]!.id)
  })

  it('never interrupts an open Project when importing', () => {
    const library = useProjectLibrary()
    const open = makeProject({ updatedAt: 1000 })
    library.addProject(open)

    library.addProjects([makeProject({ updatedAt: 5000 })])

    expect(library.activeProjectId.value).toBe(open.id)
  })

  it('brings an import whose name is taken in under the next free number, sealed Projects counted, and hands back what joined (ticket 0860)', () => {
    storeLibrary([makeProject({ name: 'Summer bracelet' })], [storedHugeProject({ name: 'Huge' })])
    const library = useProjectLibrary()

    const joined = library.addProjects([makeProject({ name: 'Summer bracelet' }), makeProject({ name: 'Huge' }), makeProject({ name: 'Owl' })])

    expect(joined.map(projectNameOf).sort()).toEqual(['Huge 2', 'Owl', 'Summer bracelet 2'])
    expect(loadProjects().map(projectNameOf).sort()).toEqual(['Huge', 'Huge 2', 'Owl', 'Summer bracelet', 'Summer bracelet 2'])
  })

  it('reports a failed save instead of throwing, and clears the report once a save gets through', async () => {
    const library = useProjectLibrary()
    const project = makeProject()
    library.addProject(project)
    await flushPromises()
    expect(library.saveFailed.value).toBe(false)

    const failing = refuseStorageWrites()
    expect(() => library.replaceProject(withPaintedCell(project, 0, 0))).not.toThrow()
    await flushPromises()
    expect(library.saveFailed.value).toBe(true)

    failing.mockRestore()
    library.replaceProject(withPaintedCell(library.activeProject.value!, 1, 1))
    await flushPromises()

    expect(library.saveFailed.value).toBe(false)
  })

  it('reports a failed save on a deferred stroke only once it is flushed', async () => {
    const library = useProjectLibrary()
    const project = makeProject()
    library.addProject(project)

    await flushPromises()
    refuseStorageWrites()
    library.replaceProject(withPaintedCell(project, 0, 0), { deferSave: true })
    await flushPromises()
    expect(library.saveFailed.value).toBe(false)

    library.flushPendingSave()
    await flushPromises()

    expect(library.saveFailed.value).toBe(true)
  })

  it('keeps a failed change pending so the next save retries it', async () => {
    const library = useProjectLibrary()
    const project = makeProject()
    library.addProject(project)

    await flushPromises()
    const failing = refuseStorageWrites()
    library.replaceProject(withPaintedCell(project, 0, 0))
    await flushPromises()
    failing.mockRestore()

    library.flushPendingSave()
    await flushPromises()

    expect(frameGrid(loadProjects()[0]!)[0]![0]!.color).toBe('#e63746')
    expect(library.saveFailed.value).toBe(false)
  })

  describe('saveNow (ticket 115)', () => {
    it('writes a deferred change straight away and reports that it landed', async () => {
      const library = useProjectLibrary()
      const project = makeProject()
      library.addProject(project)
      library.replaceProject(withPaintedCell(project, 0, 0), { deferSave: true })

      const saved = library.saveNow()

      // Written inside the call; the answer comes after.
      expect(frameGrid(loadProjects()[0]!)[0]![0]!.color).toBe('#e63746')
      expect(await saved).toBe(true)
      expect(frameGrid(loadProjects()[0]!)[0]![0]!.color).toBe('#e63746')
    })

    it('writes even with nothing pending, so a "saved" answer never rests on an assumption', async () => {
      const library = useProjectLibrary()
      library.addProject(makeProject())
      await flushPromises()

      const writes = spyOnStorageWrites()

      expect(await library.saveNow()).toBe(true)
      expect(writes.count).toBe(1)
    })

    it('reports a refused write and raises saveFailed', async () => {
      const library = useProjectLibrary()
      library.addProject(makeProject())

      refuseStorageWrites()

      expect(await library.saveNow()).toBe(false)
      expect(library.saveFailed.value).toBe(true)
    })

    it('clears an earlier saveFailed once the write gets through', async () => {
      const library = useProjectLibrary()
      const project = makeProject()
      library.addProject(project)
      const failing = refuseStorageWrites()
      library.replaceProject(withPaintedCell(project, 0, 0))
      await flushPromises()
      failing.mockRestore()

      expect(await library.saveNow()).toBe(true)
      expect(library.saveFailed.value).toBe(false)
    })
  })

  describe('last-saved order (ticket 145)', () => {
    const ids = (library: ReturnType<typeof useProjectLibrary>) => library.projects.value.map((project) => project.id)

    /** Each Project stored bare, its Frame's centre as a file keeps it: in mm, as `centreMm` (ticket 1237). */
    function storedLibrary(...projects: Project[]) {
      const stored = projects.map((project) => ({ ...project, layers: project.layers.map(({ centre, ...layer }: Project['layers'][number] & { centre?: unknown }) => (centre ? { ...layer, centreMm: centre } : layer)) }))
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
    }

    it('gives a library saved before the order existed a stable order, newest edit first, loading every Project unchanged', () => {
      const a = makeProject({ updatedAt: 1000 })
      const b = makeProject({ updatedAt: 3000 })
      const c = makeProject({ updatedAt: 2000 })
      const d = makeProject({ updatedAt: 2000 })
      storedLibrary(a, b, c, d)

      const library = useProjectLibrary()

      expect(ids(library)).toEqual([b.id, c.id, d.id, a.id])
      expect(library.projects.value.find((project) => project.id === a.id)).toEqual(a)
      expect(ids(useProjectLibrary())).toEqual([b.id, c.id, d.id, a.id])
    })

    it('puts a new Project first, and keeps that order across a reload', () => {
      const older = makeProject({ updatedAt: 5000, savedAt: 5000 })
      storedLibrary(older)
      const library = useProjectLibrary()

      const created = makeProject({ updatedAt: 1 })
      library.addProject(created)

      expect(ids(library)).toEqual([created.id, older.id])
      expect(ids(useProjectLibrary())).toEqual([created.id, older.id])
    })

    it('moves a Project to the front when a change to it is saved, even one saved before', () => {
      const first = makeProject({ savedAt: 3000 })
      const second = makeProject({ savedAt: 2000 })
      const third = makeProject({ savedAt: 1000 })
      storedLibrary(first, second, third)
      const library = useProjectLibrary()

      library.replaceProject(withPaintedCell(third, 0, 0))

      expect(ids(library)).toEqual([third.id, first.id, second.id])
      expect(ids(useProjectLibrary())).toEqual([third.id, first.id, second.id])
    })

    it('moves the open Project to the front on Save, even with nothing changed', () => {
      const first = makeProject({ savedAt: 3000, updatedAt: 3000 })
      const opened = makeProject({ savedAt: 1000, updatedAt: 1000 })
      storedLibrary(first, opened)
      const library = useProjectLibrary()
      library.activeProjectId.value = opened.id

      library.saveNow()

      expect(ids(library)).toEqual([opened.id, first.id])
      expect(ids(useProjectLibrary())).toEqual([opened.id, first.id])
    })

    it('puts imported Projects first, the most recently edited of them leading', () => {
      const existing = makeProject({ savedAt: 5000, updatedAt: 9000 })
      storedLibrary(existing)
      const library = useProjectLibrary()

      const older = makeProject({ updatedAt: 1000 })
      const newer = makeProject({ updatedAt: 2000 })
      library.addProjects([older, newer])

      expect(ids(library)).toEqual([newer.id, older.id, existing.id])
      expect(ids(useProjectLibrary())).toEqual([newer.id, older.id, existing.id])
    })

    it('keeps the order of the rest when one is removed', () => {
      const first = makeProject({ savedAt: 3000 })
      const second = makeProject({ savedAt: 2000 })
      const third = makeProject({ savedAt: 1000 })
      storedLibrary(first, second, third)
      const library = useProjectLibrary()

      library.removeProject(second.id)

      expect(ids(library)).toEqual([first.id, third.id])
      expect(ids(useProjectLibrary())).toEqual([first.id, third.id])
    })
  })
})

describe('Projects kept sealed when the library opens (ticket 0716)', () => {
  it('never opens a Project over the size gate at load: the next most recent one opens, and the gated one stays stored', () => {
    const small = makeProject({ updatedAt: 500, savedAt: 500 })
    storeLibrary([small], [storedHugeProject({ id: 'huge', savedAt: 2000 })])

    const library = useProjectLibrary()

    expect(library.activeProjectId.value).toBe(small.id)
    expect(library.projects.value.map((project) => project.id)).toEqual([small.id])
    expect(library.sealed.value.map((project) => project.id)).toEqual(['huge'])
  })

  it('opens none when every Project is over the gate', () => {
    storeLibrary([], [storedHugeProject()])

    expect(useProjectLibrary().activeProjectId.value).toBeUndefined()
  })

  it('keeps the Project that did not open last time sealed and opens none, however small it is', () => {
    const small = makeProject({ updatedAt: 500 })
    const other = makeProject({ updatedAt: 400 })
    storeLibrary([small, other])

    const library = useProjectLibrary(undefined, { held: small.id })

    expect(library.activeProjectId.value).toBeUndefined()
    expect(library.sealed.value.map((project) => project.id)).toEqual([small.id])
    expect(library.projects.value.map((project) => project.id)).toEqual([other.id])
  })

  it('opens a sealed Project when it is picked, decoded only then', () => {
    const small = makeProject({ name: 'Held' })
    storeLibrary([small])
    const library = useProjectLibrary(undefined, { held: small.id })

    library.openSealed(small.id)

    expect(library.activeProject.value).toEqual(loadProjects()[0])
    expect(library.sealed.value).toEqual([])
  })

  it('removes a sealed Project from the library and from storage, the rest saved as they were', () => {
    const small = makeProject()
    storeLibrary([small], [storedHugeProject()])
    const library = useProjectLibrary()

    library.removeProject('huge')

    expect(library.sealed.value).toEqual([])
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as { patterns: { id: string }[] }
    expect(stored.patterns.map((project) => project.id)).toEqual([small.id])
  })

  it('restores a removed sealed Project still sealed (ticket 0983)', () => {
    const small = makeProject()
    storeLibrary([small], [storedHugeProject()])
    const library = useProjectLibrary()

    library.removeProject('huge')
    library.restoreRemoved()

    expect(library.sealed.value.map((project) => project.id)).toEqual(['huge'])
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as { patterns: { id: string }[] }
    expect(stored.patterns.map((project) => project.id).sort()).toEqual(['huge', small.id].sort())
  })

  it('writes a sealed Project back with every save of the others', () => {
    const small = makeProject()
    const huge = storedHugeProject()
    storeLibrary([small], [huge])
    const library = useProjectLibrary()

    library.replaceProject(withPaintedCell(small, 0, 0))

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as { patterns: unknown[] }
    expect(stored.patterns).toContainEqual(huge)
  })
})

describe('two tabs over one library (ticket 0834)', () => {
  const scopes: EffectScope[] = []
  /** A tab of the editor: a library over the one device storage, ended when the test is. */
  function openTab(locks?: ProjectLocks) {
    const scope = effectScope()
    scopes.push(scope)
    return scope.run(() => useProjectLibrary(browserLibraryStore, { locks }))!
  }
  type Tab = ReturnType<typeof openTab>
  afterEach(() => scopes.splice(0).forEach((scope) => scope.stop()))

  /** What the browser does when another tab stored: tells this one, which then rereads. */
  const hearOthers = async () => {
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }))
    await flushPromises()
  }

  const storedIds = () => loadProjects().map((project) => project.id).sort()
  
  /** Every order the two tabs' steps can come in, each tab's own steps in their order. */
  function interleavings<T>(a: T[], b: T[]): T[][] {
    if (a.length === 0) return [b]
    if (b.length === 0) return [a]
    return [...interleavings(a.slice(1), b).map((rest) => [a[0]!, ...rest]), ...interleavings(a, b.slice(1)).map((rest) => [b[0]!, ...rest])]
  }

  it('loses no Project and no drawing in any order of the two tabs\' saves (F-05-01)', async () => {
    const steps = (made: Project, column: number) => [
      (tab: Tab) => tab.addProject(made),
      (tab: Tab) => tab.replaceProject(withPaintedCell(tab.projects.value.find((project) => project.id === made.id)!, 0, column)),
      (tab: Tab) => void tab.saveNow(),
    ]
    const alpha = makeProject()
    const beta = makeProject()
    const gamma = makeProject()
    const orders = interleavings(
      steps(beta, 1).map((step) => ({ tab: 'a' as 'a' | 'b', step })),
      steps(gamma, 2).map((step) => ({ tab: 'b' as 'a' | 'b', step })),
    )
    for (const order of orders) {
      localStorage.clear()
      useProjectLibrary().addProject(alpha)
      const tabs = { a: openTab(), b: openTab() }
      for (const { tab, step } of order) step(tabs[tab])
      await flushPromises()

      expect(storedIds()).toEqual([alpha.id, beta.id, gamma.id].sort())
      const reloaded = openTab().projects.value
      expect(painted(reloaded.find((project) => project.id === beta.id), 1)).toBe('#e63746')
      expect(painted(reloaded.find((project) => project.id === gamma.id), 2)).toBe('#e63746')
    }
  })

  it('keeps the Projects another tab saved when a save of its own comes, without having heard of them', () => {
    const a = openTab()
    const b = openTab()
    const beta = makeProject()
    b.addProject(beta)

    const alpha = makeProject()
    a.addProject(alpha)

    expect(storedIds()).toEqual([alpha.id, beta.id].sort())
  })

  it("follows another tab's write as it lands, before saving anything", async () => {
    const a = openTab()
    const b = openTab()
    const beta = makeProject()
    b.addProject(beta)

    await hearOthers()

    expect(a.projects.value.map((project) => project.id)).toEqual([beta.id])
  })

  it('keeps a rename made in one tab after the other tab saves', async () => {
    const alpha = makeProject({ name: 'Alpha' })
    const beta = makeProject()
    useProjectLibrary().addProjects([alpha, beta])
    const a = openTab()
    const b = openTab()

    a.replaceProject(withLayers(a.projects.value.find((project) => project.id === alpha.id)!, { name: 'Sunrise' }))
    await hearOthers()
    b.replaceProject(withPaintedCell(b.projects.value.find((project) => project.id === beta.id)!, 0, 0))

    await flushPromises()
    expect(projectNameOf(loadProjects().find((project) => project.id === alpha.id)!)).toBe('Sunrise')
    expect(projectNameOf(b.projects.value.find((project) => project.id === alpha.id)!)).toBe('Sunrise')
  })

  it('keeps a Project removed in one tab removed after the other tab saves, or draws on it', async () => {
    const alpha = makeProject()
    const beta = makeProject()
    useProjectLibrary().addProjects([alpha, beta])
    const a = openTab()
    const b = openTab()

    a.removeProject(alpha.id)
    b.replaceProject(withPaintedCell(b.projects.value.find((project) => project.id === alpha.id)!, 0, 0))
    await flushPromises()

    expect(storedIds()).toEqual([beta.id])
    expect(b.projects.value.map((project) => project.id)).toEqual([beta.id])
  })

  it('refuses a save over a stored library it cannot read, rather than writing one without its Projects', async () => {
    const a = openTab()
    a.addProject(makeProject())
    localStorage.setItem(STORAGE_KEY, '{"version":999,"patterns":[]}')

    a.replaceProject(withPaintedCell(a.activeProject.value!, 0, 0))
    await flushPromises()

    expect(a.saveFailed.value).toBe(true)
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"version":999,"patterns":[]}')
  })

  describe('the same Project open in both tabs', () => {
    it('tells the second tab it is open in another tab, and keeps the first tab\'s beads whatever the second draws', async () => {
      const alpha = makeProject()
      useProjectLibrary().addProject(alpha)
      const locks = sharedProjectLocks()
      const first = openTab(locks)
      const second = openTab(locks)

      first.replaceProject(withPaintedCell(first.activeProject.value!, 0, 0))
      second.replaceProject(withPaintedCell(second.activeProject.value!, 0, 1))
      await flushPromises()

      expect(first.openElsewhere.value).toBe(false)
      expect(second.openElsewhere.value).toBe(true)
      expect(painted(loadProjects()[0], 0)).toBe('#e63746')
      expect(painted(loadProjects()[0], 1)).toBeNull()
      expect(painted(second.activeProject.value, 0)).toBe('#e63746')
      expect(painted(second.activeProject.value, 1)).toBeNull()
    })

    it('lets the second tab draw once the first opens another Project, from what the first one drew', async () => {
      const alpha = makeProject()
      const beta = makeProject()
      useProjectLibrary().addProjects([alpha, beta])
      const locks = sharedProjectLocks()
      const first = openTab(locks)
      const second = openTab(locks)
      const open = first.activeProjectId.value!
      second.replaceProject(withPaintedCell(second.activeProject.value!, 0, 1), { deferSave: true })
      first.replaceProject(withPaintedCell(first.activeProject.value!, 0, 0))

      first.openProject(open === alpha.id ? beta.id : alpha.id)
      await flushPromises()

      expect(second.openElsewhere.value).toBe(false)
      expect(painted(second.activeProject.value, 0)).toBe('#e63746')
      expect(painted(second.activeProject.value, 1)).toBeNull()
      second.replaceProject(withPaintedCell(second.activeProject.value!, 0, 2))
      const stored = loadProjects().find((project) => project.id === open)
      expect([painted(stored, 0), painted(stored, 2)]).toEqual(['#e63746', '#e63746'])
    })

    it('writes a stroke still waiting to be saved before the next tab may take the Project', () => {
      const alpha = makeProject()
      const beta = makeProject()
      useProjectLibrary().addProjects([alpha, beta])
      const first = openTab(sharedProjectLocks())
      const open = first.activeProjectId.value!
      first.replaceProject(withPaintedCell(first.activeProject.value!, 0, 0), { deferSave: true })

      first.openProject(open === alpha.id ? beta.id : alpha.id)

      expect(painted(loadProjects().find((project) => project.id === open), 0)).toBe('#e63746')
    })

    it('writes a Project made here at once, though the locks have not answered yet', () => {
      const unanswered = openTab({ claim: () => ({ letGo: () => undefined, takeOver: () => undefined }) })

      unanswered.addProject(makeProject())

      expect(loadProjects()).toHaveLength(1)
    })

    it('keeps to the stored copy of the open Project until the locks answer', () => {
      useProjectLibrary().addProject(makeProject())
      const unanswered = openTab({ claim: () => ({ letGo: () => undefined, takeOver: () => undefined }) })

      unanswered.replaceProject(withPaintedCell(unanswered.activeProject.value!, 0, 0))

      expect(painted(loadProjects()[0], 0)).toBeNull()
    })

    it('lets the second tab work here instead: it draws and saves from what the first stored, and the first is told (ticket 0937)', async () => {
      useProjectLibrary().addProject(makeProject())
      const locks = sharedProjectLocks()
      const first = openTab(locks)
      const second = openTab(locks)
      first.replaceProject(withPaintedCell(first.activeProject.value!, 0, 0))

      second.workHere()
      await flushPromises()

      expect([first.openElsewhere.value, second.openElsewhere.value]).toEqual([true, false])
      expect(painted(second.activeProject.value, 0)).toBe('#e63746')
      second.replaceProject(withPaintedCell(second.activeProject.value!, 0, 1))
      first.replaceProject(withPaintedCell(first.activeProject.value!, 0, 2))
      await flushPromises()
      const stored = loadProjects()[0]
      expect([painted(stored, 0), painted(stored, 1), painted(stored, 2)]).toEqual(['#e63746', '#e63746', null])
    })

    it('puts a stroke the first tab had not written yet back to the stored copy once the second takes over', () => {
      useProjectLibrary().addProject(makeProject())
      const locks = sharedProjectLocks()
      const first = openTab(locks)
      const second = openTab(locks)
      first.replaceProject(withPaintedCell(first.activeProject.value!, 0, 0), { deferSave: true })

      second.workHere()

      expect(painted(first.activeProject.value, 0)).toBeNull()
    })

    it('says nothing while the two tabs have different Projects open', () => {
      const alpha = makeProject()
      const beta = makeProject()
      useProjectLibrary().addProjects([alpha, beta])
      const locks = sharedProjectLocks()
      const first = openTab(locks)
      const second = openTab(locks)

      second.openProject(first.activeProjectId.value === alpha.id ? beta.id : alpha.id)

      expect([first.openElsewhere.value, second.openElsewhere.value]).toEqual([false, false])
    })
  })
})

describe('a library over a store that answers a save later (spec 1018)', () => {
  const ids = (library: { projects: { value: Project[] } }) => library.projects.value.map((project) => project.id).sort()

  it('is unsaved from the edit until the store has answered, then saved', async () => {
    const store = memoryLibraryStore([makeProject()])
    const library = useProjectLibrary(store)
    const release = store.holdWrites()

    library.replaceProject(withPaintedCell(library.activeProject.value!, 0, 0))

    await flushPromises()
    expect(library.unsaved.value).toBe(true)
    release()
    await flushPromises()
    expect(library.unsaved.value).toBe(false)
    expect(painted(store.stored()[0])).toBe('#e63746')
  })

  it('stays unsaved while a later edit waits for the answer to an earlier save', async () => {
    const store = memoryLibraryStore([makeProject()])
    const library = useProjectLibrary(store)
    const release = store.holdWrites()
    library.replaceProject(withPaintedCell(library.activeProject.value!, 0, 0))
    library.replaceProject(withPaintedCell(library.activeProject.value!, 0, 1), { deferSave: true })

    release()
    await flushPromises()

    expect(library.unsaved.value).toBe(true)
    library.flushPendingSave()
    await flushPromises()
    expect(library.unsaved.value).toBe(false)
    expect([painted(store.stored()[0]), painted(store.stored()[0], 1)]).toEqual(['#e63746', '#e63746'])
  })

  it('raises saveFailed when the store refuses, keeps the change pending, and retries it with the next save', async () => {
    const store = memoryLibraryStore([makeProject()])
    const library = useProjectLibrary(store)
    const stop = store.refuseWrites()

    library.replaceProject(withPaintedCell(library.activeProject.value!, 0, 0))
    await flushPromises()

    expect([library.saveFailed.value, library.unsaved.value]).toEqual([true, true])
    expect(painted(store.stored()[0])).toBeNull()
    stop()
    expect(await library.saveNow()).toBe(true)
    expect([library.saveFailed.value, library.unsaved.value]).toEqual([false, false])
    expect(painted(store.stored()[0])).toBe('#e63746')
  })

  it('answers Save once the write has landed, not before', async () => {
    const store = memoryLibraryStore([makeProject()])
    const library = useProjectLibrary(store)
    const release = store.holdWrites()
    let answered: boolean | undefined
    void library.saveNow().then((landed) => (answered = landed))

    await flushPromises()
    expect(answered).toBeUndefined()
    release()
    await flushPromises()

    expect(answered).toBe(true)
  })

  it('writes only the Project changed, and the id removed', async () => {
    const [kept, edited, removed] = [makeProject(), makeProject(), makeProject()]
    const store = memoryLibraryStore([kept, edited, removed])
    const save = vi.spyOn(store, 'save')
    const library = useProjectLibrary(store)

    library.replaceProject(withPaintedCell(library.projects.value.find((project) => project.id === edited.id)!, 0, 0))
    library.removeProject(removed.id)
    await flushPromises()

    expect(save.mock.calls[0]![0].map((change) => change.project.id)).toEqual([edited.id])
    expect(save.mock.calls[1]![1]).toEqual([removed.id])
    expect(store.stored().map((project) => project.id).sort()).toEqual([kept.id, edited.id].sort())
  })

  it("takes in the Projects an outside change names, and a Project it removed, while this tab's own change stays", async () => {
    const [mine, theirs, removed] = [makeProject(), makeProject(), makeProject()]
    const store = memoryLibraryStore([mine, removed])
    const library = useProjectLibrary(store)
    const other = useProjectLibrary(store)
    other.addProject(theirs)
    other.removeProject(removed.id)
    library.replaceProject(withPaintedCell(library.projects.value.find((project) => project.id === mine.id)!, 0, 0), { deferSave: true })

    await flushPromises()

    expect(ids(library)).toEqual([mine.id, theirs.id].sort())
    expect(painted(library.projects.value.find((project) => project.id === mine.id))).toBe('#e63746')
  })

  it('does not write back a Project another tab removed after this tab changed it, and drops it', async () => {
    const [alpha, beta] = [makeProject(), makeProject()]
    const store = memoryLibraryStore([alpha, beta])
    const library = useProjectLibrary(store)
    const release = store.holdWrites()
    library.replaceProject(withPaintedCell(library.projects.value.find((project) => project.id === alpha.id)!, 0, 0))
    // The other tab's removal lands first.
    store.save([], [alpha.id])
    release()
    await flushPromises()

    expect(store.stored().map((project) => project.id)).toEqual([beta.id])
    expect(ids(library)).toEqual([beta.id])
  })

  it('gives up the open Project when another tab removed it, and opens the next', async () => {
    const [alpha, beta] = [makeProject({ updatedAt: 2000 }), makeProject({ updatedAt: 1000 })]
    const store = memoryLibraryStore([alpha, beta])
    const library = useProjectLibrary(store)
    expect(library.activeProjectId.value).toBe(alpha.id)

    await store.save([], [alpha.id])
    await flushPromises()

    expect(library.activeProjectId.value).toBe(beta.id)
  })
})

describe("this device's maker's name written into the library (ticket 1383)", () => {
  it('names the Projects without one, sealed ones too, keeping their order and dates, and stores it', async () => {
    const plain = makeProject({ updatedAt: 500, savedAt: 500 })
    const named = { ...makeProject({ updatedAt: 400, savedAt: 400 }), makerName: 'Bo' }
    storeLibrary([plain, named], [storedHugeProject({ id: 'huge', savedAt: 100 })])
    const library = useProjectLibrary()

    expect(library.fillMakerName('Ada')).toBe(2)
    await flushPromises()

    expect(library.projects.value.map((project) => [project.id, project.makerName, project.savedAt])).toEqual([
      [plain.id, 'Ada', 500],
      [named.id, 'Bo', 400],
    ])
    expect(library.sealed.value[0]!.makerName).toBe('Ada')
    const reopened = useProjectLibrary()
    expect(reopened.sealed.value[0]!.makerName).toBe('Ada')
    expect(reopened.projects.value[0]!.makerName).toBe('Ada')
  })

  it('writes nothing to a Project another tab has open', async () => {
    storeLibrary([makeProject()])
    const locks = sharedProjectLocks()
    const scopes = [effectScope(), effectScope()]
    const [, second] = scopes.map((scope) => scope.run(() => useProjectLibrary(browserLibraryStore, { locks }))!)
    await flushPromises()

    expect(second!.fillMakerName('Ada')).toBe(0)
    expect(loadProjects()[0]!.makerName).toBeUndefined()
    scopes.forEach((scope) => scope.stop())
  })

  it('leaves the library alone when every Project has a name', () => {
    const library = useProjectLibrary()
    library.addProject({ ...makeProject(), makerName: 'Bo' })
    const before = library.projects.value

    expect(library.fillMakerName('Ada')).toBe(0)
    expect(library.projects.value).toBe(before)
  })
})
