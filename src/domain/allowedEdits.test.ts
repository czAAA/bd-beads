import { frameIdIn, FRAME_ID } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { withColors, type BeadChange } from './canvas'
import { keepAllowedEdits } from './allowedEdits'
import { createProject } from './createProject'
import { MARGIN } from './margin'
import type { Project } from './project'
import { countingBeads } from '../testUtils/countingBeads'
import { paintAt } from '../testUtils/layers'
import { beadsOfLayer, frameOf, withLayer } from './layerRecord'
import { frameGeometryOf } from './layers'
import { withLayers } from '../testUtils/layerFields'
import { placeOf } from '../testUtils/placeOf'
import { sheetAt } from '../testUtils/sheetAt'

const open = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm' })
const R = '#e63746'

/** A block of beads, `rows` by `columns`, from `row`, `column`. */
function block(row: number, column: number, rows: number, columns: number): BeadChange[] {
  return Array.from({ length: rows * columns }, (_, i) => ({ row: row + Math.floor(i / columns), column: column + (i % columns), color: R }))
}

/** One stroke step: the bead painted at `position` and kept or refused by the rules, as Edit does it. */
const step = (project: Project, row: number, column: number, color: string | null = R) => keepAllowedEdits(project, paintAt(project, [{ row, column }], color))

describe('what a drawing edit may leave', () => {
  it('does nothing with no Frame', () => {
    const painted = withLayers(open, { beads: withColors(beadsOfLayer(open, 'canvas'), [{ row: 1, column: 1, color: '#ff0000' }]) })
    expect(beadsOfLayer(keepAllowedEdits(open, painted), 'canvas')).toEqual(beadsOfLayer(painted, 'canvas'))
  })

  it('takes back a bead painted where a Custom frame\'s layout has no position (ticket 0592), and reads no bead of a Frame without a shape (ticket 0677)', () => {
    const framed = createProject({ technique: 'peyote', beadId: 'toho-cube-1.5mm', size: { width: 12, height: 10, unit: 'beads' } })
    const custom = withLayers(framed, { frame: { ...frameOf(framed)!, shape: 'triangle', settings: { rounds: 4 } } })
    const geometry = frameGeometryOf(custom, frameIdIn(custom))
    const { rows, columns } = frameOf(custom)!
    const inRect = Array.from({ length: rows * columns }, (_, i) => ({ row: Math.floor(i / columns), column: i % columns }))
    const missing = inRect.find((position) => !geometry.hasPosition(position))!
    const held = geometry.positions()[0]!
    expect(missing).toBeDefined()
    const painted = withLayer(custom, FRAME_ID, { beads: withColors(beadsOfLayer(custom, frameIdIn(custom))!, [{ ...missing, color: R }, { ...held, color: R }]) })
    expect(beadsOfLayer(keepAllowedEdits(custom, painted), frameIdIn(keepAllowedEdits(custom, painted)))).toEqual(withColors({}, [{ ...held, color: R }]))

    const counting = countingBeads(withColors({}, block(0, 0, 3, 3)))
    const plain = withLayers(framed, { frame: { ...frameOf(framed)!, beads: counting.beads } })
    const edited = withLayer(plain, FRAME_ID, { beads: withColors(counting.beads, [{ row: 5, column: 5, color: R }]) })
    counting.reset()
    expect(keepAllowedEdits(plain, edited)).toBe(edited)
    expect(counting.reads.beads).toBe(0)
  })
})

// Ticket 0674: the work an edit does grows with what it changed, not with the Canvas, so a stroke keeps up however big
// the drawing is. Counted, not timed.
describe('the work a stroke step does', () => {
  /** A 300 × 300 Frame full of beads and a Canvas of 100 × 100 beads clear of its margin, each behind a counter. */
  function bigFramed() {
    const created = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 300, height: 300, unit: 'beads' } })
    // Frame cells are named by its own rows and columns, which lie over the Canvas positions from (0, 0).
    const frame = { ...frameOf(created)!, ...placeOf(created) }
    const inFrame = countingBeads(withColors({}, block(0, 0, 300, 300)))
    const onCanvas = countingBeads(withColors({}, block(frame.row, frame.column + 300 + MARGIN + 10, 100, 100)))
    const project: Project = withLayers(created, { beads: onCanvas.beads, frame: sheetAt(created, 0, 0, { beads: inFrame.beads }) })
    return { project, frame, inFrame: inFrame.reads, onCanvas: onCanvas.reads }
  }

  it('in the Frame reads only the Frame rows it changed, and no Canvas row', () => {
    const { project, frame, inFrame, onCanvas } = bigFramed()

    const painted = step(project, frame.row + 5, frame.column + 7, '#00ff00')

    expect(frameOf(painted)!.beads[5]?.[7]).toBe('#00ff00')
    expect([...inFrame.rows]).toEqual([5])
    expect(onCanvas.rows.size).toBe(0)
  })

  it('on the Canvas by the margin reads only the Canvas rows it changed, and no Frame row', () => {
    const { project, frame, inFrame, onCanvas } = bigFramed()
    const right = frame.column + frame.columns + MARGIN

    const painted = step(project, frame.row + 5, right)
    // In the margin the bead is refused, and still only its own row is read.
    const refused = step(painted, frame.row + 6, right - 1)

    expect(beadsOfLayer(painted, 'canvas')[frame.row + 5]?.[right]).toBe(R)
    expect(refused).toBe(painted)
    expect([...onCanvas.rows].sort((a, b) => a - b)).toEqual([frame.row + 5, frame.row + 6])
    expect(inFrame.rows.size).toBe(0)
  })
})
