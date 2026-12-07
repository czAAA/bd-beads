import type { SealedProject } from './sealedProject'
import { motifBytes, readShelf, type Motif } from './shelf'

// Recently deleted (ticket 1318; ProjectsLibrary card): a deleted Project or Motif waits here for a fixed 7 days, then is
// deleted for good. Kept on the device only, never in a library file.

/** How long a deleted Project or Motif waits, fixed: no setting. */
const KEEP_DAYS = 7
const DAY = 24 * 60 * 60 * 1000

/** A Project (in its stored form: it is only decoded to draw its picture or to come back) or a Motif, and when it went. */
export type DeletedItem =
  | { kind: 'project'; deletedAt: number; project: SealedProject }
  | { kind: 'motif'; deletedAt: number; motif: Motif }

/** The id of what was deleted: the Project's or the Motif's own. */
export const deletedId = (item: DeletedItem): string => (item.kind === 'project' ? item.project.id : item.motif.id)

/** The name it had. */
export const deletedName = (item: DeletedItem): string => (item.kind === 'project' ? item.project.name : item.motif.name)

/** Whole days it still waits, a day at least while it waits at all. */
export function daysLeft(item: DeletedItem, now: number): number {
  return Math.max(1, Math.ceil((item.deletedAt + KEEP_DAYS * DAY - now) / DAY))
}

/** Whether its 7 days are over. */
export const expired = (item: DeletedItem, now: number): boolean => now >= item.deletedAt + KEEP_DAYS * DAY

/** What it takes on the device, in bytes: the Project's stored JSON, the Motif's own. */
export function deletedBytes(item: DeletedItem): number {
  return item.kind === 'project' ? item.project.stored.length : motifBytes(item.motif)
}

/** The newest deleted first. */
export const newestFirst = (items: readonly DeletedItem[]): DeletedItem[] => [...items].sort((a, b) => b.deletedAt - a.deletedAt)

function readProject(stored: unknown): SealedProject | undefined {
  const project = stored as Partial<SealedProject> | null
  if (typeof project !== 'object' || project === null) return undefined
  const { id, name, stored: json, createdAt, updatedAt, beads, layerBeads } = project
  const ok = typeof id === 'string' && typeof name === 'string' && typeof json === 'string' && typeof beads === 'number'
  return ok && typeof createdAt === 'number' && typeof updatedAt === 'number' && Array.isArray(layerBeads) ? (project as SealedProject) : undefined
}

/** The kept items of a stored value, unusable ones dropped. */
export function readDeleted(stored: unknown): DeletedItem[] {
  if (!Array.isArray(stored)) return []
  return stored.flatMap((each: { kind?: unknown; deletedAt?: unknown; project?: unknown; motif?: unknown } | null): DeletedItem[] => {
    if (typeof each !== 'object' || each === null || typeof each.deletedAt !== 'number') return []
    if (each.kind === 'project') {
      const project = readProject(each.project)
      return project ? [{ kind: 'project', deletedAt: each.deletedAt, project }] : []
    }
    const [motif] = each.kind === 'motif' ? readShelf([each.motif]) : []
    return motif ? [{ kind: 'motif', deletedAt: each.deletedAt, motif }] : []
  })
}
