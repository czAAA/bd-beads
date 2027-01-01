import { frameIdIn, FRAME_ID } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { colorAt, withColors, type Rect } from './canvas'
import { keepAllowedEdits } from './allowedEdits'
import { beadsShown, coverOf, inMargin, MARGIN, MARGIN_TOP, mayPlace, selectionAllowed, trimToAllowed, withMargin } from './margin'
import { createProject } from './createProject'
import { withFrameCentre } from './framePlacement'
import type { GridPosition } from './grid'
import type { Project } from './project'
import { beadsOfLayer, withLayer } from './layerRecord'
import { withLayers } from '../testUtils/layerFields'
import { withFrame } from '../testUtils/withFrame'
import { scaledBead } from '../testUtils/squareBead'
import { findBead } from './beads'

const frame: Rect = { row: 10, column: 10, rows: 4, columns: 6 }
const open = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm' })
const framed = withFrame(open, frame, frameIdIn(open))

/** The Project with its Canvas beads painted as a drawing command would hand them over, before what may stay is kept. */
const rawPaint = (project: Project, positions: GridPosition[], color: string | null): Project => (withLayers(project, { beads: withColors(beadsOfLayer(project, 'canvas'), positions.map((position) => ({ ...position, color }))) }))

describe('the keep-out margin', () => {
  it('is the 4 positions all round the Frame, outside its line (ticket 0656)', () => {
    expect(MARGIN).toBe(4)
    expect(inMargin(coverOf(frame), { row: 6, column: 10 })).toBe(true)
    expect(inMargin(coverOf(frame), { row: 5, column: 10 })).toBe(false)
    expect(inMargin(coverOf(frame), { row: 4, column: 10 })).toBe(false)
    expect(inMargin(coverOf(frame), { row: 14 + 2, column: 16 + 2 })).toBe(true)
    expect(inMargin(coverOf(frame), { row: 11, column: 11 })).toBe(false)
    expect(inMargin(undefined, { row: 7, column: 10 })).toBe(false)
    expect(withMargin(frame)).toEqual({ row: 6, column: 6, rows: 12, columns: 14 })
  })

  it('stops Paint writing into it, and a stroke across it paints only the allowed beads', () => {
    const positions = [3, 4, 5, 6, 7, 8].map((column) => ({ row: 8, column }))
    const stroke = [{ row: 12, column: 4 }, { row: 12, column: 5 }, { row: 12, column: 6 }, { row: 12, column: 9 }, { row: 12, column: 10 }, ...positions]
    const painted = keepAllowedEdits(framed, rawPaint(framed, stroke, '#ff0000'))
    expect(colorAt(beadsOfLayer(painted, 'canvas'), 12, 10)).toBe('#ff0000')
    expect(colorAt(beadsOfLayer(painted, 'canvas'), 12, 4)).toBe('#ff0000')
    expect(colorAt(beadsOfLayer(painted, 'canvas'), 12, 5)).toBe('#ff0000')
    expect(colorAt(beadsOfLayer(painted, 'canvas'), 12, 6)).toBeNull()
    expect(colorAt(beadsOfLayer(painted, 'canvas'), 12, 9)).toBeNull()
    expect(colorAt(beadsOfLayer(painted, 'canvas'), 8, 5)).toBe('#ff0000')
    expect(colorAt(beadsOfLayer(painted, 'canvas'), 8, 6)).toBeNull()
  })

  it('hands back the same Project when everything an edit did was in the margin', () => {
    const painted = rawPaint(framed, [{ row: 8, column: 10 }], '#ff0000')
    expect(keepAllowedEdits(framed, painted)).toBe(framed)
  })

  it('still lets Erase remove a bead in the margin', () => {
    const legacy: Project = withLayers(framed, { beads: withColors(beadsOfLayer(framed, 'canvas'), [{ row: 8, column: 10, color: '#ff0000' }]) })
    const erased = keepAllowedEdits(legacy, rawPaint(legacy, [{ row: 8, column: 10 }], null))
    expect(colorAt(beadsOfLayer(erased, 'canvas'), 8, 10)).toBeNull()
  })

  it('does nothing with no Frame', () => {
    const painted = rawPaint(open, [{ row: 1, column: 1 }], '#ff0000')
    expect(beadsOfLayer(keepAllowedEdits(open, painted), 'canvas')).toEqual(beadsOfLayer(painted, 'canvas'))
  })
})

