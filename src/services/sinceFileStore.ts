import type { SinceFile } from '../domain/beadsSinceFile'

// A key of its own beside the library, so older builds never read it. Blocked storage reads as none and writes nothing.

const SINCE_FILE_KEY = 'openbeads:since-file'

/** By Project id. */
export type SinceFiles = Readonly<Record<string, SinceFile>>

export interface SinceFileStore {
  read: () => SinceFiles
  write: (records: SinceFiles) => void
}

/** A count that isn't a number is no record. */
function recordOf(value: unknown): SinceFile | undefined {
  const { beads, lastFileAt, fileName } = (value ?? {}) as Partial<SinceFile>
  if (typeof beads !== 'number' || !Number.isFinite(beads)) return undefined
  return { beads: Math.max(0, beads), ...(typeof lastFileAt === 'number' ? { lastFileAt } : {}), ...(typeof fileName === 'string' ? { fileName } : {}) }
}

export const browserSinceFileStore: SinceFileStore = {
  read() {
    try {
      const parsed = JSON.parse(localStorage.getItem(SINCE_FILE_KEY) ?? '{}') as Record<string, unknown>
      return Object.fromEntries(Object.entries(parsed ?? {}).flatMap(([id, value]) => {
        const record = recordOf(value)
        return record ? [[id, record]] : []
      }))
    } catch {
      return {}
    }
  },
  write(records) {
    try {
      localStorage.setItem(SINCE_FILE_KEY, JSON.stringify(records))
    } catch {
      // No room or no storage: the count lives on for this visit only.
    }
  },
}
