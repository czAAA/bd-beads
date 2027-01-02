import { describe, expect, it } from 'vitest'
import { createProject } from '../domain/createProject'
import { frameIdIn } from '../testUtils/frameId'
import { carryAlong, restAlong, expandedForm, expandedRound, expandedSides, expandedWindow, expandedZoom, frameShapeAsSeen, phoneLayout, lookAlong, runsOn, type ExpandedParts } from './expandedSheet'

describe('expandedSides', () => {
  it('holds the numbers on the top and the left, 3px off the line (MarginSheet card, Expand the Frame)', () => {
    // Top: 3, 11 numbers, 3. Left: 6 inset, 13 numbers, 3. Right and bottom: the inset.
    expect(expandedSides({ compact: false, numbers: { left: 13, top: 11 } })).toEqual({ top: 17, left: 22, right: 6, bottom: 6 })
  })

  it('leaves a side without numbers its inset alone, smaller under bp-tablet', () => {
    expect(expandedSides({ compact: true, numbers: { left: 0, top: 0 } })).toEqual({ top: 4, left: 4, right: 4, bottom: 4 })
    // The needle's room past a row's far end (ticket 1512).
    expect(expandedSides({ compact: false, numbers: { left: 13, top: 11, right: 22 } })).toMatchObject({ right: 28, bottom: 6 })
  })
})

describe('expandedZoom (tickets 1260, 1500)', () => {
  const pitches = { least: 0.6, reading: 1.3 }

  it('shows the whole Frame where that draws a bead at the least size or larger', () => {
    expect(expandedZoom({ across: 5, down: 3, wide: false, ...pitches })).toBe(3)
    expect(expandedZoom({ across: 5, down: 0.6, wide: false, ...pitches })).toBe(0.6)
  })

  it('opens at the reading size under it, the rows running on', () => {
    expect(expandedZoom({ across: 2, down: 0.5, wide: false, ...pitches })).toBe(1.3)
  })

  it('never runs past what the Frame’s short way holds', () => {
    expect(expandedZoom({ across: 1.1, down: 0.5, wide: false, ...pitches })).toBe(1.1)
    expect(expandedZoom({ across: 0.3, down: 0.8, wide: true, ...pitches })).toBe(0.8)
  })

  it('shows a wide Frame whole where its height holds less than the reading size', () => {
    expect(expandedZoom({ across: 0.55, down: 0.5, wide: true, ...pitches })).toBe(0.5)
  })
})

describe('the expanded rows’ axis (ticket 1260)', () => {
  // A room of 100 to 500 along the axis, a Frame of 1000 starting where the room does.
  const axis = { start: 100, length: 1000, room: { start: 100, end: 500 } }

  it('runs on where the Frame is longer than its room', () => {
    expect(runsOn(axis)).toBe(true)
    expect(runsOn({ ...axis, length: 400 })).toBe(false)
  })

  it('is carried no further than the Frame’s ends reaching the room’s', () => {
    expect(carryAlong(axis, -200)).toBe(-200)
    expect(carryAlong(axis, 50)).toBe(0)
    expect(carryAlong(axis, -900)).toBe(-600)
  })

  it('does not jump a Frame already past an end back to it', () => {
    expect(carryAlong({ ...axis, start: 150 }, 10)).toBe(0)
    expect(carryAlong({ ...axis, start: 150 }, -10)).toBe(-10)
  })

  it('looks at a place along the Frame in the room’s middle, held to the ends', () => {
    // Halfway: 600 comes to 300.
    expect(lookAlong(axis, 0.5)).toBe(-300)
    expect(lookAlong(axis, 0)).toBe(0)
    expect(lookAlong(axis, 1)).toBe(-600)
  })
})