describe('a Piece tap keeps out of the margin (tickets 428, 433)', () => {
  it('allows a Selection wholly inside the Frame or wholly clear of the band, and nothing else (ticket 433)', () => {
    expect(selectionAllowed(coverOf(frame), { top: 10, left: 10, rows: 4, columns: 6 })).toBe(true)
    expect(selectionAllowed(coverOf(frame), { top: 11, left: 11, rows: 1, columns: 1 })).toBe(true)
    expect(selectionAllowed(coverOf(frame), { top: 0, left: 0, rows: 3, columns: 3 })).toBe(true)
    expect(selectionAllowed(coverOf(frame), { top: 0, left: 0, rows: 4, columns: 4 })).toBe(true)
    expect(selectionAllowed(coverOf(frame), { top: 5, left: 11, rows: 6, columns: 2 })).toBe(false)
    expect(selectionAllowed(coverOf(frame), { top: 0, left: 0, rows: 6, columns: 6 })).toBe(true)
    expect(selectionAllowed(coverOf(frame), { top: 0, left: 0, rows: 7, columns: 7 })).toBe(false)
    expect(selectionAllowed(coverOf(frame), { top: 8, left: 8, rows: 1, columns: 1 })).toBe(false)
    expect(selectionAllowed(coverOf(frame), { top: 0, left: 0, rows: 40, columns: 40 })).toBe(true)
    expect(selectionAllowed(coverOf(frame), { top: 6, left: 6, rows: 12, columns: 14 })).toBe(true)
    expect(selectionAllowed(coverOf(frame), { top: 7, left: 6, rows: 12, columns: 14 })).toBe(false)
    expect(selectionAllowed(coverOf(frame), { top: 0, left: 0, rows: 40, columns: 15 })).toBe(false)
    expect(selectionAllowed(undefined, { top: 8, left: 8, rows: 1, columns: 1 })).toBe(true)
  })

  it('trims a rectangle to the side of the anchor, and refuses an anchor in the margin', () => {
    const wide = { top: 0, left: 10, rows: 30, columns: 3 }
    expect(trimToAllowed(coverOf(frame), wide, { row: 1, column: 11 })).toEqual({ top: 0, left: 10, rows: 6, columns: 3 })
    expect(trimToAllowed(coverOf(frame), wide, { row: 20, column: 11 })).toEqual({ top: 18, left: 10, rows: 12, columns: 3 })
    expect(trimToAllowed(coverOf(frame), { top: 11, left: 11, rows: 2, columns: 2 }, { row: 11, column: 11 })).toEqual({ top: 11, left: 11, rows: 2, columns: 2 })
    expect(trimToAllowed(coverOf(frame), wide, { row: 8, column: 11 })).toBeUndefined()
  })
})

describe('mayPlace (ticket 501)', () => {
  it('refuses a position in the margin and allows the Frame, the Canvas beyond and erasing nowhere special', () => {
    const framed = withFrame(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm' }), { row: 10, column: 10, rows: 4, columns: 6 }, frameIdIn(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm' })))
    expect(mayPlace(framed, { row: 9, column: 10 })).toBe(false)
    expect(mayPlace(framed, { row: 10, column: 10 })).toBe(true)
    expect(mayPlace(framed, { row: 10 - MARGIN_TOP, column: 10 })).toBe(false)
    expect(mayPlace(framed, { row: 10 - MARGIN_TOP - 1, column: 10 })).toBe(true)
  })
})

describe('the margin of a Frame that draws shorter than the rows it names (ADR 0066)', () => {
  const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm' })
  const placed = withFrame(base, { row: 0, column: 0, rows: 48, columns: 11 }, frameIdIn(base))
  // Its Bead is three quarters the Canvas's size, so its 48 rows cover 36 of the Canvas's, 54 mm; laid with its corner at the Canvas's first position.
  const scaled = withLayer(placed, FRAME_ID, { bead: scaledBead(findBead('toho-cube-1.5mm')!, 0.75) })
  const woven = withFrameCentre(scaled, { x: (11 * 0.75 * 1.5) / 2, y: 27 }, FRAME_ID)

  it('hangs off what the Frame draws, 4 of its own beads wide, so it is joined to it', () => {
    // The Frame covers 36 loom rows: the 4 own beads below it are 3 of the Canvas's rows, the rows after those are free Canvas.
    expect(mayPlace(woven, { row: 35, column: 3 })).toBe(true)
    expect(mayPlace(woven, { row: 36, column: 3 })).toBe(false)
    expect(mayPlace(woven, { row: 38, column: 3 })).toBe(false)
    expect(mayPlace(woven, { row: 39, column: 3 })).toBe(true)
  })

  it('never calls a Frame bead margin, whatever its position says', () => {
    expect(mayPlace(woven, { row: 40, column: 3, layer: FRAME_ID })).toBe(true)
  })
})

describe('the Canvas beads that show (ticket 1012)', () => {
  const beads = withColors({}, [
    { row: 0, column: 0, color: '#f00' },
    { row: 12, column: 12, color: '#0f0' },
    { row: 6, column: 6, color: '#00f' },
    { row: 5, column: 6, color: '#00f' },
    { row: 12, column: 25, color: '#0f0' },
  ])

  it('leave out the beads under the Frame and its margin, and keep the rest', () => {
    expect(beadsShown(beads, coverOf(frame))).toEqual({ 0: { 0: '#f00' }, 5: { 6: '#00f' }, 12: { 25: '#0f0' } })
  })

  it('are the beads themselves with no Frame or nothing under it, so a count kept on them stays', () => {
    expect(beadsShown(beads, undefined)).toBe(beads)
    expect(beadsShown(beads, coverOf({ row: 40, column: 40, rows: 2, columns: 2 }))).toBe(beads)
  })

  it('are worked out once for the same beads and Frame, and again for another Frame', () => {
    expect(beadsShown(beads, coverOf(frame))).toBe(beadsShown(beads, coverOf({ ...frame })))
    expect(beadsShown(beads, coverOf({ ...frame, column: 30 }))).not.toBe(beadsShown(beads, coverOf(frame)))
  })
})
