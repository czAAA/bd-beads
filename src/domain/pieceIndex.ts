import { changedRows, type BeadMap } from './canvas'
import type { GridPosition } from './grid'
import { numericKey, touching } from './pieces'
import type { Weave } from './weave'

// What an edit did to which Pieces there are, read from the beads it changed alone (ADR 0080), so the Piece areas are
// followed through an edit without walking the Canvas.

/** What an edit did to where beads are: the positions it filled and the ones it emptied. A new color on a bead is in
 * neither, as it moves no Piece. */
export interface BeadPresence {
  added: GridPosition[]
  removed: GridPosition[]
}

/** The positions an edit filled and emptied, read from the rows it changed alone, in no order: a Fill's new colors
 * cost one lookup each (ticket 0731). */
export function presenceChanges(before: BeadMap, after: BeadMap): BeadPresence {
  const added: GridPosition[] = []
  const removed: GridPosition[] = []
  for (const row of changedRows(before, after)) {
    const [was, now] = [before[row] ?? {}, after[row] ?? {}]
    let kept = 0
    for (const key of Object.keys(now)) {
      if (was[Number(key)] === undefined) added.push({ row, column: Number(key) })
      else kept += 1
    }
    // Every bead of the row before still there is one of `kept`, so a row that lost none is not read again.
    if (kept === Object.keys(was).length) continue
    for (const key of Object.keys(was)) if (now[Number(key)] === undefined) removed.push({ row, column: Number(key) })
  }
  return { added, removed }
}

/** How many beads the search that a Piece stays whole looks at before it gives up: a few, and more for each bead
 * left round the emptied ones, so a stroke step's run of them is still followed round. */
const SEARCH_BEADS = 256
const SEARCH_BEADS_PER_NEIGHBOUR = 64

/** Whether emptying `removed` leaves every Piece it touched in one piece: the beads round each run of emptied beads
 * still reach each other in `after`, found by a search that gives up (and says no) past a few beads per neighbour. */
export function piecesStayWhole(after: BeadMap, weave: Weave, removed: GridPosition[]): boolean {
  const keys = new Set(removed.map(numericKey))
  const done = new Set<number>()
  for (const start of removed) {
    if (done.has(numericKey(start))) continue
    // The run of emptied beads that touch each other, and the beads left round it.
    const run = [start]
    const seeds = new Map<number, GridPosition>()
    done.add(numericKey(start))
    for (let i = 0; i < run.length; i += 1) {
      for (const next of touching(weave, run[i])) {
        const key = numericKey(next)
        if (keys.has(key) && !done.has(key)) {
          done.add(key)
          run.push(next)
        } else if (after[next.row]?.[next.column] !== undefined) {
          seeds.set(key, next)
        }
      }
    }
    if (!reachEachOther(after, weave, [...seeds.values()], SEARCH_BEADS + SEARCH_BEADS_PER_NEIGHBOUR * seeds.size)) return false
  }
  return true
}

function reachEachOther(beads: BeadMap, weave: Weave, seeds: GridPosition[], budget: number): boolean {
  if (seeds.length <= 1) return true
  const targets = new Set(seeds.slice(1).map(numericKey))
  const seen = new Set([numericKey(seeds[0])])
  const queue = [seeds[0]]
  for (let i = 0; i < queue.length && i < budget; i += 1) {
    for (const next of touching(weave, queue[i])) {
      const key = numericKey(next)
      if (seen.has(key) || beads[next.row]?.[next.column] === undefined) continue
      seen.add(key)
      if (targets.delete(key) && targets.size === 0) return true
      queue.push(next)
    }
  }
  return false
}
