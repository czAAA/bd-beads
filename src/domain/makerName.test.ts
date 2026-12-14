import { describe, expect, it } from 'vitest'
import { MAX_MAKER_NAME, normalizeMakerName, withDefaultMakerName, withMakerName } from './makerName'
import { createProject } from './createProject'

describe('normalizeMakerName', () => {
  it('trims and caps at the field length', () => {
    expect(normalizeMakerName('  Maria ')).toBe('Maria')
    expect(normalizeMakerName('x'.repeat(60))).toBe('x'.repeat(MAX_MAKER_NAME))
  })
})

describe('withMakerName', () => {
  const project = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Fox', size: { width: 3, height: 3, unit: 'beads' } })

  it('sets the normalized name, and an empty one takes it off', () => {
    const named = withMakerName(project, '  Ada ')
    expect(named.makerName).toBe('Ada')
    expect('makerName' in withMakerName(named, '  ')).toBe(false)
  })
})

describe('withDefaultMakerName', () => {
  const project = createProject({ technique: 'loom', beadId: 'miyuki/delica/11-0' })

  it('names a Project that has no name of its own', () => {
    expect(withDefaultMakerName(project, ' Ada ').makerName).toBe('Ada')
  })

  it("keeps a Project's own name, and does nothing for an empty default", () => {
    const named = withMakerName(project, 'Bo')
    expect(withDefaultMakerName(named, 'Ada')).toBe(named)
    expect(withDefaultMakerName(project, ' ')).toBe(project)
  })
})
