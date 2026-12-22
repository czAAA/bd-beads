import type { Project } from './project'
import { lastSaved } from './projectLibrary'
import type { SealedProject } from './sealedProject'

// `storage.estimate()` is never shown, it only decides whether the library page offers what to clear.

/** Share of the quota in use from which the browser counts as short of room. */
const CROWDED_FROM = 0.8
const BIGGEST = 2

/** False where `storage.estimate()` can't say. */
export const crowded = (estimate?: { usage?: number; quota?: number }): boolean =>
  !!estimate?.quota && (estimate.usage ?? 0) / estimate.quota > CROWDED_FROM

/** The biggest, then the oldest untouched. The open Project is never offered. */
export function offeredProjects<T extends Project | SealedProject>(rows: readonly T[], bytes: ReadonlyMap<string, number>, openId?: string): T[] {
  const others = rows.filter((row) => row.id !== openId)
  const biggest = [...others].sort((a, b) => (bytes.get(b.id) ?? 0) - (bytes.get(a.id) ?? 0)).slice(0, BIGGEST)
  const oldest = others.filter((row) => !biggest.includes(row)).sort((a, b) => lastSaved(a) - lastSaved(b))[0]
  return oldest ? [...biggest, oldest] : biggest
}
