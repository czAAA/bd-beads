import type { SealedProject } from './sealedProject'
import { motifBytes, readShelf, type Motif } from './shelf'

// Kept on the device only, never in a library file.

/** Fixed: no setting. */
const KEEP_DAYS = 7
const DAY = 24 * 60 * 60 * 1000

/** A Project is in its stored form: only decoded to draw its picture or to come back. */
export type DeletedItem =
  | { kind: 'project'; deletedAt: number; project: SealedProject }
  | { kind: 'motif'; deletedAt: number; motif: Motif }

export const deletedId = (item: DeletedItem): string => (item.kind === 'project' ? item.project.id : item.motif.id)

export const deletedName = (item: DeletedItem): string => (item.kind === 'project' ? item.project.name : item.motif.name)

/** A day at least while it waits at all. */
export function daysLeft(item: DeletedItem, now: number): number {
  return Math.max(1, Math.ceil((item.deletedAt + KEEP_DAYS * DAY - now) / DAY))
}

export const expired = (item: DeletedItem, now: number): boolean => now >= item.deletedAt + KEEP_DAYS * DAY

/** Of its stored JSON. */
export function deletedBytes(item: DeletedItem): number {
  return item.kind === 'project' ? item.project.stored.length : motifBytes(item.motif)
}

export const newestFirst = (items: readonly DeletedItem[]): DeletedItem[] => [...items].sort((a, b) => b.deletedAt - a.deletedAt)

function readProject(stored: unknown): SealedProject | undefined {
  const project = stored as Partial<SealedProject> | null
  if (typeof project !== 'object' || project === null) return undefined
  const { id, name, stored: json, createdAt, updatedAt, beads, layerBeads } = project
  const ok = typeof id === 'string' && typeof name === 'string' && typeof json === 'string' && typeof beads === 'number'
  return ok && typeof createdAt === 'number' && typeof updatedAt === 'number' && Array.isArray(layerBeads) ? (project as SealedProject) : undefined
}

/** Unusable ones are dropped. */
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
