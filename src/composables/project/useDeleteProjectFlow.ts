import { ref, watch } from 'vue'
import type { LibraryEntry } from './useSavedProjectConfirms'
import type { MessageTone, ToastAction } from '../ui/useToasts'
import type { HeldProject } from '../../services/libraryFormats'
import type { Locale, Translations } from '../../i18n/translations'
import { fillBlanks } from '../../domain/fillBlanks'
import { plural } from '../../i18n/plural'

/** The toast a delete shows (ticket 0983): one at a time, a second delete's replacing the first's. */
const DELETED_TOAST = 'project-deleted'

/** What deleting a Project needs from the app shell: the library's lookup and removal, and Recently deleted. */
export interface DeleteProjectDeps {
  findProject: (id: string) => LibraryEntry | undefined
  /** Removes it from this device and holds it for Undo; the library then opens the most recently updated other
   * Project, or none. */
  removeProject: (id: string) => void
  /** Delete's Undo: the held Projects back as they were, open again if one was (ticket 0983). */
  restoreRemoved: () => void
  /** The toast has gone: the held Project is let go (it stays in Recently deleted). */
  forgetRemoved: () => void
  /** Removes several Projects at once, held together for one Undo (ticket 1320). */
  removeProjects: (ids: readonly string[]) => void
  /** The Projects the library holds for Undo, once removed. */
  removedProjects: () => readonly HeldProject[]
  /** Recently deleted (ticket 1318): takes the Projects removed, and lets go of them when Undo brought them back. */
  keepDeleted: (projects: readonly HeldProject[]) => void
  undoDeleted: (ids: readonly string[]) => void
  showToast: (id: string, text: string, tone?: MessageTone, action?: ToastAction) => void
  /** Whether a toast of this id is still showing: the deleted Project is held as long as its toast is. */
  toastShowing: (id: string) => boolean
  messages: () => Translations
  /** The app's language, for the count in the toast. */
  locale: () => Locale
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
    afterRemoval([id], fillBlanks(deps.messages().projects.movedToRecentlyDeleted, { name: entry.name }), entry.name)
  }

  /** Delete of the library's selection (ticket 1320): all at once, with one toast and one Undo. */
  function onDeleteMany(ids: readonly string[]) {
    const found = ids.filter((id) => deps.findProject(id))
    if (found.length === 0) return
    if (found.length === 1) return onDelete(found[0]!)
    deps.removeProjects(found)
    const { projects: texts } = deps.messages()
    afterRemoval(found, plural(deps.locale(), found.length, texts.movedManyToRecentlyDeleted), undefined)
  }

  /** What follows a removal: the held Projects go to Recently deleted, and the toast says so with Undo. */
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
