import { changedRows, sameFrame, type BeadMap } from './canvas'
import type { Layer } from './grid'
import { beadIdOfLayer, frameById, frameIdOf, framesOf, heldWeave, layerOf, type Layered } from './layerRecord'
import { sameWeave } from './layerWeave'

/** Kept on the device beside the library entry, never in the Project or its file. */
export interface SinceFile {
  beads: number
  /** Absent when it never was saved on this device. */
  lastFileAt?: number
  /** Absent in records older builds wrote. */
  fileName?: string
}

const DAY_MS = 24 * 60 * 60 * 1000

export const SAVE_THRESHOLD = 150
/** Storage pressure can't clear a persisted library, so the ring waits twice as long. */
const PERSISTED_THRESHOLD = 300
const LABEL_EVERY = 100
/** @internal Tests date files by it. */
export const STALE_FILE_MS = 7 * DAY_MS

/** Rows both share by reference cost nothing (ADR 0036). */
function changedPositions(before: BeadMap, after: BeadMap): number {
  let count = 0
  for (const row of changedRows(before, after)) {
    const [was, now] = [before[row] ?? {}, after[row] ?? {}]
    for (const key in now) if (was[Number(key)] !== now[Number(key)]) count += 1
    for (const key in was) if (now[Number(key)] === undefined) count += 1
  }
  return count
}

/** The same Technique, Bead and Frame place: moving or turning a Frame is no drawing. */
function comparable(before: Layered, after: Layered, layer: Layer): boolean {
  const [was, now] = [layerOf(before, layer), layerOf(after, layer)]
  if (!was || !now || beadIdOfLayer(before, layer) !== beadIdOfLayer(after, layer)) return false
  if (!sameWeave(heldWeave(before, layer)!, heldWeave(after, layer)!)) return false
  if (layer === 'canvas') return true
  const [x, y] = [frameById(before, layer)!, frameById(after, layer)!]
  return sameFrame(x, y) && x.quarterTurns === y.quarterTurns
}

/** Symmetric, so Undo takes off and Redo puts back the same number. */
export function changedBeadCount(before: Layered, after: Layered): number {
  const frames = new Set([...framesOf(before), ...framesOf(after)].map(frameIdOf))
  return (['canvas', ...frames] as const).reduce(
    (count, layer) => count + (comparable(before, after, layer) ? changedPositions(layerOf(before, layer)!.beads, layerOf(after, layer)!.beads) : 0),
    0,
  )
}

/** A Project file of these Projects reached the device: their counts start again. */
export function withFilesSaved(records: Readonly<Record<string, SinceFile>>, projectIds: readonly string[], fileName: string, at: number): Record<string, SinceFile> {
  return { ...records, ...Object.fromEntries(projectIds.map((id) => [id, { beads: 0, lastFileAt: at, fileName }])) }
}

/** Never below 0. */
export function countedBeads(since: SinceFile, delta: number): SinceFile {
  return { ...since, beads: Math.max(0, since.beads + delta) }
}

export function saveThreshold(persisted: boolean): number {
  return persisted ? PERSISTED_THRESHOLD : SAVE_THRESHOLD
}

/** -1 below the threshold, 0 from it, then 1 more every {@link LABEL_EVERY} beads. The label opens when the step
 * goes up. */
export function labelStep(beads: number, threshold: number): number {
  return beads < threshold ? -1 : Math.floor((beads - threshold) / LABEL_EVERY)
}

/** Whether a Project opening with this count and last file (or creation) time should open the label once: at the
 * threshold or above and 7 days or more behind. */
export function staleOnOpen(since: SinceFile, createdAt: number, threshold: number, now: number): boolean {
  return since.beads >= threshold && now - (since.lastFileAt ?? createdAt) >= STALE_FILE_MS
}


/** For `Intl.RelativeTimeFormat` with `numeric: "auto"`: whole calendar units. */
export function lastFileAgo(then: number, now: number): { value: number; unit: 'day' | 'week' | 'month' | 'year' } {
  const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0)
  const days = Math.round((midnight(now) - midnight(then)) / DAY_MS)
  if (days < 7) return { value: days === 0 ? 0 : -days, unit: 'day' }
  if (days < 30) return { value: -Math.floor(days / 7), unit: 'week' }
  if (days < 365) return { value: -Math.floor(days / 30), unit: 'month' }
  return { value: -Math.floor(days / 365), unit: 'year' }
}
