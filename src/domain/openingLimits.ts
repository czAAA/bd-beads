import type { BeadMap } from './canvas'
import { FILL_CAP } from './fill'

// Past these, a whole-map walk (the Piece count, the named-Piece index) or decoding the whole Project on open would
// freeze the page.

/** A Project with more beads across its layers never opens on its own at load, and is kept in its stored form until
 * it is picked; measured so an open stays under one second at 4× slowdown. */
export const SIZE_GATE_BEADS = 2_000_000

/** For a picked file's Projects together: a few KB of runs can name billions, and decoding those crashes the tab.
 * Over the largest Project known (31.8 million beads), which has to open from its own export; 40 million took 2 GB
 * of heap at worst, under a tab's 4 GB. */
export const FILE_BEAD_CAP = 40_000_000

/** Past it a layer's Pieces are walked only in idle time, never on open or in a press. @internal Tests size their
 * layers just over it. */
export const PIECE_WALK_LIMIT = FILL_CAP

export function overSizeGate(beads: number): boolean {
  return beads > SIZE_GATE_BEADS
}

/** All counted, or at least this many (the count stopped there). */
interface Count {
  beads: number
  exact: boolean
}

const counts = new WeakMap<BeadMap, Count>()
/** An edit's next set shares every row it did not touch, so its count is carried from this one by the changed rows
 * alone (as `beadBounds` grows its box, ADR 0080). */
let lastCounted: { beads: BeadMap; count: Count } | undefined

/** Past this many changed rows a set is counted afresh. */
const MOST_ROWS_TO_CARRY = 64

function counted(beads: BeadMap, limit: number): Count {
  const known = counts.get(beads)
  if (known && (known.exact || known.beads > limit)) {
    lastCounted = { beads, count: known }
    return known
  }
  const carried = lastCounted && carriedCount(lastCounted.beads, lastCounted.count, beads)
  const count = carried && (carried.exact || carried.beads > limit) ? carried : countUpTo(beads, limit)
  counts.set(beads, count)
  lastCounted = { beads, count }
  return count
}

/** Reads only the rows the two do not share. */
function carriedCount(was: BeadMap, count: Count, now: BeadMap): Count | undefined {
  if (was === now) return undefined
  const changed: string[] = []
  for (const key of new Set([...Object.keys(was), ...Object.keys(now)])) {
    if (was[Number(key)] === now[Number(key)]) continue
    changed.push(key)
    if (changed.length > MOST_ROWS_TO_CARRY) return undefined
  }
  let beads = count.beads
  for (const key of changed) {
    const [before, after] = [was[Number(key)], now[Number(key)]]
    beads += (after ? Object.keys(after).length : 0) - (before ? Object.keys(before).length : 0)
  }
  return { beads, exact: count.exact }
}

/** Stops once past `limit`. */
function countUpTo(beads: BeadMap, limit: number): Count {
  let total = 0
  for (const row in beads) {
    total += Object.keys(beads[row]!).length
    if (total > limit) return { beads: total, exact: false }
  }
  return { beads: total, exact: true }
}

/** Stops counting once past `limit`, so a huge layer costs a few rows; the answer is kept per set of beads, and an
 * edit's set is counted from the last by the rows it changed. */
export function beadsOver(beads: BeadMap, limit: number): boolean {
  return counted(beads, limit).beads > limit
}

export function beadTotal(beads: BeadMap): number {
  return counted(beads, Infinity).beads
}

/** Decoding knows it from the stored runs, so the first edit after is counted from it too. */
export function knownBeadCount(beads: BeadMap, count: number): void {
  const known = { beads: count, exact: true }
  counts.set(beads, known)
  lastCounted = { beads, count: known }
}

export function tooManyToWalk(beads: BeadMap): boolean {
  return beadsOver(beads, PIECE_WALK_LIMIT)
}
