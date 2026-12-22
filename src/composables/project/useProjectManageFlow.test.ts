import { describe, expect, it, vi } from 'vitest'
import { createProject } from '../../domain/createProject'
import type { Project } from '../../domain/project'
import type { SealedProject } from '../../domain/sealedProject'
import { useProjectManageFlow } from './useProjectManageFlow'
import { canvasOf } from '../../domain/layerRecord'
import { useDialogs } from '../shell/useDialogs'

const make = (name: string) => createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name, size: { width: 3, height: 3, unit: 'beads' } })

function setup(projects: Project[], sealed: SealedProject[] = []) {
  const library = { projects, open: projects[0] as Project | undefined }
  const deps = {
    currentProject: () => library.open,
    projects: () => library.projects,
    sealed: () => sealed,
    replaceProject: vi.fn((project: Project) => void (library.projects = library.projects.map((p) => (p.id === project.id ? project : p)))),
    removeAllProjects: vi.fn(() => void (library.projects = [])),
    saveAllProjects: vi.fn(async () => true),
    saveProjectFile: vi.fn(async (_id: string) => true),
    deleteProject: vi.fn((_id: string) => {}),
    dialogs: useDialogs(),
  }
  return { flow: useProjectManageFlow(deps), deps, library }
}

describe('useProjectManageFlow', () => {
  it('renames, and refuses an empty name', () => {
    const { flow, deps } = setup([make('Moth')])
    expect(flow.onRenameProject('   ')).toBe(false)
    expect(deps.replaceProject).not.toHaveBeenCalled()
    expect(flow.onRenameProject(' Owl ')).toBe(true)
    expect(canvasOf(deps.replaceProject.mock.calls[0]![0]).name).toBe('Owl')
  })

  it('gives a name another Project holds the next free number, never a second one of the name (ticket 1308)', () => {
    const { flow, deps } = setup([make('Moth'), make('Owl')])
    expect(flow.onRenameProject('owl', deps.projects()[0]!.id)).toBe(true)
    expect(canvasOf(deps.replaceProject.mock.calls[0]![0]).name).toBe('owl 2')
  })

  it('counts a sealed Project\'s name as held, and a Project\'s own name as free', () => {
    const sealed = { id: 's', name: 'Fox' } as SealedProject
    const { flow, deps } = setup([make('Moth')], [sealed])
    flow.onRenameProject('Fox', deps.projects()[0]!.id)
    expect(canvasOf(deps.replaceProject.mock.calls[0]![0]).name).toBe('Fox 2')
    flow.onRenameProject('MOTH', deps.projects()[0]!.id)
    expect(canvasOf(deps.replaceProject.mock.calls[1]![0]).name).toBe('MOTH')
  })

  it('deletes every Project only after being asked, and leaves none open', () => {
    const { flow, deps, library } = setup([make('Moth'), make('Owl')])
    flow.onRequestDeleteAllProjects()
    expect(flow.deletingAll.value).toBe(true)
    flow.onCancelDeleteAllProjects()
    expect(deps.removeAllProjects).not.toHaveBeenCalled()

    flow.onRequestDeleteAllProjects()
    flow.onConfirmDeleteAllProjects()
    expect(library.projects).toEqual([])
    expect(flow.deletingAll.value).toBe(false)
  })

  it('Delete and save all deletes only once the file is handed over (ticket 1283)', async () => {
    const { flow, deps } = setup([make('Moth')])
    deps.saveAllProjects.mockResolvedValueOnce(false)
    flow.onRequestDeleteAllProjects()
    await flow.onSaveAndDeleteAllProjects()
    expect(deps.removeAllProjects).not.toHaveBeenCalled()
    expect(flow.deletingAll.value).toBe(true)

    await flow.onSaveAndDeleteAllProjects()
    expect(deps.removeAllProjects).toHaveBeenCalledOnce()
  })

  it('Save and delete deletes nothing when the save fails (ticket 1332)', async () => {
    const { flow, deps } = setup([make('Moth')])
    deps.saveProjectFile.mockRejectedValueOnce(new Error('disk full'))
    await expect(flow.onSaveAndDeleteProject(deps.projects()[0]!.id)).rejects.toThrow('disk full')
    expect(deps.deleteProject).not.toHaveBeenCalled()
  })

  it('Save and delete deletes nothing when the maker cancels the save (ticket 1332)', async () => {
    const { flow, deps } = setup([make('Moth')])
    deps.saveProjectFile.mockResolvedValueOnce(false)
    await flow.onSaveAndDeleteProject(deps.projects()[0]!.id)
    expect(deps.deleteProject).not.toHaveBeenCalled()
  })

  it('Save and delete deletes exactly that Project, and only once its save has finished (ticket 1332)', async () => {
    const { flow, deps } = setup([make('Moth'), make('Owl')])
    const owl = deps.projects()[1]!.id
    let finishSave: (saved: boolean) => void = () => {}
    deps.saveProjectFile.mockReturnValueOnce(new Promise((resolve) => (finishSave = resolve)))
    const saving = flow.onSaveAndDeleteProject(owl)
    expect(deps.saveProjectFile).toHaveBeenCalledWith(owl)
    await Promise.resolve()
    expect(deps.deleteProject).not.toHaveBeenCalled()
    finishSave(true)
    await saving
    expect(deps.deleteProject.mock.calls).toEqual([[owl]])
  })

  it('does not ask to delete all with no Project saved', () => {
    const { flow } = setup([])
    flow.onRequestDeleteAllProjects()
    expect(flow.deletingAll.value).toBe(false)
  })

  it('asks to delete all when only sealed Projects are saved, as Delete all removes them too (ticket 0984)', () => {
    const { flow } = setup([], [{ id: 'huge' } as SealedProject])
    flow.onRequestDeleteAllProjects()
    expect(flow.deletingAll.value).toBe(true)
  })
})
