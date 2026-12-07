import { computed, shallowRef } from 'vue'
import { deletedId, expired, newestFirst, type DeletedItem } from '../../domain/recentlyDeleted'
import type { Project } from '../../domain/project'
import type { SealedProject } from '../../domain/sealedProject'
import type { Motif } from '../../domain/shelf'
import type { DeletedStore } from '../../services/deletedStore'
import { storedJsonOf, summaryOf, unsealProject, type HeldProject } from '../../services/libraryFormats'

/** What Recently deleted needs from the app shell: its store, the library and the Shelf it gives things back to. */
export interface RecentlyDeletedDeps {
  store: DeletedStore
  /** Joins Projects to the library under names it doesn't hold yet (a taken name is numbered as an import's is). */
  addProjects: (projects: Project[]) => void
  /** Whether the library holds a Project of this id again (an import brought one): the restored copy then gets a new one. */
  holds: (id: string) => boolean
  /** Puts a Motif back on its Technique's Shelf; false when that section is full, and the Motif stays here. */
  restoreMotif: (motif: Motif) => Promise<boolean>
  now?: () => number
}

/** A Project in its stored form: a sealed one as it is, a decoded one encoded as a save does. */
function sealedOf(project: HeldProject): SealedProject | undefined {
  if ('stored' in project) return project
  const summary = summaryOf(project)
  return summary && { ...summary, stored: storedJsonOf(project) }
}

/** Recently deleted (ticket 1318): what a delete moves here and what is done with it. Items older than 7 days are
 * dropped on every start. Kept on the device, outside every Project's Undo. Deps are lazy. */
export function useRecentlyDeleted(deps: RecentlyDeletedDeps) {
  const now = deps.now ?? Date.now
  const kept = shallowRef<readonly DeletedItem[]>([])
  /** One change at a time, after the first read and its purge, so none is made on a list not yet seen. */
  let queue: Promise<unknown> = deps.store.read().then(async (read) => {
    kept.value = (await deps.store.update((items) => items.filter((item) => !expired(item, now())), read)).items
  })
  const loaded = queue

  function change(make: (items: readonly DeletedItem[]) => readonly DeletedItem[]): Promise<void> {
    const next = queue.then(async () => void (kept.value = (await deps.store.update(make, kept.value)).items))
    queue = next
    return next
  }

  const withoutIds = (items: readonly DeletedItem[], ids: ReadonlySet<string>) => items.filter((item) => !ids.has(deletedId(item)))

  /** Projects a delete took off the library, as of now. */
  function keepProjects(projects: readonly HeldProject[]): Promise<void> {
    const deletedAt = now()
    const added = projects.flatMap((project): DeletedItem[] => {
      const sealed = sealedOf(project)
      return sealed ? [{ kind: 'project', deletedAt, project: sealed }] : []
    })
    return change((items) => [...withoutIds(items, new Set(added.map(deletedId))), ...added])
  }

  /** A Motif a delete took off the Shelf, as of now. */
  function keepMotif(motif: Motif): Promise<void> {
    return change((items) => [...withoutIds(items, new Set([motif.id])), { kind: 'motif', deletedAt: now(), motif }])
  }

  /** Lets go of one: Delete now, or a delete's Undo that brought it back by itself. */
  const drop = (id: string) => change((items) => withoutIds(items, new Set([id])))

  /** Lets go of several at once: a delete of many, brought back by its one Undo (ticket 1320). */
  const dropMany = (ids: readonly string[]) => change((items) => withoutIds(items, new Set(ids)))

  /** Deletes everything for good. */
  const empty = () => change(() => [])

  /** Restore: a Project back in the library, a Motif back on the Shelf if there is room; false when there was none. */
  async function restore(id: string): Promise<boolean> {
    const item = kept.value.find((each) => deletedId(each) === id)
    if (!item) return true
    if (item.kind === 'project') {
      let project: Project
      try {
        project = unsealProject(item.project)
      } catch {
        return false // A Project that can't be read stays here until its 7 days are over.
      }
      deps.addProjects([deps.holds(id) ? { ...project, id: crypto.randomUUID() } : project])
    }
    else if (!(await deps.restoreMotif(item.motif))) return false
    await drop(id)
    return true
  }

  return {
    /** Everything waiting, the newest deleted first. */
    items: computed(() => newestFirst(kept.value)),
    /** The ids of the Projects waiting: their records beside the library stay while they do. */
    projectIds: () => kept.value.flatMap((item) => (item.kind === 'project' ? [deletedId(item)] : [])),
    /** Once the kept list has been read and purged. */
    loaded,
    keepProjects,
    keepMotif,
    drop,
    dropMany,
    empty,
    restore,
  }
}