describe('restAlong', () => {
  const room = { start: 100, end: 500 }

  it('centres a Frame that fits its room', () => {
    expect(restAlong({ start: 0, length: 200, room })).toBe(200)
  })

  it('stands a Frame in the middle of the sheet where it fits there, else moves it from there only as far as it must (ticket 1559)', () => {
    expect(restAlong({ start: 0, length: 200, room, middle: 320 })).toBe(220)
    expect(restAlong({ start: 0, length: 300, room, middle: 400 })).toBe(200)
    expect(restAlong({ start: 0, length: 300, room, middle: 200 })).toBe(100)
  })

  it('leaves no gap at either end of a Frame that runs past its room, else leaves it where it is', () => {
    expect(restAlong({ start: 150, length: 600, room })).toBe(-50)
    expect(restAlong({ start: -200, length: 600, room })).toBe(100)
    expect(restAlong({ start: 0, length: 600, room })).toBe(0)
  })
})

describe('the expanded sheet’s form (MarginSheet card, Wide and long Frames; tickets 1500, 1559)', () => {
  const landscape = { width: 1366, height: 983 }
  const parts = { top: 50, bottom: 60, column: 272, heading: 40, legend: 40, pill: 50, position: 'left' } as const
  const form = (frame: { width: number; height: number }, area: { width: number; height: number }, measured: ExpandedParts = parts) => expandedForm(frame, area, measured, () => ({ top: 0, right: 0, bottom: 0, left: 0 }))

  it('is wide where the Frame is wider for its height than the room between the top line and Row progress', () => {
    expect(form({ width: 200, height: 12 }, landscape)).toBe('wide')
    expect(form({ width: 24, height: 70 }, landscape)).toBe('long')
    expect(form({ width: 160, height: 100 }, landscape)).toBe('wide')
    expect(form({ width: 150, height: 100 }, landscape)).not.toBe('wide')
  })

  it('puts Beads needed under a long Frame only where the whole Frame is drawn more than 5% larger for it', () => {
    // The height left is 1000 beside and 960 under; the width 600 beside and 872 under.
    const area = { width: 934, height: 1110 }
    expect(form({ width: 60, height: 100 }, area)).toBe('long')
    // 600 / 63 = 9.52 beside, 960 / 96.5 = 9.95 under: 4.5% larger.
    expect(form({ width: 63, height: 96.5 }, area)).toBe('long')
    // 600 / 64 = 9.38 beside, 9.95 under: 6.1% larger.
    expect(form({ width: 64, height: 96.5 }, area)).toBe('stacked')
  })

  it('goes by the folded height, so opening Beads needed never moves it', () => {
    const area = { width: 934, height: 1110 }
    expect(form({ width: 64, height: 96.5 }, area, { ...parts, legend: 250 })).toBe('stacked')
    expect(form({ width: 60, height: 100 }, area, { ...parts, legend: 250 })).toBe('long')
  })
})

describe('frameShapeAsSeen', () => {
  it('is as wide as the Frame’s own beads, its stagger half a bead more (ticket 1559)', () => {
    const shape = (technique: 'loom' | 'brick') => {
      const project = createProject({ technique, beadId: 'toho-cube-1.5mm', size: { width: 11, height: 22, unit: 'beads' } })
      return frameShapeAsSeen(project, frameIdIn(project))
    }
    expect(shape('loom').width).toBeCloseTo(11 * 20)
    expect(shape('brick').width).toBeCloseTo(11.5 * 20)
    expect(shape('brick').height).toBeCloseTo(22 * 20)
  })
})

describe('expandedWindow (tickets 1500, 1559)', () => {
  const parts = { top: 50, bottom: 60, column: 270, heading: 40, legend: 250, pill: 50 }
  const sides = { top: 17, right: 6, bottom: 6, left: 22 }
  /** The room for the beads: the window less what the numbers take in it. */
  const room = (form: 'wide' | 'long' | 'stacked', position: 'left' | 'right' | 'bottom' | 'top') => {
    const window = expandedWindow(form, { ...parts, position }, sides)
    return { top: window.top + sides.top - parts.top, right: window.right + sides.right, bottom: window.bottom + sides.bottom - parts.bottom, left: window.left + sides.left }
  }

  it('takes from each side of a long Frame only what stands there', () => {
    // 22 + 50 + 8 + 4 for the pill; 6 and the column's 270.
    expect(room('long', 'left')).toEqual({ top: 17, bottom: 6, left: 84, right: 276 })
    expect(room('long', 'right')).toEqual({ top: 17, bottom: 6, left: 22, right: 338 })
  })

  it('gives a wide one the height between the top line and Beads needed: the pill, 8px and the legend under it', () => {
    // 6 + 50 + 8 + 4 for the pill, 8 and the legend's 250.
    expect(room('wide', 'bottom')).toEqual({ top: 17, bottom: 326, left: 22, right: 6 })
  })

  it('counts a pill moved to a side', () => {
    expect(room('wide', 'left')).toEqual({ top: 17, bottom: 264, left: 84, right: 6 })
  })

  it('takes the same height for the legend under a long Frame, with no gap for a pill that stands on its left', () => {
    expect(room('stacked', 'left')).toEqual({ top: 17, bottom: 256, left: 84, right: 6 })
  })
})

