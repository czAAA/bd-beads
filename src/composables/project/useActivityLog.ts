import { shallowRef } from 'vue'
import { changedBeadCount } from '../../domain/beadsSinceFile'
import { countedActivity, dayKey, mergedActivity, type ActivityLog } from '../../domain/activityLog'
import type { Layered } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import type { ActivityLogStore } from '../../services/activityLogStore'

/** What the log needs from the app shell: the open Project, where the log is kept and the clock. */
export interface ActivityLogDeps {
  currentProject: () => Project | undefined
  store: ActivityLogStore
  now?: () => number
}

/** The Activity log (ticket 1321, ADR 0107): the beads changed each day in each Project, counted as the Save reminder
 * counts them (an Edit and Redo add, Undo takes off), kept on the device and merged from an imported library file. */
export function useActivityLog(deps: ActivityLogDeps) {
  const now = deps.now ?? Date.now
  const log = shallowRef<ActivityLog>(deps.store.read())

  function write(next: ActivityLog) {
    if (next === log.value) return
    log.value = next
    deps.store.write(next)
  }

  /** An Edit (sign 1), its Undo (-1) or its Redo (1) on the open Project, counted on today. */
  function count(before: Layered, after: Layered, sign: 1 | -1) {
    const project = deps.currentProject()
    const changed = project ? changedBeadCount(before, after) : 0
    if (project && changed > 0) write(countedActivity(log.value, dayKey(now()), project.id, sign * changed))
  }

  /** A library file's log joins this one. */
  function imported(other: ActivityLog) {
    write(mergedActivity(log.value, other))
  }

  return { log, count, imported }
}
