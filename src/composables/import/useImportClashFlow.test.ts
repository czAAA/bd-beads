import { describe, expect, it, vi } from 'vitest'
import { createProject } from '../../domain/createProject'
import { projectNameOf } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { withProjectName } from '../../domain/projectName'
import { en } from '../../i18n/en'
import { useImportClashFlow } from './useImportClashFlow'
import { useDialogs } from '../shell/useDialogs'

const make = (name: string, updatedAt = 1000): Project => ({
  ...createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name, size: { width: 3, height: 3, unit: 'beads' } }),
  updatedAt,
})

function setup(held: Project[]) {
  const undo = vi.fn()
  const deps = {
    held: () => held,
    replaceImported: vi.fn(() => undo),
    openProject: vi.fn(),
    commit: vi.fn(),
    showToast: vi.fn(),
    messages: () => en,
    dialogs: useDialogs(),
    newId: () => 'copy-id',
  }
  return { deps, undo, ...useImportClashFlow(deps) }
}

describe('useImportClashFlow (ticket 1308, ADR 0105)', () => {
  it('adds what does not clash at once and asks nothing', () => {
    const { deps, pending, onImport } = setup([make('Owl')])
    const fox = make('Fox')
    onImport([fox])
    expect(pending.value).toBeUndefined()
    expect(deps.commit).toHaveBeenCalledWith({ added: [fox], replaced: [], pictures: new Map() })
  })

  it('gives a second Project of one id in the same file a fresh id instead of a clash', () => {
    const { deps, pending, onImport } = setup([])
    const fox = make('Fox')
    onImport([fox, fox])
    expect(pending.value).toBeUndefined()
    expect(deps.commit.mock.calls[0]![0].added.map((project: Project) => project.id)).toEqual([fox.id, 'copy-id'])
  })

  it('imports nothing of an identical Project and says it is already there', () => {
    const mine = make('Fox')
    const { deps, pending, onImport } = setup([mine])
    onImport([withProjectName(mine, 'Renamed')])
    expect(pending.value).toBeUndefined()
    expect(deps.commit).not.toHaveBeenCalled()
    expect(deps.showToast.mock.calls[0]![1]).toBe('Already in your library: Renamed')
  })

  it('asks about a clash, with the fresh ones of the same file waiting for the answer', () => {
    const mine = make('Fox', 1000)
    const { deps, pending, onImport } = setup([mine])
    const fresh = make('Owl')
    onImport([{ ...mine, updatedAt: 2000 }, fresh])
    expect(pending.value!.clashes).toHaveLength(1)
    expect(deps.commit).not.toHaveBeenCalled()
  })

  it('Replace puts the incoming Project in the held one\'s place and a toast offers Undo', () => {
    const mine = make('Fox', 1000)
    const { deps, undo, onImport, onAnswer, pending } = setup([mine])
    onImport([{ ...mine, updatedAt: 2000 }])
    onAnswer(['replace'])
    expect(pending.value).toBeUndefined()
    expect(deps.replaceImported).toHaveBeenCalledTimes(1)
    expect(deps.commit.mock.calls[0]![0]).toMatchObject({ added: [], replaced: [{ id: mine.id, updatedAt: 2000 }] })
    const action = deps.showToast.mock.calls[0]![3]
    action.run()
    expect(undo).toHaveBeenCalled()
  })

  it('Replace gives the incoming name the next free number when another Project holds it', () => {
    const mine = make('Fox', 1000)
    const { deps, onImport, onAnswer } = setup([mine, make('Owl')])
    onImport([withProjectName({ ...mine, updatedAt: 2000 }, 'owl')])
    onAnswer(['replace'])
    expect(projectNameOf((deps.replaceImported.mock.calls[0] as unknown as [Project])[0])).toBe('owl 2')
  })

  it('Keep current imports nothing and opens the existing Project', () => {
    const mine = make('Fox', 1000)
    const { deps, onImport, onAnswer } = setup([mine])
    onImport([{ ...mine, updatedAt: 500 }])
    onAnswer(['keep'])
    expect(deps.commit).not.toHaveBeenCalled()
    expect(deps.replaceImported).not.toHaveBeenCalled()
    expect(deps.openProject).toHaveBeenCalledWith(mine.id)
  })

  it('Save as copy adds the Project under a fresh id, its picture following', () => {
    const mine = make('Fox', 1000)
    const { deps, onImport, onAnswer } = setup([mine])
    const picture = new Blob(['x'])
    onImport([{ ...mine, updatedAt: 2000 }], new Map([[mine.id, picture]]))
    onAnswer(['copy'])
    const done = deps.commit.mock.calls[0]![0]
    expect(done.added.map((project: Project) => project.id)).toEqual(['copy-id'])
    expect(done.pictures).toEqual(new Map([['copy-id', picture]]))
  })

  it('answers each clash of a library file on its own, and Escape keeps all', () => {
    const a = make('Fox', 1000)
    const b = make('Owl', 1000)
    const { deps, onImport, onAnswer, onCancel } = setup([a, b])
    onImport([{ ...a, updatedAt: 2000 }, { ...b, updatedAt: 2000 }])
    onAnswer(['replace', 'keep'])
    expect(deps.commit.mock.calls[0]![0].replaced.map((project: Project) => project.id)).toEqual([a.id])

    onImport([{ ...a, updatedAt: 3000 }, { ...b, updatedAt: 3000 }])
    onCancel()
    expect(deps.replaceImported).toHaveBeenCalledTimes(1)
    expect(deps.commit).toHaveBeenCalledTimes(1)
  })
})
