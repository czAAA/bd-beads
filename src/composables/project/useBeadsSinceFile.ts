import { computed, shallowRef, watch } from 'vue'
import { changedBeadCount, countedBeads, type SinceFile } from '../../domain/beadsSinceFile'
import type { Layered } from '../../domain/layerRecord'
import type { SinceFileStore, SinceFiles } from '../../services/sinceFileStore'
import type { FlowDeps } from '../shell/flowDeps'

export interface BeadsSinceFileDeps extends Pick<FlowDeps, 'currentProject'> {
  /** Sealed ones too: a record whose Project is not among them is dropped. */
  libraryIds: () => readonly string[]
  /** Resolves once `libraryIds` is complete (Recently deleted is read late): the start-up drop waits for it. */
  libraryIdsReady?: Promise<unknown>
  store: SinceFileStore
  now?: () => number
}

const NONE: SinceFile = { beads: 0 }

/** Kept beside the library so a reload keeps them. Edit, Undo and Redo count through `count`; any Project file save
 * puts it back to 0. */
export function useBeadsSinceFile(deps: BeadsSinceFileDeps) {
  const now = deps.now ?? Date.now
  const records = shallowRef<SinceFiles>(deps.store.read())

  function write(next: SinceFiles) {
    records.value = next
    deps.store.write(next)
  }

  function recordOf(projectId: string): SinceFile {
    return records.value[projectId] ?? NONE
  }

  /** A Project never counted reads as 0 with no file yet. */
  const current = computed(() => {
    const project = deps.currentProject()
    return project ? recordOf(project.id) : NONE
  })

  /** An Edit is 1, its Undo -1 and its Redo 1; beads added and taken off count alike. */
  function count(before: Layered, after: Layered, sign: 1 | -1) {
    const project = deps.currentProject()
    const changed = project ? changedBeadCount(before, after) : 0
    if (project && changed > 0) write({ ...records.value, [project.id]: countedBeads(recordOf(project.id), sign * changed) })
  }

  function fileSaved(projectIds: readonly string[], fileName: string) {
    const at = now()
    write({ ...records.value, ...Object.fromEntries(projectIds.map((id) => [id, { beads: 0, lastFileAt: at, fileName }])) })
  }

  /** An imported Project came from a file: it starts at 0, with no file saved on this device yet. */
  function imported(projectIds: readonly string[]) {
    write({ ...records.value, ...Object.fromEntries(projectIds.map((id) => [id, NONE])) })
  }

  function keepOnly(projectIds: readonly string[]) {
    const kept = new Set(projectIds)
    const left = Object.fromEntries(Object.entries(records.value).filter(([id]) => kept.has(id)))
    if (Object.keys(left).length !== Object.keys(records.value).length) write(left)
  }

  // At start every record of no Project is dropped; then a Project gone from the library takes its record with it.
  if (deps.libraryIdsReady) void deps.libraryIdsReady.then(() => keepOnly(deps.libraryIds()))
  else keepOnly(deps.libraryIds())
  watch(deps.libraryIds, (now, before) => {
    const kept = new Set(now)
    if (before?.some((id) => !kept.has(id))) keepOnly(now)
  })

  return { current, count, fileSaved, imported }
}
