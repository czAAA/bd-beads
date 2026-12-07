import { readActivity, type ActivityLog } from '../domain/activityLog'

// The Activity log (ticket 1321, ADR 0107), kept in localStorage beside the library under a key of its own, so a reload
// keeps it and older builds never read it. Blocked storage reads as empty and writes nothing.

const ACTIVITY_KEY = 'openbeads:activity-log'

/** Where the log is kept; a test fakes it. */
export interface ActivityLogStore {
  read: () => ActivityLog
  write: (log: ActivityLog) => void
}

export const browserActivityLogStore: ActivityLogStore = {
  read() {
    try {
      return readActivity(JSON.parse(localStorage.getItem(ACTIVITY_KEY) ?? '{}'))
    } catch {
      return {}
    }
  },
  write(log) {
    try {
      localStorage.setItem(ACTIVITY_KEY, JSON.stringify(log))
    } catch {
      // No room or no storage: the log lives on for this visit only.
    }
  },
}
