// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createProject } from './createProject'
import { sortedRows, techniquesIn } from './projectSort'
import type { SealedProject } from './sealedProject'

const make = (name: string, technique: 'loom' | 'peyote', at: number) => ({
  ...createProject({ technique, beadId: 'toho-cube-1.5mm', name, size: { width: 4, height: 4, unit: 'beads' } }),
  createdAt: at,
  updatedAt: at,
  savedAt: undefined,
})
const sealed = (name: string, beads: number, at: number): SealedProject => ({ id: name, name, createdAt: at, updatedAt: at, layerBeads: [beads], beads, stored: '{}' })

describe('sortedRows (ticket 1315)', () => {
  const moth = make('Moth', 'loom', 3)
  const fern = make('fern 10', 'peyote', 1)
  const owl = make('fern 2', 'loom', 2)
  const rows = [moth, fern, owl]

  it('puts the last saved first by default, sealed Projects among the rest', () => {
    const old = sealed('Old', 5, 0)
    const newest = sealed('Newest', 5, 9)
    expect(sortedRows([moth, old, newest, fern], 'edited', 'en', new Map()).map((row) => row.id === 'Old' || row.id === 'Newest' ? row.id : 'p')).toEqual(['Newest', 'p', 'p', 'Old'])
  })

  it('sorts by creation, newest first', () => {
    expect(sortedRows(rows, 'created', 'en', new Map()).map((row) => row.createdAt)).toEqual([3, 2, 1])
  })

  it('sorts by name, numbers by value', () => {
    expect(sortedRows(rows, 'name', 'en', new Map()).map((row) => row.layers[0].name)).toEqual(['fern 2', 'fern 10', 'Moth'])
  })

  it('sorts by stored size, the most bytes first, a sealed Project among the rest (ticket 1319)', () => {
    const huge = sealed('Huge', 1, 0)
    const bytes = new Map([[huge.id, 900], [moth.id, 500], [fern.id, 100]])
    expect(sortedRows([...rows, huge], 'size', 'en', bytes).map((row) => row.id)).toEqual([huge.id, moth.id, fern.id, owl.id])
  })

  it('lists the Techniques held, in the app order, none for a sealed Project', () => {
    expect(techniquesIn([fern, sealed('S', 1, 0), moth])).toEqual(['loom', 'peyote'])
  })

  it('turns an order around when reversed (ticket 1349)', () => {
    const rows = [fern, moth]
    expect(sortedRows(rows, 'name', 'en', new Map(), true)).toEqual(sortedRows(rows, 'name', 'en', new Map()).reverse())
  })
})
