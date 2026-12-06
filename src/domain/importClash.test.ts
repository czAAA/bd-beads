import { describe, expect, it } from 'vitest'
import { createProject } from './createProject'
import { classifyImport, clashSide, defaultChoice, isNewer } from './importClash'
import type { Project } from './project'
import type { SealedProject } from './sealedProject'
import { withProjectName } from './projectName'
import { paintAt } from '../testUtils/layers'

const make = (name: string, updatedAt = 1000): Project => ({
  ...createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name, size: { width: 3, height: 3, unit: 'beads' } }),
  updatedAt,
})

describe('classifyImport (ticket 1308, ADR 0105)', () => {
  it('lets in a Project the library does not hold', () => {
    const incoming = make('Fox')
    expect(classifyImport([incoming], [make('Owl')])).toEqual({ fresh: [incoming], identical: [], clashes: [] })
  })

  it('takes the same id and the same updatedAt for the very same Project, whatever the name', () => {
    const mine = make('Fox', 1000)
    const incoming = withProjectName(mine, 'Renamed')
    expect(classifyImport([incoming], [mine])).toMatchObject({ fresh: [], identical: [incoming], clashes: [] })
  })

  it('makes a clash of a renamed Project that was edited on either side', () => {
    const mine = make('Fox', 1000)
    for (const updatedAt of [500, 2000]) {
      const incoming = withProjectName({ ...mine, updatedAt }, 'Renamed')
      const { clashes } = classifyImport([incoming], [mine])
      expect(clashes).toHaveLength(1)
      expect(clashes[0]!.mine.name).toBe('Fox')
      expect(clashes[0]!.theirs.name).toBe('Renamed')
    }
  })

  it('never matches by name: two Projects of one name and different ids do not clash', () => {
    expect(classifyImport([make('Fox')], [make('Fox')]).fresh).toHaveLength(1)
  })

  it('reads a sealed Project by its summary', () => {
    const incoming = make('Fox', 2000)
    const sealed = { id: incoming.id, name: 'Fox', updatedAt: 1000, beads: 42, stored: '{}' } as SealedProject
    expect(classifyImport([incoming], [sealed]).clashes[0]!.mine).toEqual({ name: 'Fox', updatedAt: 1000, beads: 42 })
  })

  it('counts beads across the layers of a decoded Project', () => {
    const painted = paintAt(make('Fox'), [{ row: 0, column: 0 }, { row: 0, column: 1 }], '#e63746')
    expect(clashSide(painted).beads).toBe(2)
  })

  it('starts on Replace where the incoming Project is newer, else on Keep current', () => {
    const mine = make('Fox', 1000)
    const pick = (updatedAt: number) => defaultChoice(classifyImport([{ ...mine, updatedAt }], [mine]).clashes[0]!)
    expect(pick(2000)).toBe('replace')
    expect(pick(500)).toBe('keep')
    expect(isNewer({ name: '', updatedAt: 2, beads: 0 }, { name: '', updatedAt: 1, beads: 0 })).toBe(true)
  })
})
