import { readActivity, type ActivityLog } from '../domain/activityLog'

// A key of its own beside the library, so older builds never read it. Blocked storage reads as empty and writes
// nothing.

const ACTIVITY_KEY = 'openbeads:activity-log'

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
