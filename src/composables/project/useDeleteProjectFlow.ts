import { ref, watch } from 'vue'
import type { LibraryEntry } from './useSavedProjectConfirms'
import type { HeldProject } from '../../services/libraryFormats'
import { fillBlanks } from '../../domain/fillBlanks'
import { plural } from '../../i18n/plural'
import type { FlowDeps } from '../shell/flowDeps'

/** One at a time, a second delete's replacing the first's. */
const DELETED_TOAST = 'project-deleted'

export interface DeleteProjectDeps extends Pick<FlowDeps, 'messages' | 'locale' | 'showToast'> {
  findProject: (id: string) => LibraryEntry | undefined
  /** Holds it for Undo; the library then opens the most recently updated other Project, or none. */
  removeProject: (id: string) => void
  /** Open again if one was. */
  restoreRemoved: () => void
  /** The toast has gone: the held Project is let go (it stays in Recently deleted). */
  forgetRemoved: () => void
  /** Held together for one Undo. */
  removeProjects: (ids: readonly string[]) => void
  removedProjects: () => readonly HeldProject[]
  /** Lets go of the Projects when Undo brought them back. */
  keepDeleted: (projects: readonly HeldProject[]) => void
  undoDeleted: (ids: readonly string[]) => void
  /** The deleted Project is held as long as its toast is. */
  toastShowing: (id: string) => boolean
  /** Whether a delete left the Canvas empty. Left out where no Canvas tells it (the Homepage's Menu). */
  openProjectId?: () => string | undefined
}

/** Asks nothing: the Project moves to Recently deleted, and a toast offers Undo while it shows. Deps are lazy. */
export function useDeleteProjectFlow(deps: DeleteProjectDeps) {
  /** The Project whose delete left none open, which the empty Canvas tells; cleared once a Project opens. */
  const deletedName = ref<string>()
  const { openProjectId } = deps
  if (openProjectId) {
    watch(openProjectId, (id) => {
      if (id) deletedName.value = undefined
    })
  }
  watch(
    () => deps.toastShowing(DELETED_TOAST),
    (showing) => {
      if (!showing) deps.forgetRemoved()
    },
  )

  function onDelete(id: string) {
    const entry = deps.findProject(id)
    if (!entry) return
    deps.removeProject(id)
    afterRemoval([id], fillBlanks(deps.messages().projects.movedToRecentlyDeleted, { name: entry.name }), entry.name)
  }

  function onDeleteMany(ids: readonly string[]) {
    const found = ids.filter((id) => deps.findProject(id))
    if (found.length === 0) return
    if (found.length === 1) return onDelete(found[0]!)
    deps.removeProjects(found)
    const { projects: texts } = deps.messages()
    afterRemoval(found, plural(deps.locale(), found.length, texts.movedManyToRecentlyDeleted), undefined)
  }

  function afterRemoval(ids: readonly string[], text: string, name: string | undefined) {
    const held = deps.removedProjects()
    if (held.length > 0) deps.keepDeleted(held)
    if (openProjectId) deletedName.value = openProjectId() ? undefined : name
    const messages = deps.messages()
    deps.showToast(DELETED_TOAST, text, 'success', {
      label: messages.palette.undoButton,
      run: () => {
        deps.restoreRemoved()
        deps.undoDeleted(ids)
      },
    })
  }

  return { deletedName, onDelete, onDeleteMany }
}
