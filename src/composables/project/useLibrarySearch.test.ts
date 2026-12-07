import { describe, expect, it } from 'vitest'
import { effectScope } from 'vue'
import { createProject } from '../../domain/createProject'
import type { SealedProject } from '../../domain/sealedProject'
import type { Motif } from '../../domain/shelf'
import { useLibrarySearch } from './useLibrarySearch'

const moth = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Moth', size: { width: 4, height: 4, unit: 'beads' } })
const sealed = { id: 's', name: 'Big', stored: '', savedAt: 0, updatedAt: 0 } as unknown as SealedProject
const rose: Motif = { id: 'm1', name: 'Rose', technique: 'loom', gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [], codes: {}, addedAt: 1 }
const moss: Motif = { ...rose, id: 'm2', name: 'Moss' }

function setup(activeProjectId?: string) {
  return effectScope().run(() =>
    useLibrarySearch({ projects: () => [moth], sealed: () => [sealed], shelf: () => [rose, moss], activeProjectId: () => activeProjectId }),
  )!
}

describe('useLibrarySearch (ticket 1333)', () => {
  it('lists the Projects with each sealed one among them, and no search finds every Motif', () => {
    const search = setup()
    expect(search.rows.value.map((row) => row.id)).toEqual([moth.id, 's'])
    expect(search.searching.value).toBe(false)
    expect(search.foundMotifs.value).toBeUndefined()
  })

  it('finds a name by its letters in any case, a query of spaces searching nothing', () => {
    const search = setup()
    search.query.value = '   '
    expect(search.searching.value).toBe(false)
    search.query.value = ' mO '
    expect(search.searching.value).toBe(true)
    expect(search.named('Moth')).toBe(true)
    expect(search.named('Big')).toBe(false)
    expect(search.foundMotifs.value?.map((motif) => motif.name)).toEqual(['Moss'])
  })

  it("gives the open Project's open layer's Weave, none with no Project open", () => {
    expect(setup(moth.id).openWeave.value?.technique).toBe('loom')
    expect(setup().openWeave.value).toBeUndefined()
    expect(setup('elsewhere').openWeave.value).toBeUndefined()
  })
})
