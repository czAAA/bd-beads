// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { changeFrame } from './changeFrame'
import { withColors, type Rect } from './canvas'
import { createProject } from './createProject'
import { frameWithEdgeStep } from './frame'
import type { FrameId } from './grid'
import { beadsOfLayer, firstFrameId, frameOf, heldWeave, withLayer } from './layerRecord'
import { layerWeave } from './layerWeave'
import type { Project } from './project'
import { decodeProject, encodeProject } from './projectEncoding'
import { rowsOrder } from './rowOrder'
import { normalizeProject } from './storedProject'
import { withWeave } from './weaveSwitch'
import { rowOffset } from './weave'

// A Frame starts on the row (brick stitch) or column (peyote) picked and holds which line of the stagger that is (ticket 1403).

const RED = '#ff0000'
const REF = 'f' as FrameId

function canvasOf(technique: 'brick' | 'peyote', settings = {}): Project {
  const bare = createProject({ technique, beadId: 'toho-cube-1.5mm', name: 'Moth', size: { width: 8, height: 8, unit: 'beads' } })
  return withLayer({ ...bare, layers: [bare.layers[0]] } as Project, 'canvas', { ...(Object.keys(settings).length ? { weave: { technique, techniqueSettings: settings } } : {}), beads: withColors({}, [{ row: 3, column: 4, color: RED }]) })
}

function framed(project: Project, rectangle: { row: number; column: number; rows: number; columns: number }): Project {
  const made = changeFrame(project, { make: rectangle }, REF)
  if (made.kind !== 'changed') throw new Error('no Frame')
  return made.project
}

describe('a Frame made on a shifted line (ticket 1403)', () => {
  it('has exactly the rows picked on brick stitch, its first row shifted as the Canvas row it came from, with its bead where it was', () => {
    const project = framed(canvasOf('brick'), { row: 3, column: 2, rows: 4, columns: 5 })
    const frame = frameOf(project)!
    expect([frame.rows, frame.columns, frame.staggerStart]).toEqual([4, 5, 1])
    const canvas = heldWeave(project, 'canvas')
    const own = layerWeave(project, firstFrameId(project))
    for (let row = 0; row < 4; row += 1) expect(rowOffset(own, row, 1)).toBe(rowOffset(canvas, row + 3, 1))
    expect(beadsOfLayer(project, firstFrameId(project))).toEqual({ 0: { 2: RED } })
  })

  it('has exactly the columns picked on peyote, with no empty column on the left', () => {
    const project = framed(canvasOf('peyote'), { row: 2, column: 3, rows: 4, columns: 4 })
    const frame = frameOf(project)!
    expect([frame.rows, frame.columns, frame.staggerStart]).toEqual([4, 4, 1])
  })

  it('holds no start on an unshifted line', () => {
    expect(frameOf(framed(canvasOf('brick'), { row: 4, column: 0, rows: 3, columns: 3 }))!.staggerStart).toBeUndefined()
  })

  it('moves its top edge a row at a time, the beads keeping their stagger', () => {
    const project = framed(canvasOf('brick'), { row: 3, column: 2, rows: 4, columns: 5 })
    const frame = frameOf(project)!
    const grown = changeFrame(project, { set: frameWithEdgeStep(layerWeave(project, REF), frame, 'top', 1) as Rect }, REF)
    if (grown.kind !== 'changed') throw new Error('not grown')
    const after = frameOf(grown.project)!
    expect([after.rows, after.staggerStart]).toEqual([5, undefined])
    expect(beadsOfLayer(grown.project, REF)).toEqual({ 1: { 2: RED } })
    // The row above is on 2: unshifted, and its row 1 is the row 3 as before.
    const [before, now] = [layerWeave(project, REF), layerWeave(grown.project, REF)]
    expect(rowOffset(now, 1, 1)).toBe(rowOffset(before, 0, 1))
    const trimmed = changeFrame(grown.project, { set: frameWithEdgeStep(now, after, 'top', -1) as Rect }, REF)
    if (trimmed.kind !== 'changed') throw new Error('not trimmed')
    expect(frameOf(trimmed.project)!.staggerStart).toBe(1)
  })

  it('starts on a stitch of 2 rows with a Drop of 2, its start the line of the cycle that is', () => {
    const project = framed(canvasOf('brick', { brickDrop: 2 }), { row: 6, column: 0, rows: 6, columns: 3 })
    expect(frameOf(project)).toMatchObject({ rows: 6, staggerStart: 2 })
  })

  it('is read back from a saved file, and a file without a start opens as before', () => {
    const project = framed(canvasOf('brick'), { row: 3, column: 2, rows: 4, columns: 5 })
    const reopened = normalizeProject(decodeProject(JSON.parse(JSON.stringify(encodeProject(project)))))
    expect(frameOf(reopened)!.staggerStart).toBe(1)
    const plain = framed(canvasOf('brick'), { row: 4, column: 2, rows: 4, columns: 5 })
    expect(JSON.stringify(encodeProject(plain))).not.toContain('staggerStart')
  })

  it('keeps its start across a change of Drop as a whole stitch, and drops it for another Technique', () => {
    const project = framed(canvasOf('brick', { brickDrop: 2 }), { row: 6, column: 2, rows: 4, columns: 5 })
    expect(frameOf(project)!.staggerStart).toBe(2)
    expect(frameOf(withWeave(project, REF, { techniqueSettings: { brickDrop: 1 } }))!.staggerStart).toBeUndefined()
    expect(frameOf(withWeave(project, REF, { techniqueSettings: { brickDrop: 3 } }))!.staggerStart).toBeUndefined()
    expect(frameOf(withWeave(framed(canvasOf('brick'), { row: 3, column: 2, rows: 4, columns: 5 }), REF, { techniqueSettings: { brickDrop: 2 } }))!.staggerStart).toBeUndefined()
    expect(frameOf(withWeave(project, REF, { technique: 'peyote' }))!.staggerStart).toBeUndefined()
  })

  it('weaves its passes from its shifted first row', () => {
    const own = layerWeave(framed(canvasOf('brick', { brickDrop: 2 }), { row: 2, column: 0, rows: 6, columns: 3 }), REF)
    const plain = rowsOrder({ ...own, rows: 6, columns: 3 })
    expect(plain.count).toBe(3)
    const shifted = rowsOrder({ ...own, staggerStart: 1, rows: 6, columns: 3 })
    expect(shifted.count).toBe(4)
  })

  it('merges back onto the Canvas where it came from, beads in their stagger', () => {
    const project = framed(canvasOf('brick'), { row: 3, column: 2, rows: 4, columns: 5 })
    const merged = changeFrame(project, { merge: true }, REF)
    if (merged.kind !== 'changed') throw new Error('not merged')
    expect(beadsOfLayer(merged.project, 'canvas')).toEqual({ 3: { 4: RED } })
  })
})
