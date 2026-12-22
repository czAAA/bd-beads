import type { Project } from '../../domain/project'
import { projectNameOf } from '../../domain/layerRecord'
import type { SealedProject } from '../../domain/sealedProject'
import { freeName, normalizeProjectName, withProjectName } from '../../domain/projectName'
import type { FlowDeps } from '../shell/flowDeps'

export interface ProjectManageDeps extends Pick<FlowDeps, 'currentProject' | 'dialogs'> {
  projects: () => Project[]
  /** Delete all removes them too. */
  sealed?: () => SealedProject[]
  /** At once; none of this is an undo step. */
  replaceProject: (project: Project) => void
  removeAllProjects: () => void
  /** False when no file was handed over. */
  saveAllProjects: () => Promise<boolean>
  /** False when no file was handed over (the maker cancelled). */
  saveProjectFile: (id: string) => Promise<boolean>
  deleteProject: (id: string) => void
}

// Saved with the library, independent of Undo. Deps are lazy.
export function useProjectManageFlow(deps: ProjectManageDeps) {
  const dialogs = deps.dialogs
  const deletingAll = dialogs.flag('delete-all-projects')

  /** The open Project, or the library's `id`; a name another Project holds gets the next free number. False (nothing
   * changes) when the name is empty. */
  function onRenameProject(name: string, id?: string): boolean {
    const project = id === undefined ? deps.currentProject() : deps.projects().find((each) => each.id === id)
    if (!project || !normalizeProjectName(name)) return false
    const others = [...deps.projects().filter((each) => each.id !== project.id).map(projectNameOf), ...(deps.sealed?.() ?? []).map((kept) => kept.name)]
    deps.replaceProject(withProjectName(project, freeName(normalizeProjectName(name), others)))
    return true
  }

  /** Which asking of the question is open: a save that outlives it deletes nothing. */
  let asking = 0

  function onRequestDeleteAllProjects() {
    asking += 1
    if (deps.projects().length + (deps.sealed?.().length ?? 0) > 0) deletingAll.value = true
  }

  function onCancelDeleteAllProjects() {
    deletingAll.value = false
  }

  function onConfirmDeleteAllProjects() {
    deletingAll.value = false
    deps.removeAllProjects()
  }

  /** The delete runs only once the file is handed over and the question is still the one asked. */
  async function onSaveAndDeleteAllProjects() {
    const asked = asking
    if ((await deps.saveAllProjects()) && deletingAll.value && asked === asking) onConfirmDeleteAllProjects()
  }

  /** The delete runs only once the file is handed over; a save's failure is passed on. */
  async function onSaveAndDeleteProject(id: string) {
    if (await deps.saveProjectFile(id)) deps.deleteProject(id)
  }

  return { onSaveAndDeleteAllProjects, onSaveAndDeleteProject, deletingAll, onRequestDeleteAllProjects, onCancelDeleteAllProjects, onConfirmDeleteAllProjects, onRenameProject }
}
