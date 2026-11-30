import { describe, expect, it } from 'vitest'
import { carryAlong, restAlong, expandedLayout, expandedPitch, expandedSides, expandedZoom, phoneLayout, tabletLayout, tabletSheet, lookAlong, runsOn } from './expandedSheet'

describe('expandedSides', () => {
  it('holds the numbers on the top and the left, 3px off the line (MarginSheet card, Expand the Frame)', () => {
    // Top: 3, 11 numbers, 3. Left: 6 inset, 13 numbers, 3. Right and bottom: the inset.
    expect(expandedSides({ compact: false, numbers: { left: 13, top: 11 } })).toEqual({ top: 17, left: 22, right: 6, bottom: 6 })
  })

  it('leaves a side without numbers its inset alone, smaller under bp-tablet', () => {
    expect(expandedSides({ compact: true, numbers: { left: 0, top: 0 } })).toEqual({ top: 4, left: 4, right: 4, bottom: 4 })
  })
})

describe('expandedZoom (ticket 1260)', () => {
  it('fits the whole Frame where that draws its beads at the weaving pitch or larger', () => {
    expect(expandedZoom({ across: 5, down: 3, comfort: 1.4 })).toBe(3)
  })

  it('weaves at the comfortable pitch where the whole Frame would be smaller, the rows running on', () => {
    // 24 × 70: across holds 2×, the whole height only 0.5×.
    expect(expandedZoom({ across: 2, down: 0.5, comfort: 1.4 })).toBe(1.4)
  })

  it('never runs past what the other way holds', () => {
    expect(expandedZoom({ across: 1.1, down: 0.5, comfort: 1.4 })).toBe(1.1)
    expect(expandedZoom({ across: 0.3, down: 0.8, comfort: 1.4 })).toBe(0.8)
  })

  it('weaves at 28px a bead in a wide drawing area, 26px up to 1500px', () => {
    expect(expandedPitch(1710)).toBe(28)
    expect(expandedPitch(1366)).toBe(26)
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

describe('expandedLayout (ticket 1260)', () => {
  const desktop = { width: 1710, height: 860 }

  it('stands two rails beside a tall or square Frame', () => {
    expect(expandedLayout({ width: 240, height: 700 }, desktop)).toBe('rails')
    expect(expandedLayout({ width: 400, height: 400 }, desktop)).toBe('rails')
  })

  it('lays a band along the top for a Frame wider for its height than the area, or an area with no room for rails', () => {
    expect(expandedLayout({ width: 1000, height: 110 }, desktop)).toBe('band')
    expect(expandedLayout({ width: 240, height: 700 }, { width: 744, height: 900 })).toBe('band')
    expect(expandedLayout({ width: 240, height: 700 }, { width: 390, height: 700 })).toBe('narrow')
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

describe('a tablet’s expanded sheet (Expanded on an iPad, ticket 1277)', () => {
  const portrait = { width: 1024, height: 1325 }
  const landscape = { width: 1366, height: 983 }

  it('is a touch-led drawing area wider than a phone’s', () => {
    expect(tabletSheet(1024, true)).toBe(true)
    expect(tabletSheet(1024, false)).toBe(false)
    expect(tabletSheet(390, true)).toBe(false)
    expect(tabletSheet(600, true)).toBe(true)
  })

  it('gives a Frame its height binds the two rails, on a drawing area too narrow for a desktop’s too', () => {
    expect(tabletLayout({ width: 12, height: 200 }, portrait)).toBe('tall')
    expect(tabletLayout({ width: 24, height: 70 }, landscape)).toBe('tall')
    expect(tabletLayout({ width: 12, height: 200 }, { width: 744, height: 1060 })).toBe('tall')
  })

  it('gives a Frame its width binds the two bands', () => {
    expect(tabletLayout({ width: 200, height: 12 }, landscape)).toBe('wide')
    expect(tabletLayout({ width: 20, height: 20 }, portrait)).toBe('wide')
  })

  it('counts the rails: a square Frame in a wider area is bound by its height between them only where it still is', () => {
    expect(tabletLayout({ width: 100, height: 100 }, landscape)).toBe('tall')
    // Wider for its height than the room between the rails, though not than the whole area.
    expect(tabletLayout({ width: 130, height: 100 }, landscape)).toBe('wide')
  })
})

describe('a phone’s expanded sheet (Expanded on a phone, ticket 1290)', () => {
  const upright = { width: 390, height: 844 }
  const sideways = { width: 844, height: 390 }

  it('stands the corner buttons in columns beside a Frame the height binds', () => {
    expect(phoneLayout({ width: 24, height: 70 }, upright, 26, false)).toEqual({ sideways: false, bar: 'sides' })
    expect(phoneLayout({ width: 24, height: 70 }, sideways, 26, false)).toEqual({ sideways: true, bar: 'sides' })
  })

  it('stands them in a row over a Frame whose beads the columns would make smaller', () => {
    expect(phoneLayout({ width: 120, height: 14 }, upright, 26, false).bar).toBe('row')
  })

  it('keeps the columns where the largest bead is reached either way', () => {
    expect(phoneLayout({ width: 4, height: 4 }, upright, 26, false).bar).toBe('sides')
  })

  it('zoomed in, takes the row upright and the columns sideways', () => {
    expect(phoneLayout({ width: 24, height: 70 }, upright, 26, true).bar).toBe('row')
    expect(phoneLayout({ width: 120, height: 14 }, sideways, 26, true).bar).toBe('sides')
  })
})
