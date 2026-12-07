import type { Project } from './project'
import { lastSaved } from './projectLibrary'
import type { SealedProject } from './sealedProject'

// The storage nudge (ticket 1319; ProjectsLibrary card): the library page offers what to clear only when the browser is short
// of room. `storage.estimate()` is never shown, it only decides this.

/** The share of the quota in use from which the browser counts as short of room. */
const CROWDED_FROM = 0.8
/** How many Projects the nudge offers: the biggest two and the oldest untouched. */
const BIGGEST = 2

/** Whether `storage.estimate()`'s answer says the browser is short of room; false where it can't say. */
export const crowded = (estimate?: { usage?: number; quota?: number }): boolean =>
  !!estimate?.quota && (estimate.usage ?? 0) / estimate.quota > CROWDED_FROM

/** The Projects the nudge offers to save to a file and delete, in order: the biggest, then the oldest untouched. The open
 * Project is never offered. */
export function offeredProjects<T extends Project | SealedProject>(rows: readonly T[], bytes: ReadonlyMap<string, number>, openId?: string): T[] {
  const others = rows.filter((row) => row.id !== openId)
  const biggest = [...others].sort((a, b) => (bytes.get(b.id) ?? 0) - (bytes.get(a.id) ?? 0)).slice(0, BIGGEST)
  const oldest = others.filter((row) => !biggest.includes(row)).sort((a, b) => lastSaved(a) - lastSaved(b))[0]
  return oldest ? [...biggest, oldest] : biggest
}
