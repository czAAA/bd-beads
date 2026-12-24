import { describe, expect, it } from 'vitest'
import { changeCanvasWeave, changeFrame } from './changeFrame'
import type { FrameId } from './grid'
import { withColors } from './canvas'
import { createProject } from './createProject'
import { mergeBlock, removeFrameDefault } from './frameMerge'
import { beadsOfLayer, firstFrameId, framesOf, withLayer } from './layerRecord'
import type { Project } from './project'
import { moveToRow } from './rowProgress'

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

  it('is blocked for a shaped Frame', () => {
    const project = framed()
    const shaped = { ...project, layers: [project.layers[0], { ...framesOf(project)[0]!, shape: 'triangle' }] } as Project

    expect(mergeBlock(shaped, firstFrameId(shaped))).toBe('shape')
  })

  it('leaves the Folded beads behind', () => {
    const project = framed()
    const frame = { ...framesOf(project)[0]!, folded: { 9: { 9: '#00ff00' } } }
    const folded = { ...project, layers: [project.layers[0], frame] } as Project
    const merged = changeFrame(folded, { merge: true }, firstFrameId(folded))
    if (merged.kind !== 'changed') throw new Error('not merged')

    expect(JSON.stringify(beadsOfLayer(merged.project, 'canvas'))).not.toContain('#00ff00')
  })

  it('merges a Frame with rows marked done: its passes go with it, as Remove Frame does', () => {
    const project = framed()
    const woven = moveToRow(project, 1, firstFrameId(project))
    const merged = changeFrame(woven, { merge: true }, firstFrameId(woven))
    if (merged.kind !== 'changed') throw new Error(`not merged: ${merged.kind}`)

    expect(framesOf(merged.project)).toHaveLength(0)
    expect(beadsOfLayer(merged.project, 'canvas')).toEqual({ 2: { 2: blue }, 40: { 40: red } })
  })

  it('is open to a Frame woven and turned as the Canvas', () => {
    const project = framed()

    expect(mergeBlock(project, firstFrameId(project))).toBeUndefined()
  })
})

describe('What Remove Frame starts on (ticket 1475)', () => {
  const withFrameChange = (change: object) => {
    const project = framed()
    return { ...project, layers: [project.layers[0], { ...framesOf(project)[0]!, ...change }] } as Project
  }
  const other = createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', name: 'Owl', size: { width: 4, height: 4, unit: 'beads' } }).layers[0]

  it.each([
    ['merge', 'woven, beaded and turned as the Canvas', framed()],
    ['remove', 'woven in another Technique', changeCanvasWeave(framed(), { technique: 'peyote', techniqueSettings: {} })],
    ['remove', 'in another Bead', withFrameChange({ beadId: other.beadId, bead: other.bead })],
    ['remove', 'turned another way', withFrameChange({ angle: 90 })],
    ['remove', 'leaning a little', withFrameChange({ angle: 10 })],
    ['remove', 'shaped', withFrameChange({ shape: 'triangle' })],
  ])('is %s for a Frame %s', (answer, _name, project) => {
    expect(removeFrameDefault(project, firstFrameId(project))).toBe(answer)
  })
})
