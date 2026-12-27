import { describe, expect, it } from 'vitest'
import { carryAlong, restAlong, expandedForm, expandedSides, expandedWindow, expandedZoom, phoneLayout, lookAlong, runsOn } from './expandedSheet'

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

  it('leaves no gap at either end of a Frame that runs past its room, else leaves it where it is', () => {
    expect(restAlong({ start: 150, length: 600, room })).toBe(-50)
    expect(restAlong({ start: -200, length: 600, room })).toBe(100)
    expect(restAlong({ start: 0, length: 600, room })).toBe(0)
  })
})

describe('the expanded sheet’s form (MarginSheet card, Wide and long Frames; ticket 1500)', () => {
  const landscape = { width: 1366, height: 983 }

  it('is wide where the Frame is wider for its height than the room between the top line and Row progress', () => {
    expect(expandedForm({ width: 200, height: 12 }, landscape)).toBe('wide')
    expect(expandedForm({ width: 24, height: 70 }, landscape)).toBe('long')
    expect(expandedForm({ width: 160, height: 100 }, landscape)).toBe('wide')
    expect(expandedForm({ width: 150, height: 100 }, landscape)).toBe('long')
  })

  it('puts Beads needed under a long Frame too in a window under 960px', () => {
    expect(expandedForm({ width: 12, height: 200 }, { width: 960, height: 1060 })).toBe('long')
    expect(expandedForm({ width: 12, height: 200 }, { width: 959, height: 1060 })).toBe('stacked')
  })
})

describe('expandedWindow (ticket 1500)', () => {
  const parts = { top: 50, bottom: 60, legend: 270, pill: 50 }
  const sides = { top: 17, right: 6, bottom: 6, left: 22 }
  /** The room for the beads: the window less what the numbers take in it. */
  const room = (form: 'wide' | 'long' | 'stacked', position: 'left' | 'right' | 'bottom' | 'top') => {
    const window = expandedWindow(form, { ...parts, position }, sides)
    return { top: window.top + sides.top - parts.top, right: window.right + sides.right, bottom: window.bottom + sides.bottom - parts.bottom, left: window.left + sides.left }
  }

  it('keeps the same room left and right of a long Frame, the column or the pill taking the more', () => {
    expect(room('long', 'left')).toMatchObject({ left: 276, right: 276 })
    expect(room('long', 'right')).toMatchObject({ left: 338, right: 338 })
  })

  it('keeps the same room above and below a wide one: the pill, 24px and the legend', () => {
    // 6 + 50 + 8 + 4 for the pill, 24 and the legend's 270.
    expect(room('wide', 'bottom')).toEqual({ top: 362, bottom: 362, left: 22, right: 6 })
  })

  it('stands a wide Frame higher where the table would leave it too little room to be read, never under its numbers (ticket 1505)', () => {
    const top = (sheet: number) => expandedWindow('wide', { ...parts, position: 'bottom' }, sides, { sheet, frame: 300 }).top + sides.top - parts.top
    expect(top(50 + 60 + 362 + 300 + 400)).toBe(362)
    expect(top(50 + 60 + 362 + 300 + 100)).toBe(100)
    expect(top(50 + 60 + 362 + 300 - 80)).toBe(17)
  })

  it('counts a pill moved to a side', () => {
    expect(room('wide', 'left')).toEqual({ top: 300, bottom: 300, left: 84, right: 6 })
  })

  it('gives the legend under a long Frame the foot alone', () => {
    expect(room('stacked', 'left')).toEqual({ top: 17, bottom: 276, left: 84, right: 84 })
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
