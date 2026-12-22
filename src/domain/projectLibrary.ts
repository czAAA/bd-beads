import { rotationSwapsAxes, type FrameRef } from './grid'
import type { Project } from './project'
import { shownDimensions } from './projectExtent'
import { laidTurnOf } from './framePlacement'
import { projectNameOf, firstFrameId, frameById } from './layerRecord'
import { FILL_CAP } from './fill'
import { beadsOver } from './openingLimits'
import type { SealedProject } from './sealedProject'

/** Language-neutral: names are proper nouns, not translated. With the Frame's size as the Project currently looks. */
export function summarizeProject(project: Project): string {
  const size = projectFrameSize(project)
  return size ? `${projectNameOf(project)} · ${size}` : projectNameOf(project)
}

/** As the Project looks, "24×14"; none without a Frame: a canvas with none has no size to state (ADR 0026). */
function projectFrameSize(project: Project): string | undefined {
  const size = shownFrameSize(project, firstFrameId(project))
  return size && `${size.width}×${size.height}`
}

/** In beads, as the Project looks (the rotated view's swapped); none without a Frame. */
export function shownFrameSize(project: Project, ref: FrameRef): { width: number; height: number } | undefined {
  if (!frameById(project, ref)) return undefined
  const { columns, rows } = shownDimensions(project, ref)
  const [width, height] = rotationSwapsAxes(laidTurnOf(project, ref)) ? [rows, columns] : [columns, rows]
  return { width, height }
}

/** Its updatedAt when it predates savedAt. */
export function lastSaved(project: Pick<Project, 'savedAt' | 'updatedAt'>): number {
  return project.savedAt ?? project.updatedAt
}

export function markSaved(project: Project, at = Date.now()): Project {
  return { ...project, savedAt: at }
}

/** Newest saved first; ties, most recently edited first; otherwise as they were, so a library read twice comes out
 * the same. */
export function inSavedOrder<T extends Pick<Project, 'savedAt' | 'updatedAt'>>(projects: T[]): T[] {
  return projects
    .map((project, index) => ({ project, index }))
    .sort((a, b) => lastSaved(b.project) - lastSaved(a.project) || b.project.updatedAt - a.project.updatedAt || a.index - b.index)
    .map(({ project }) => project)
}

/** The decoded ones in the order they arrive, each sealed one put in by last save. */
export function libraryRows(projects: readonly Project[], sealed: readonly SealedProject[]): (Project | SealedProject)[] {
  const merged: (Project | SealedProject)[] = [...projects]
  for (const kept of inSavedOrder([...sealed])) {
    const at = merged.findIndex((other) => inSavedOrder([other, kept])[0] === kept)
    merged.splice(at === -1 ? merged.length : at, 0, kept)
  }
  return merged
}

export const isSealedRow = (entry: Project | SealedProject): entry is SealedProject => 'stored' in entry

/** Over the Fill cap: Fill and the Piece count don't work there. A sealed Project is read from the per-layer counts
 * it stored; a decoded one stops counting a layer past the cap. */
export function hasHugeLayer(entry: Project | SealedProject): boolean {
  if (isSealedRow(entry)) return entry.layerBeads.some((beads) => beads > FILL_CAP)
  return entry.layers.some((layer) => beadsOver(layer.beads, FILL_CAP))
}

/** The one the library opens at start, after a removal or from an import; none in an empty list. */
export function mostRecentlyUpdated(projects: Project[]): Project | undefined {
  return projects.reduce<Project | undefined>(
    (latest, project) => (!latest || project.updatedAt > latest.updatedAt ? project : latest),
    undefined,
  )
}

/** Decoded or sealed, told apart by nothing but its id. */
interface Entry {
  id: string
}

/** The records now different from what this tab held, and the ids no longer there (ADR 0091). */
export interface OutsideChange<T extends Entry> {
  changed: readonly T[]
  gone: readonly string[]
}

/** Per Project: one changed here (`known` is what this tab last read or wrote) stays this tab's unless `mayChange`
 * refuses it; one removed here stays removed; one gone from storage is removed here too, even when changed here
 * after. Anything else takes the stored copy. */
export function takeInOutside<T extends Entry>(
  here: readonly T[],
  known: ReadonlyMap<string, T>,
  outside: OutsideChange<T>,
  mayChange: (id: string) => boolean = () => true,
): { library: T[]; known: Map<string, T> } {
  const gone = new Set(outside.gone)
  const stored = new Map(outside.changed.map((entry) => [entry.id, entry]))
  const hereIds = new Set(here.map((entry) => entry.id))
  const library: T[] = []
  for (const mine of here) {
    const theirs = stored.get(mine.id)
    if (gone.has(mine.id)) continue
    if (theirs === undefined) library.push(mine)
    else if (mine !== known.get(mine.id) && mayChange(mine.id)) library.push(mine)
    else library.push(theirs)
  }
  for (const theirs of outside.changed) {
    // A Project removed here stays removed (it is still `known`); one made elsewhere joins.
    if (!hereIds.has(theirs.id) && !known.has(theirs.id)) library.push(theirs)
  }
  const nextKnown = new Map(known)
  for (const id of gone) nextKnown.delete(id)
  for (const theirs of outside.changed) nextKnown.set(theirs.id, theirs)
  return { library, known: nextKnown }
}
