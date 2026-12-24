import { describe, expect, it } from 'vitest'
import { createProject } from './createProject'
import { joinedImport } from './joinedImport'
import type { Project } from './project'
import type { Motif } from './shelf'

const project = (id: string, updatedAt = 1): Project => ({ ...createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: id }), id, updatedAt })
const motif = (id: string, column: number): Motif => ({ id, name: id, technique: 'loom', gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [{ row: 0, column, color: '#3a7bd5' }], codes: {}, addedAt: 1 })
const file = (projects: Project[], extra: Partial<Parameters<typeof joinedImport>[0][number]> = {}) => ({ projects, pictures: new Map<string, Blob>(), shelf: [], activity: {}, motifFile: false, ...extra })

describe('joinedImport (ticket 1474)', () => {
  it('takes a Project unchanged between two files once', () => {
    expect(joinedImport([file([project('fox'), project('owl')]), file([project('fox')])]).projects.map((each) => each.id)).toEqual(['fox', 'owl'])
  })

  it('keeps the id for the newest version, whatever the order, and each version its own picture', () => {
    const older = new Blob(['older'])
    const newer = new Blob(['newer'])
    const joined = joinedImport([file([project('fox', 1)], { pictures: new Map([['fox', older]]) }), file([project('fox', 2)], { pictures: new Map([['fox', newer]]) })], () => 'fresh')
    expect(joined.projects.map(({ id, updatedAt }) => [id, updatedAt])).toEqual([['fresh', 1], ['fox', 2]])
    expect(joined.pictures.get('fresh')).toBe(older)
    expect(joined.pictures.get('fox')).toBe(newer)
  })

  it('takes a Motif once, and leaves Motif files apart when no library file brings a Shelf', () => {
    const joined = joinedImport([file([], { shelf: [motif('a', 1)], motifFile: true }), file([], { shelf: [motif('b', 1), motif('c', 2)], motifFile: true }), file([project('fox')])])
    expect(joined.motifs.map((each) => each.id)).toEqual(['a', 'c'])
    expect(joined.shelf).toEqual([])
  })

  it("puts Motif files in with the libraries' Shelves, for one question", () => {
    const joined = joinedImport([file([], { shelf: [motif('a', 1)], motifFile: true }), file([], { shelf: [motif('b', 2)] }), file([], { shelf: [motif('c', 3)] })])
    expect(joined.shelf.map((each) => each.id)).toEqual(['b', 'c', 'a'])
    expect(joined.motifs).toEqual([])
  })

  it('joins the Activity logs by the larger count', () => {
    const joined = joinedImport([file([], { activity: { '2026-12-01': { fox: 3 } } }), file([], { activity: { '2026-12-01': { fox: 2, owl: 1 } } })])
    expect(joined.activity).toEqual({ '2026-12-01': { fox: 3, owl: 1 } })
  })
})
