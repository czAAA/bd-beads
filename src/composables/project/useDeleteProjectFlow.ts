import { ref, watch } from 'vue'
import type { LibraryEntry } from './useSavedProjectConfirms'
import type { MessageTone, ToastAction } from '../ui/useToasts'
import type { HeldProject } from '../../services/libraryFormats'
import type { Translations } from '../../i18n/translations'
import { fillBlanks } from '../../domain/fillBlanks'

/** The toast a delete shows (ticket 0983): one at a time, a second delete's replacing the first's. */
const DELETED_TOAST = 'project-deleted'

/** What deleting a Project needs from the app shell: the library's lookup and removal, and Recently deleted. */
export interface DeleteProjectDeps {
  findProject: (id: string) => LibraryEntry | undefined
  /** Removes it from this device and holds it for Undo; the library then opens the most recently updated other
   * Project, or none. */
  removeProject: (id: string) => void
  /** Delete's Undo: the held Project back as it was, open again if it was (ticket 0983). */
  restoreRemoved: () => void
  /** The toast has gone: the held Project is let go (it stays in Recently deleted). */
  forgetRemoved: () => void
  /** The Project the library holds for Undo, once removed. */
  removedProject: () => HeldProject | undefined
  /** Recently deleted (ticket 1318): takes the Project removed, and lets go of it when Undo brought it back. */
  keepDeleted: (project: HeldProject) => void
  undoDeleted: (id: string) => void
  showToast: (id: string, text: string, tone?: MessageTone, action?: ToastAction) => void
  /** Whether a toast of this id is still showing: the deleted Project is held as long as its toast is. */
  toastShowing: (id: string) => boolean
  messages: () => Translations
  /** The open Project's id, or none: whether a delete left the Canvas empty. Left out where no Canvas tells it (the
   * Homepage's Menu). */
  openProjectId?: () => string | undefined
}

/** Deleting a Project (tickets 0842, 1318): the library's, the Project panel's and the missed Project notice's delete ask
 * nothing. It moves to Recently deleted, the most recent other one opens (the empty Canvas with none left), and a toast
 * says so, with Undo while it shows (ticket 0983). Deps are lazy. */
export function useDeleteProjectFlow(deps: DeleteProjectDeps) {
  /** The name of the Project whose delete left no Project open, which the empty Canvas tells (ticket 0840); cleared once
   * a Project opens. */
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
    const held = deps.removedProject()
    if (held) deps.keepDeleted(held)
    if (openProjectId) deletedName.value = openProjectId() ? undefined : entry.name
    const messages = deps.messages()
    deps.showToast(DELETED_TOAST, fillBlanks(messages.projects.movedToRecentlyDeleted, { name: entry.name }), 'success', {
      label: messages.palette.undoButton,
      run: () => {
        deps.restoreRemoved()
        deps.undoDeleted(id)
      },
    })
  }

  return { deletedName, onDelete }
}