describe('a tablet’s controls in the corners (MarginSheet card, Expanded on an iPad; ticket 1562)', () => {
  const parts = { top: 48, corner: { width: 52, height: 136 }, bottom: 46, column: 252, heading: 40, legend: 250, pill: 50 }
  const sides = { top: 17, right: 28, bottom: 6, left: 22 }

  it('leaves the top of a long Frame free but for the sheet’s edge, its controls a column on the left', () => {
    expect(expandedWindow('long', { ...parts, position: 'right' }, sides)).toEqual({ top: 4, bottom: 46, left: 52, right: 314 })
    // The pill on the left takes more than the column, and both are not counted.
    expect(expandedWindow('long', { ...parts, position: 'left' }, sides).left).toBe(62)
  })

  it('takes the row of controls from the top of a wide and a stacked one, and nothing from their left', () => {
    for (const form of ['wide', 'stacked'] as const) expect(expandedWindow(form, { ...parts, position: 'bottom' }, sides), form).toMatchObject({ top: 48, left: 0 })
  })

  it('docks the Tool pill left of Beads needed beside a long Frame, and under the row over a wide one', () => {
    expect(expandedRound('long', parts)).toEqual({ top: 0, right: 252, bottom: 46, left: 0 })
    expect(expandedRound('wide', parts)).toEqual({ top: 48, right: 0, bottom: 46, left: 0 })
    // At a side of a wide one it ends over Beads needed.
    expect(expandedRound('wide', { ...parts, position: 'right' })).toEqual({ top: 48, right: 0, bottom: 296, left: 0 })
    // With a mouse the top line stands over both.
    expect(expandedRound('long', { ...parts, corner: undefined })).toEqual({ top: 48, right: 0, bottom: 46, left: 0 })
  })
})

describe('a phone’s expanded sheet (Expanded on a phone, ticket 1290)', () => {
  const upright = { width: 390, height: 844 }
  const sideways = { width: 844, height: 390 }

  const zooms = { most: 26, least: 12, reading: 26 }
  const layout = (frame: { width: number; height: number }, area = sideways, zoomed = false) => phoneLayout(frame, area, zooms, zoomed)

  it('stands the corner buttons in a top row upright, whatever the Frame', () => {
    for (const frame of [{ width: 24, height: 70 }, { width: 120, height: 14 }, { width: 4, height: 4 }]) {
      expect(layout(frame, upright)).toEqual({ sideways: false, bar: 'row' })
    }
  })

  it('sideways, stands them in columns beside a Frame the height binds', () => {
    expect(layout({ width: 24, height: 70 })).toEqual({ sideways: true, bar: 'sides' })
  })

  it('sideways, stands them in a row over a Frame whose beads the columns would make smaller', () => {
    expect(phoneLayout({ width: 120, height: 14 }, sideways, { most: 26, least: 0, reading: 0 }, false).bar).toBe('row')
  })

  it('keeps the columns where the largest bead is reached either way, or both open at the reading size', () => {
    expect(layout({ width: 4, height: 4 }).bar).toBe('sides')
    expect(phoneLayout({ width: 120, height: 14 }, sideways, { most: 1.3, least: 12, reading: 1.3 }, false).bar).toBe('sides')
  })

  it('zoomed in, takes the row upright and the columns sideways', () => {
    expect(layout({ width: 24, height: 70 }, upright, true).bar).toBe('row')
    expect(layout({ width: 120, height: 14 }, sideways, true).bar).toBe('sides')
  })
})
