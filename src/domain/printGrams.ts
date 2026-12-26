import type { Bead } from './beads'

/** For the note under the Total: "≈ 200 Delica 11/0 a gram". */
export function beadsPerGram(bead: Pick<Bead, 'beadsPerKg'>): number | undefined {
  return bead.beadsPerKg ? Math.round(bead.beadsPerKg / 1000) : undefined
}
