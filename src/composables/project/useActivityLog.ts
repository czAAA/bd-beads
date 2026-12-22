import { readonly, shallowRef, type Ref } from 'vue'
import { changedBeadCount } from '../../domain/beadsSinceFile'
import { countedActivity, dayKey, mergedActivity, type ActivityLog } from '../../domain/activityLog'
import type { Layered } from '../../domain/layerRecord'
import type { ActivityLogStore } from '../../services/activityLogStore'
import type { FlowDeps } from '../shell/flowDeps'

export interface ActivityLogDeps extends Pick<FlowDeps, 'currentProject'> {
  store: ActivityLogStore
  /** Null until written here. */
  since?: Ref<string | null>
  now?: () => number
}

/** Counted as the Save reminder counts them: an Edit and Redo add, Undo takes off (ADR 0107). */
export function useActivityLog(deps: ActivityLogDeps) {
  const now = deps.now ?? Date.now
  const log = shallowRef<ActivityLog>(deps.store.read())
  const since = deps.since ?? shallowRef<string | null>(null)
  // No build before this one kept the day, so a device that already had the app begins today too.
  if (since.value === null) since.value = dayKey(now())

  function write(next: ActivityLog) {
    if (next === log.value) return
    log.value = next
    deps.store.write(next)
  }

  /** An Edit is 1, its Undo -1 and its Redo 1. */
  function count(before: Layered, after: Layered, sign: 1 | -1) {
    const project = deps.currentProject()
    const changed = project ? changedBeadCount(before, after) : 0
    if (project && changed > 0) write(countedActivity(log.value, dayKey(now()), project.id, sign * changed))
  }

  function imported(other: ActivityLog) {
    write(mergedActivity(log.value, other))
  }

  return { log, since: readonly(since), count, imported }
}
