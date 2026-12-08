import type { Project } from '../../domain/project'
import { projectNameOf } from '../../domain/layerRecord'
import type { SealedProject } from '../../domain/sealedProject'
import { freeName, normalizeProjectName, withProjectName } from '../../domain/projectName'
import { useDialogs, type Dialogs } from '../shell/useDialogs'

/** What managing the open Project needs from the app shell: the library and its commit points. */
export interface ProjectManageDeps {
  currentProject: () => Project | undefined
  projects: () => Project[]
  /** The Projects kept in their stored form (ticket 0716): Delete all removes them too. */
  sealed?: () => SealedProject[]
  /** Saves the renamed Project at once; none of this is an undo step (spec 0440). */
  replaceProject: (project: Project) => void
  removeAllProjects: () => void
  /** Save all to a Project file; false when no file was handed over. */
  saveAllProjects: () => Promise<boolean>
  /** Save one Project to a file; false when no file was handed over (the maker cancelled). */
  saveProjectFile: (id: string) => Promise<boolean>
  /** Deletes one Project, to Recently deleted with its Undo (useDeleteProjectFlow's). */
  deleteProject: (id: string) => void
  /** The dialog registry its questions open through (ticket 0618); its own when none is given. */
  dialogs?: Dialogs
}

// Rename for the open Project and Delete all Projects (spec 0440, ticket 443): saved with the library,
// independent of Undo. Deleting one Project is useDeleteProjectFlow's (ticket 0842). Deps are lazy.
export function useProjectManageFlow(deps: ProjectManageDeps) {
  const dialogs = deps.dialogs ?? useDialogs()
  const deletingAll = dialogs.flag('delete-all-projects')

  /** Renames the open Project, or the library's `id` (its tag's pencil, spec 1284); a name another Project holds gets the
   * next free number (ticket 1308); false (nothing changes) when the name is empty. */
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

  /** Removes every Project from this device and leaves the empty state. */
  function onConfirmDeleteAllProjects() {
    deletingAll.value = false
    deps.removeAllProjects()
  }

  /** Delete and save all (ticket 1283): the file first, and the delete only once it is handed over and the question is
   * still the one asked. */
  async function onSaveAndDeleteAllProjects() {
    const asked = asking
    if ((await deps.saveAllProjects()) && deletingAll.value && asked === asking) onConfirmDeleteAllProjects()
  }

  /** The storage nudge's Save and delete (ticket 1319): the Project's file first, and the delete only once it is handed
   * over (ticket 1332). A save that fails or is cancelled deletes nothing; its failure is passed on. */
  async function onSaveAndDeleteProject(id: string) {
    if (await deps.saveProjectFile(id)) deps.deleteProject(id)
  }

  return { onSaveAndDeleteAllProjects, onSaveAndDeleteProject, deletingAll, onRequestDeleteAllProjects, onCancelDeleteAllProjects, onConfirmDeleteAllProjects, onRenameProject }
}
