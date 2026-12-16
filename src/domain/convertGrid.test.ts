// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Bead } from './beads'
import { anchorWrapped, cornerDragged, freeGridRange, gridLengthAsked, gridWidthRange, layGrid, MAX_GRID, onCanvas, openingGridWidth } from './convertGrid'

const cube: Bead = {
  id: 'test-cube',
  brand: { id: 'test', name: 'Test' },
  size: '1.5mm',
  formFactor: { id: 'cube', nameKey: 'cube', roundness: 0, holes: { count: 1, direction: 'along' } },
  widthMm: 1.5,
  heightMm: 1.5,
}
const delica: Bead = { ...cube, id: 'test-delica', widthMm: 1.3, heightMm: 1.6 }

const square = { bead: cube, technique: 'loom' as const }

describe('layGrid (ConvertImage card, Step 3)', () => {
  it('makes a bead of every cell whose centre falls on the part, the cell taking the Bead’s shape', () => {
    const lay = layGrid({ part: { width: 200, height: 100 }, gridWidth: 5, bead: delica, technique: 'loom' })
    expect(lay.cell.height).toBeCloseTo((5 * 1.6) / 1.3)
    expect([lay.columns, lay.rows]).toEqual([40, 16])
  })

  it('stays exact for pixel art: a whole n on a square Bead, from the part’s corner', () => {
    const lay = layGrid({ part: { width: 100, height: 80 }, gridWidth: 4, ...square })
    expect([lay.columns, lay.rows, lay.own.offset]).toEqual([25, 20, { x: 0, y: 0 }])
  })

  it('shows the bead under the part’s middle until one is placed', () => {
    expect(layGrid({ part: { width: 100, height: 80 }, gridWidth: 8, ...square }).oneBead).toEqual({ x: 48, y: 40, width: 8, height: 8 })
  })

  it('moves the whole grid, under one bead, onto the bead placed', () => {
    const lay = layGrid({ part: { width: 100, height: 80 }, gridWidth: 8, anchor: { x: 31, y: 22 }, ...square })
    expect(lay.oneBead).toEqual({ x: 27, y: 18, width: 8, height: 8 })
    expect(lay.own.offset).toEqual({ x: 3, y: 2 })
  })

  it.each(['peyote', 'brick'] as const)('keeps a placed bead exactly on %s, whose lines are staggered', (technique) => {
    for (const anchor of [{ x: 31, y: 22 }, { x: 44, y: 53 }]) {
      const { oneBead } = layGrid({ part: { width: 100, height: 80 }, gridWidth: 8, anchor, bead: cube, technique })
      expect(oneBead.x + oneBead.width / 2).toBeCloseTo(anchor.x)
      expect(oneBead.y + oneBead.height / 2).toBeCloseTo(anchor.y)
    }
  })

  it('gives exactly the Width that set the Grid width, wherever the bead lies', () => {
    for (const x of [1, 13, 50, 99]) {
      expect(layGrid({ part: { width: 100, height: 80 }, gridWidth: 100 / 37, anchor: { x, y: 10 }, ...square }).columns).toBe(37)
    }
  })

  it('turned, swaps the bead’s sides and the Frame’s rows and columns, the picture unmoved', () => {
    const lay = layGrid({ part: { width: 160, height: 130 }, gridWidth: 16, bead: delica, technique: 'loom', turned: true })
    expect(lay.cell).toEqual({ width: 16, height: 13 })
    expect([lay.columns, lay.rows]).toEqual([10, 10])
    expect(lay.own).toMatchObject({ part: { width: 130, height: 160 }, cell: { width: 13, height: 16 }, columns: 10, rows: 10 })
  })

  it('turned, keeps a placed bead where it is on the picture', () => {
    const { oneBead } = layGrid({ part: { width: 100, height: 80 }, gridWidth: 8, anchor: { x: 31, y: 22 }, bead: cube, technique: 'peyote', turned: true })
    expect([oneBead.x + 4, oneBead.y + 4]).toEqual([31, 22])
  })
})

describe('a free Grid height (ticket 1380)', () => {
  it('lays cells of the height asked, whatever the Bead’s shape', () => {
    const lay = layGrid({ part: { width: 100, height: 80 }, gridWidth: 4, gridHeight: 5, ...square })
    expect(lay.cell).toEqual({ width: 4, height: 5 })
    expect([lay.columns, lay.rows]).toEqual([25, 16])
  })

  it.each(['peyote', 'brick'] as const)('keeps %s’s half-bead stagger, a placed bead exact', (technique) => {
    const anchor = { x: 31, y: 22 }
    const { oneBead } = layGrid({ part: { width: 100, height: 80 }, gridWidth: 8, gridHeight: 5, anchor, bead: cube, technique })
    expect(oneBead).toMatchObject({ width: 8, height: 5 })
    expect(oneBead.x + 4).toBeCloseTo(31)
    expect(oneBead.y + 2.5).toBeCloseTo(22)
  })

  it('turned, lays the cell as seen and the Frame’s rows the other way', () => {
    const lay = layGrid({ part: { width: 160, height: 130 }, gridWidth: 16, gridHeight: 10, bead: delica, technique: 'loom', turned: true })
    expect(lay.cell).toEqual({ width: 16, height: 10 })
    expect([lay.columns, lay.rows]).toEqual([10, 13])
    expect(lay.own.cell).toEqual({ width: 10, height: 16 })
  })

  it('runs each side from the most beads to one bead', () => {
    expect(freeGridRange({ width: 2560, height: 1280 }, { width: 4, height: 2 }, 0)).toEqual({ width: { min: 2, max: 2560 }, height: { min: 1280 / 720, max: 1280 } })
  })
})

