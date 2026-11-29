import { describe, expect, it } from 'vitest'
import { changeCanvasWeave, changeFrame } from './changeFrame'
import type { FrameId } from './grid'
import { withColors } from './canvas'
import { createProject } from './createProject'
import { mergeBlock } from './frameMerge'
import { beadsOfLayer, firstFrameId, framesOf, withLayer } from './layerRecord'
import type { Project } from './project'

const red = '#ff0000'
const blue = '#0000ff'

/** A Project with a Frame made on Canvas rows 2 to 5 and columns 2 to 5, a red Canvas bead hidden under it and one
 * clear of it, and a blue bead in the Frame's first cell. */
function framed(technique: 'loom' | 'peyote' = 'loom'): Project {
  const bare = createProject({ technique, beadId: 'toho-cube-1.5mm', name: 'Moth', size: { width: 4, height: 4, unit: 'beads' } })
  const canvas = withLayer(bare, 'canvas', {
    beads: withColors({}, [
      { row: 3, column: 3, color: red },
      { row: 40, column: 40, color: red },
    ]),
  })
  const made = changeFrame(withoutFrames(canvas), { make: { row: 2, column: 2, rows: 4, columns: 4 } }, 'f' as FrameId)
  if (made.kind !== 'changed') throw new Error('no Frame')
  return withLayer(made.project, firstFrameId(made.project), { beads: withColors({}, [{ row: 0, column: 0, color: blue }]) })
}

const withoutFrames = (project: Project): Project => ({ ...project, layers: [project.layers[0]] })

describe('Merge into Canvas (ticket 1283)', () => {
  it.each(['loom', 'peyote'] as const)('puts the %s Frame’s beads where it lay, in place of what it hid', (technique) => {
    const project = framed(technique)
    const merged = changeFrame(project, { merge: true }, firstFrameId(project))
    if (merged.kind !== 'changed') throw new Error('not merged')

    expect(framesOf(merged.project)).toHaveLength(0)
    expect(beadsOfLayer(merged.project, 'canvas')).toEqual({ 2: { 2: blue }, 40: { 40: red } })
  })

  it('is blocked while the Frame is woven in another Technique, and changes nothing', () => {
    const project = changeCanvasWeave(framed(), { technique: 'peyote', techniqueSettings: {} })

    expect(mergeBlock(project, firstFrameId(project))).toBe('weave')
    expect(changeFrame(project, { merge: true }, firstFrameId(project)).kind).toBe('unchanged')
  })

  it('is blocked while the Frame is turned another way than the Canvas', () => {
    const project = framed()
    const turned = { ...project, layers: [project.layers[0], { ...framesOf(project)[0]!, angle: 90 }] } as Project

    expect(mergeBlock(turned, firstFrameId(turned))).toBe('weave')
  })

  it('is open to a Frame woven and turned as the Canvas', () => {
    const project = framed()

    expect(mergeBlock(project, firstFrameId(project))).toBeUndefined()
  })
})
