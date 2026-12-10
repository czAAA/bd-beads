import { heldWeave, projectNameOf } from './layerRecord'
import type { Project } from './project'
import { inSavedOrder, isSealedRow, lastSaved } from './projectLibrary'
import type { SealedProject } from './sealedProject'
import { TECHNIQUES, type Technique } from './weave'

// How the library page orders and filters its Project rows (ticket 1315; ProjectsLibrary card).

type Row = Project | SealedProject

/** The orders of the Projects list: the last save first (the library's own order), the newest made first, the name A to Z,
 * the biggest first, by bytes as stored (ticket 1319). */
export const PROJECT_SORTS = ['edited', 'created', 'name', 'size'] as const
export type ProjectSort = (typeof PROJECT_SORTS)[number]
export const DEFAULT_PROJECT_SORT: ProjectSort = 'edited'

/** A row's name, a sealed Project's too. */
export const nameOf = (entry: Row) => (isSealedRow(entry) ? entry.name : projectNameOf(entry))

/** The rows in the order `sort` names (Size by `bytes`, each Project's stored size by id), turned around when `reversed`;
 * ties fall back to the last save, then to where they were, so it never shuffles. The open Project is not pinned. */
export function sortedRows<T extends Row>(rows: readonly T[], sort: ProjectSort, locale: string, bytes: ReadonlyMap<string, number>, reversed = false): T[] {
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' })
  const byKey: Record<ProjectSort, (a: T, b: T) => number> = {
    edited: () => 0,
    created: (a, b) => b.createdAt - a.createdAt,
    name: (a, b) => collator.compare(nameOf(a), nameOf(b)),
    size: (a, b) => (bytes.get(b.id) ?? 0) - (bytes.get(a.id) ?? 0),
  }
  const sorted = inSavedOrder([...rows]).sort((a, b) => byKey[sort](a, b) || lastSaved(b) - lastSaved(a))
  return reversed ? sorted.reverse() : sorted
}

/** A row's Technique: its Canvas's; a sealed Project is never decoded, so it has none. */
export const techniqueOfRow = (entry: Row): Technique | undefined => (isSealedRow(entry) ? undefined : heldWeave(entry, 'canvas').technique)

/** The Techniques the library holds, in the app's order. */
export function techniquesIn(rows: readonly Row[]): Technique[] {
  const held = new Set(rows.map(techniqueOfRow))
  return TECHNIQUES.filter((technique) => held.has(technique))
}