describe('gridWidthRange', () => {
  it('runs from 1280 beads on the long side to 1 on the short one', () => {
    const range = gridWidthRange({ part: { width: 2560, height: 1280 }, ...square })
    expect(range).toEqual({ min: 2, max: 1280 })
    expect(layGrid({ part: { width: 2560, height: 1280 }, gridWidth: range.min, ...square })).toMatchObject({ columns: MAX_GRID.long, rows: 640 })
    expect(layGrid({ part: { width: 2560, height: 1280 }, gridWidth: range.max, ...square }).rows).toBe(1)
  })

  // Brick stitch's rows stagger across: 8 beads of 55 px take 8½, more than 440 px, so 7 fit (ticket 1384).
  it.each([
    ['loom', 8],
    ['peyote', 8],
    ['brick', 7],
  ] as const)('lays one bead on the short side of a narrow %s strip, either way round (ticket 1364)', (technique, across) => {
    const upright = { part: { width: 55, height: 440 }, bead: cube, technique }
    expect(layGrid({ ...upright, gridWidth: gridWidthRange(upright).max })).toMatchObject({ columns: 1, rows: 8 })
    const lying = { part: { width: 440, height: 55 }, bead: cube, technique }
    expect(layGrid({ ...lying, gridWidth: gridWidthRange(lying).max })).toMatchObject({ columns: across, rows: 1 })
  })

  it.each([
    ['brick stitch', { technique: 'brick' as const }],
    ['peyote turned 90°', { technique: 'peyote' as const, turned: true }],
  ])('reaches 1280 beads across on %s, the stagger’s half bead included (ticket 1384)', (_name, weave) => {
    const input = { part: { width: 2561, height: 1280 }, bead: cube, ...weave }
    expect(layGrid({ ...input, gridWidth: gridWidthRange(input).min }).columns).toBe(MAX_GRID.long)
  })

  it('opens with no fewer than 8 beads on the short side, though 1 can be asked for', () => {
    const range = gridWidthRange({ part: { width: 440, height: 55 }, ...square })
    expect(openingGridWidth(40, range)).toBe(55 / 8)
    expect(openingGridWidth(2, range)).toBe(2)
  })

  it('holds the short side to 720 on a squarer picture, and the long side the way the picture lies', () => {
    const upright = layGrid({ part: { width: 1440, height: 1440 }, gridWidth: gridWidthRange({ part: { width: 1440, height: 1440 }, ...square }).min, ...square })
    expect([upright.columns, upright.rows]).toEqual([720, 720])
    const tall = { width: 1000, height: 4000 }
    expect(layGrid({ part: tall, gridWidth: gridWidthRange({ part: tall, ...square }).min, ...square }).rows).toBe(MAX_GRID.long)
  })

  it('never passes the cap, even where the offset leaves room for one more', () => {
    const part = { width: 2560, height: 1440 }
    expect(layGrid({ part, gridWidth: 2, anchor: { x: 2.9, y: 2.9 }, ...square })).toMatchObject({ columns: 1280, rows: 720 })
  })
})

describe('the Grid width asked and the one bead dragged', () => {
  const range = { min: 1.0666, max: 40 }

  it('takes tenths between the ends and an end as it is', () => {
    expect(gridLengthAsked(12.44, range)).toBe(12.4)
    expect(gridLengthAsked(1.0666, range)).toBe(1.0666)
    expect(gridLengthAsked(99, range)).toBe(40)
  })

  it('sizes the bead by a corner, the opposite one staying put and the shape kept', () => {
    const dragged = cornerDragged({ x: 10, y: 10, width: 10, height: 20 }, { left: false, top: false }, { x: 25, y: 22 }, { width: range })
    expect(dragged).toEqual({ width: 15, height: 30, centre: { x: 17.5, y: 25 } })
  })

  it('with a free height, sizes each side to the corner (ticket 1380)', () => {
    const dragged = cornerDragged({ x: 10, y: 10, width: 10, height: 20 }, { left: false, top: false }, { x: 25, y: 22 }, { width: range, height: range })
    expect(dragged).toEqual({ width: 15, height: 12, centre: { x: 17.5, y: 16 } })
  })

  it('sized in the loupe, keeps the bead’s centre and grows both ways (ticket 1380)', () => {
    const bead = { x: 10, y: 10, width: 10, height: 20 }
    expect(cornerDragged(bead, { left: false, top: false }, { x: 25, y: 22 }, { width: range }, { centred: true })).toEqual({ width: 20, height: 40, centre: { x: 15, y: 20 } })
    expect(cornerDragged(bead, { left: true, top: true }, { x: 5, y: 18 }, { width: range, height: range }, { centred: true })).toEqual({ width: 20, height: 4, centre: { x: 15, y: 20 } })
  })

  it('steps a grid dragged off the part back by whole periods', () => {
    expect(anchorWrapped({ x: -3, y: 85 }, { width: 100, height: 80 }, { width: 8, height: 16 })).toEqual({ x: 5, y: 5 })
  })
})

describe('onCanvas (from a reference image)', () => {
  it('starts at the first Canvas position whose centre is on the picture, off by under a bead', () => {
    const { corner, shift } = onCanvas({ left: 2.7, top: -1.2, across: 20 }, { x: 0, y: 0 })
    expect(corner).toEqual({ row: -1, column: 3 })
    expect(shift.x).toBeCloseTo(0.3)
    expect(shift.y).toBeCloseTo(0.2)
  })
})
