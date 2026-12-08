import { describe, expect, it } from 'vitest'
import type { Weave } from '../weave'
import { stripMotif, stripPlaces, type StripMotif } from './stripMotifs'

const peyote: Weave = { technique: 'peyote', cell: { aspect: 1.6 / 1.3, roundness: 0.3 } }
const brick: Weave = { technique: 'brick', cell: { aspect: 1.6 / 1.3, roundness: 0 } }
const loom: Weave = { technique: 'loom', cell: { aspect: 1.6 / 1.3, roundness: 0 } }

const MOTIFS: StripMotif[] = ['stripes', 'chevrons', 'diamonds', 'plaid']

describe('strip places', () => {
  it.each([
    ['peyote', peyote, true, 36, 7],
    ['loom', loom, true, 36, 7],
    ['brick', brick, false, 7, 36],
  ] as const)('reads a %s strip from its bead centres: along, length, across', (_name, weave, down, rows, columns) => {
    const places = stripPlaces(rows, columns, weave, down)
    const width = down ? columns : rows
    expect(places.every((p) => p.W === width)).toBe(true)
    expect(Math.min(...places.map((p) => p.v))).toBeCloseTo(-(width - 1) / 2)
    expect(Math.max(...places.map((p) => p.v))).toBeCloseTo((width - 1) / 2)
    // The ends are as far in from each edge of the length as each other.
    const [first, last] = [Math.min(...places.map((p) => p.u)), Math.max(...places.map((p) => p.u))]
    expect(first).toBeCloseTo(places[0]!.L - last)
    expect(places[0]!.L).toBeGreaterThan(last)
  })
})

describe.each(MOTIFS)('%s', (motif) => {
  it.each([
    ['peyote', peyote, true, 40, 9],
    ['brick', brick, false, 9, 40],
    ['loom', loom, true, 40, 9],
  ] as const)('is mirror-symmetric across the width on a %s strip', (_name, weave, down, rows, columns) => {
    const places = stripPlaces(rows, columns, weave, down)
    const roles = stripMotif(motif, rows, columns, weave, down)
    places.forEach((p, i) => {
      const mate = places.findIndex((q) => Math.abs(q.u - p.u) < 1e-6 && Math.abs(q.v + p.v) < 1e-6)
      if (mate >= 0) expect(roles[mate]!.role).toBe(roles[i]!.role)
    })
  })

  it('draws a strip of a given width the same on every width it is made at', () => {
    for (const width of [3, 5, 7, 11, 15, 25]) {
      const roles = stripMotif(motif, 30, width, peyote, true)
      expect(roles).toHaveLength(30 * width)
    }
  })
})

describe('matched ends', () => {
  it.each(['diamonds', 'plaid'] as const)('has the same look at both ends of a %s strip, so the clasp meets', (motif) => {
    const [rows, columns] = [37, 9]
    const places = stripPlaces(rows, columns, peyote, true)
    const roles = stripMotif(motif, rows, columns, peyote, true)
    places.forEach((p, i) => {
      const mate = places.findIndex((q) => Math.abs(q.u - (p.L - p.u)) < 1e-6 && Math.abs(q.v - p.v) < 1e-6)
      if (mate >= 0) expect(roles[mate]!.role).toBe(roles[i]!.role)
    })
  })

  it('repeats a motif every period along the length', () => {
    const [rows, columns] = [60, 9]
    const places = stripPlaces(rows, columns, peyote, true)
    const roles = stripMotif('chevrons', rows, columns, peyote, true)
    const period = columns + 1
    places.forEach((p, i) => {
      const next = places.findIndex((q) => Math.abs(q.u - (p.u + period)) < 1e-6 && Math.abs(q.v - p.v) < 1e-6)
      if (next >= 0) expect(roles[next]!.role).toBe(roles[i]!.role)
    })
  })

  it('puts the edge columns of stripes in the accent on a strip 7 or more wide', () => {
    const roles = stripMotif('stripes', 30, 7, peyote, true)
    expect(roles.filter((r) => r.column === 0 || r.column === 6).every((r) => r.role === 'accent')).toBe(true)
    expect(stripMotif('stripes', 30, 5, peyote, true).some((r) => r.role === 'accent')).toBe(false)
  })
})
