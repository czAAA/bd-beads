import { describe, expect, it } from 'vitest'
import { fringeLayout, fringePointRows, type FringeTop } from '../frameLayout'
import { foxEarring } from './foxEarring'
import type { Role } from './roles'

const DELICA = 1.6 / 1.3
const BRICK: FringeTop = { lines: 'shiftedRows', drop: 1, twoPasses: false }
const LOOM: FringeTop = { lines: 'rows', drop: 1, twoPasses: false }
const PEYOTE: FringeTop = { lines: 'columns', drop: 1, twoPasses: true }

/** A single earring at a Width with its whole point, its roles by position key. */
function fox(topWidth: number, fringeStyle: 'straight' | 'v' = 'straight', top: FringeTop = BRICK, topRows = topWidth, pair = false) {
  const fringeLength = 2 * topWidth + 2
  const layout = fringeLayout({ topWidth, topRows, fringeStyle, fringeLength, pair }, top, DELICA)
  const roles = foxEarring(layout, { topWidth, fringeLength })
  // The layout is boxed: x runs from its left edge and y down from its top, so measure from the first column and the base row.
  const x0 = Math.min(...layout.positions.filter((p) => p.row >= 1000).map((p) => p.x))
  const base = Math.max(...layout.positions.filter((p) => p.row < 1000).map((p) => p.y))
  return { layout, roles, x0, base, at: layout.positions.map((p, i) => ({ ...p, x: p.x - x0, y: p.y - base, role: roles[i]!.role })) }
}

describe.each([5, 7, 9, 13])('Fox at %i wide', (width) => {
  const { at } = fox(width)
  const top = at.filter((p) => p.row < 1000)

  it('gives every position a role, row and column kept', () => {
    const { layout, roles } = fox(width)
    expect(roles.map(({ row, column }) => [row, column])).toEqual(layout.positions.map(({ row, column }) => [row, column]))
  })

  it('is mirror-symmetric about the middle column', () => {
    const mid = (width - 1) / 2
    for (const p of at) {
      const mate = at.find((q) => Math.abs(q.x - (2 * mid - p.x)) < 1e-6 && Math.abs(q.y - p.y) < 1e-6 && (q.row >= 1000) === (p.row >= 1000))
      expect(mate?.role).toBe(p.role)
    }
  })

  it('puts two dots on the middle line, the amber above the brown, each clear of the tip and the base row', () => {
    const middle = top.filter((p) => Math.abs(p.x - (width - 1) / 2) < 0.51).sort((a, b) => a.y - b.y)
    const roles = middle.map((p) => p.role)
    const first = (role: Role) => roles.indexOf(role)
    expect(first('accent')).toBeGreaterThanOrEqual(0)
    expect(first('body')).toBeGreaterThanOrEqual(0)
    // y grows down, so the sorted list runs from the top of the earring to its base.
    expect(first('accent')).toBeLessThan(first('body'))
    expect(roles.lastIndexOf('accent')).toBeLessThan(roles.indexOf('body'))
    // The tip bead above and the base row below stay dark.
    expect(roles[0]).toBe('ground')
    expect(roles.at(-1)).toBe('ground')
  })

  it('ends the top on one dark bead over a dark base row', () => {
    const highest = Math.min(...top.map((p) => p.y))
    const tip = top.filter((p) => p.y === highest)
    expect(tip).toHaveLength(1)
    expect(tip[0]!.role).toBe('ground')
    const edge = top.filter((p) => p.y === 0)
    expect(edge).toHaveLength(width)
    expect(edge.every((p) => p.role === 'ground')).toBe(true)
  })
})

describe('Fox on a Long V (ticket 1431)', () => {
  const twoDrop = (top: FringeTop): FringeTop => (top.lines === 'rows' ? top : { ...top, drop: 2 })
  const tops = [['brick', BRICK], ['2-drop brick', twoDrop(BRICK)], ['peyote', PEYOTE], ['loom', LOOM]] as const
  const sizes = [
    ['smallest', { topWidth: 3, topRows: 3, fringeLength: 4, fringeStep: 6 }],
    ['default', { topWidth: 11, topRows: 18, fringeLength: 48, fringeStep: 4 }],
    ['largest', { topWidth: 75, topRows: 75, fringeLength: 200, fringeStep: 6 }],
  ] as const

  it.each(tops.flatMap(([topName, top]) => sizes.map(([size, settings]) => [size, topName, settings, top] as const)))('fills the %s in a %s top, the same on both sides, each strand of two beads or more ending in the tip', (_size, _name, settings, top) => {
    const layout = fringeLayout({ ...settings, fringeStyle: 'v' }, top, DELICA)
    const roles = foxEarring(layout, settings)
    expect(roles).toHaveLength(layout.positions.length)
    const at = (x: number, y: number) => `${x.toFixed(3)}:${y.toFixed(3)}`
    const drawn = new Map(layout.positions.map(({ x, y }, index) => [at(x, y), roles[index]!.role]))
    expect(layout.positions.filter(({ x, y }, index) => drawn.get(at(2 * layout.centre.x - x, y)) !== roles[index]!.role)).toEqual([])
    const last = new Map(roles.filter(({ row }) => row > 1000).map(({ column, role }) => [column, role]))
    expect(new Set(last.values())).toEqual(new Set(['tip']))
  })
})

describe('Fox on a Looped fringe (ticket 1436)', () => {
  const tops = [['brick', BRICK, 1.3 / 1.6], ['peyote', PEYOTE, DELICA], ['loom', LOOM, DELICA]] as const
  const sizes = [
    ['smallest', { topWidth: 3, topRows: 3, loopDrop: 0 }],
    ['default', { topWidth: 10, topRows: 10, loopDrop: 0 }],
    ['largest', { topWidth: 75, topRows: 75, loopDrop: 100 }],
  ] as const

  it.each(tops.flatMap(([topName, top, depth]) => sizes.map(([size, settings]) => [size, topName, settings, top, depth] as const)))('fills the %s under a %s top, the same on both sides, darkest in the innermost loop and the tip outermost', (_size, _name, settings, top, depth) => {
    // A peyote Width is odd.
    const topWidth = top === PEYOTE && settings.topWidth % 2 === 0 ? settings.topWidth + 1 : settings.topWidth
    const layout = fringeLayout({ ...settings, topWidth, fringeStyle: 'looped' }, top, depth)
    const roles = foxEarring(layout, { ...settings, topWidth })
    const at = (x: number, y: number) => `${x.toFixed(3)}:${y.toFixed(3)}`
    const drawn = new Map(layout.positions.map(({ x, y }, index) => [at(x, y), roles[index]!.role]))
    expect(layout.positions.filter(({ x, y }, index) => drawn.get(at(2 * layout.centre.x - x, y)) !== roles[index]!.role)).toEqual([])
    const strands = layout.panels.flatMap(({ strand }, panel) => (strand ? [new Set(roles.filter((_role, index) => layout.positions[index]!.panel === panel).map(({ role }) => role))] : []))
    expect([strands[0], strands.at(-1)]).toEqual([new Set(['tip']), new Set(['ground'])])
  })
})

describe('Fox on an Arrowhead top (ticket 1434)', () => {
  const tops = [['brick', BRICK, 1.3 / 1.6, 72], ['peyote', PEYOTE, DELICA, 36], ['loom', LOOM, DELICA, 36], ['2-drop brick', { ...BRICK, drop: 2 }, 1.3 / 1.6, 75]] as const
  const sizes = [['smallest', 5, 1, 4, 3], ['default', 17, 4, 66, 3], ['one row shorter', 17, 3, 66, 3], ['largest', 75, undefined, 200, 3], ['widest base', 75, 1, 200, 1]] as const

  it.each(tops.flatMap(([topName, top, depth, most]) => sizes.map(([size, width, rows, fringeLength, fringeStep]) => [size, topName, width, rows ?? most, fringeLength, fringeStep, top, depth] as const)))('fills the %s on a %s top, the same on both sides, both dots on the top and the tip ending every strand', (_size, _name, topWidth, lowerRows, fringeLength, fringeStep, top, depth) => {
    const given = { topWidth, topRows: Math.min(75, fringePointRows(topWidth, top)), lowerRows, topShape: 'arrowhead', fringeStyle: 'v', fringeLength, fringeStep } as const
    const layout = fringeLayout(given, top, depth)
    const roles = foxEarring(layout, given)
    // An even fringe's dither runs across its middle, as under any even Width: its dark point alone is the same on both sides.
    const even = layout.panels.filter(({ strand }) => strand).length % 2 === 0
    const shown = roles.map(({ row, role }) => (even && row >= 1000 && role !== 'ground' ? 'ombré' : role))
    const at = (x: number, y: number) => `${x.toFixed(3)}:${y.toFixed(3)}`
    const drawn = new Map(layout.positions.map(({ x, y }, index) => [at(x, y), shown[index]!]))
    expect(layout.positions.filter(({ x, y }, index) => drawn.get(at(2 * layout.centre.x - x, y)) !== shown[index]!)).toEqual([])
    const last = new Map(roles.filter(({ row }) => row >= 1000).map(({ column, role }) => [column, role]))
    expect(new Set(last.values())).toEqual(new Set(['tip']))
    expect(new Set(roles.filter(({ row }) => row < 1000).map(({ role }) => role))).toEqual(new Set(['ground', 'body', 'accent']))
  })

  it.each([4, 3])('takes the top\'s dark on down the middle strands with %i Lower rows, never the whole fringe', (lowerRows) => {
    const given = { topWidth: 17, topRows: 17, lowerRows, topShape: 'arrowhead', fringeStyle: 'v', fringeLength: 66, fringeStep: 3 } as const
    const roles = foxEarring(fringeLayout(given, BRICK, 1.3 / 1.6), given)
    const firsts = roles.filter(({ row }) => row === 1000).map(({ role }) => role)
    expect([firsts[0], firsts[Math.floor(firsts.length / 2)], firsts.at(-1)]).toEqual(['body', 'ground', 'body'])
  })
})

describe('Fox on a Slanted fringe (ticket 1432)', () => {
  const tops = [['brick', BRICK, 1.3 / 1.6], ['peyote', PEYOTE, DELICA], ['loom', LOOM, DELICA]] as const
  const sizes = [
    ['smallest', { topWidth: 3, topRows: 3, fringeLength: 4, fringeStep: 6 }],
    ['default', { topWidth: 10, topRows: 10, fringeLength: 95, fringeStep: 3 }],
    ['largest', { topWidth: 75, topRows: 75, fringeLength: 200, fringeStep: 6 }],
  ] as const

  it.each(tops.flatMap(([topName, top, depth]) => sizes.map(([size, settings]) => [size, topName, settings, top, depth] as const)))('fills the %s pair in a %s top, the second earring the first\'s reflection, each strand of two beads or more ending in the tip', (_size, _name, settings, top, depth) => {
    // A peyote Width is odd.
    const topWidth = top === PEYOTE && settings.topWidth % 2 === 0 ? settings.topWidth - 1 : settings.topWidth
    const given = { ...settings, topWidth, fringeStyle: 'slanted' } as const
    const layout = fringeLayout({ ...given, pair: true }, top, depth)
    const roles = foxEarring(layout, given)
    const at = (x: number, y: number) => `${x.toFixed(3)}:${y.toFixed(3)}`
    const drawn = new Map(layout.positions.map(({ x, y }, index) => [at(x, y), roles[index]!.role]))
    expect(layout.positions.filter(({ x, y }, index) => drawn.get(at(2 * layout.centre.x - x, y)) !== roles[index]!.role)).toEqual([])
    const last = new Map(roles.filter(({ row }) => row > 1000).map(({ column, role }) => [column, role]))
    expect(new Set(last.values())).toEqual(new Set(['tip']))
  })
})

describe('Fox on a Diamond top (ticket 1433)', () => {
  const tops = [['brick', BRICK, 1.3 / 1.6, 75], ['peyote', PEYOTE, DELICA, 75], ['loom', LOOM, DELICA, 75], ['2-drop brick', { ...BRICK, drop: 2 }, 1.3 / 1.6, 37]] as const
  const sizes = [['smallest', 3, 4], ['default', 9, 57], ['largest', undefined, 200]] as const

  it.each(tops.flatMap(([topName, top, depth, widest]) => sizes.map(([size, width, fringeLength]) => [size, topName, width ?? widest, fringeLength, top, depth] as const)))('fills the %s on a %s top, the same on both sides, a dark row between its two dots\' sides and the tip ending every strand', (_size, _name, topWidth, fringeLength, top, depth) => {
    const topRows = Math.min(75, fringePointRows(topWidth, top))
    const layout = fringeLayout({ topWidth, topRows, topShape: 'diamond', fringeStyle: 'v', fringeLength }, top, depth)
    const roles = foxEarring(layout, { topWidth, fringeLength })
    const at = (x: number, y: number) => `${x.toFixed(3)}:${y.toFixed(3)}`
    const drawn = new Map(layout.positions.map(({ x, y }, index) => [at(x, y), roles[index]!.role]))
    expect(layout.positions.filter(({ x, y }, index) => drawn.get(at(2 * layout.centre.x - x, y)) !== roles[index]!.role)).toEqual([])
    const last = new Map(roles.filter(({ row }) => row >= 1000).map(({ column, role }) => [column, role]))
    expect(new Set(last.values())).toEqual(new Set(['tip']))
    if (topWidth < 9) return
    // The amber dot lies over the widest row and the brown one mostly under it.
    const base = layout.positions.find(({ row }) => row === 0)!.y
    const middle = (role: Role) => {
      const ys = layout.positions.flatMap(({ row, y }, index) => (row < 1000 && roles[index]!.role === role ? [y] : []))
      return ys.reduce((sum, y) => sum + y, 0) / ys.length
    }
    expect(middle('accent')).toBeLessThan(base)
    expect(middle('body')).toBeGreaterThan(base)
  })
})

describe('Fox on a Long diamond (ticket 1435)', () => {
  const tops = [['brick', BRICK, 1.3 / 1.6, 75], ['peyote', PEYOTE, DELICA, 75], ['loom', LOOM, DELICA, 75], ['2-drop brick', { ...BRICK, drop: 2 }, 1.3 / 1.6, 37]] as const
  const sizes = [['smallest', 3, 0, 4, 1], ['default', 15, 14, 70, 28], ['largest', undefined, 60, 200, 100]] as const

  it.each(tops.flatMap(([topName, top, depth, widest]) => sizes.map(([size, width, bodyRows, fringeLength, tailLength]) => [size, topName, width ?? widest, bodyRows - (bodyRows % (2 * top.drop)), fringeLength, tailLength, top, depth] as const)))('fills the %s on a %s top, the same on both sides, both dots on the top and the tip ending every strand', (_size, _name, topWidth, bodyRows, fringeLength, tailLength, top, depth) => {
    const given = { topWidth, topRows: Math.min(75, fringePointRows(topWidth, top)), bodyRows, topShape: 'longDiamond', fringeStyle: 'tail', fringeLength, tailLength } as const
    const layout = fringeLayout(given, top, depth)
    const roles = foxEarring(layout, given)
    const at = (x: number, y: number) => `${x.toFixed(3)}:${y.toFixed(3)}`
    const drawn = new Map(layout.positions.map(({ x, y }, index) => [at(x, y), roles[index]!.role]))
    expect(layout.positions.filter(({ x, y }, index) => drawn.get(at(2 * layout.centre.x - x, y)) !== roles[index]!.role)).toEqual([])
    const last = new Map(roles.filter(({ row }) => row >= 1000).map(({ column, role }) => [column, role]))
    expect(new Set(last.values())).toEqual(new Set(['tip']))
    if (topWidth < 9) return
    expect(new Set(roles.filter(({ row }) => row < 1000).map(({ role }) => role))).toEqual(new Set(['ground', 'body', 'accent']))
  })
})

describe('Fox strands', () => {
  it('carries the dark down the middle as a point and ends every strand in the crystal tip', () => {
    const { at } = fox(9)
    const strand = (column: number) => at.filter((p) => p.row >= 1000 && p.column === column).sort((a, b) => a.row - b.row)
    expect(strand(4)[0]!.role).toBe('ground')
    expect(strand(0)[0]!.role).toBe('body')
    for (const column of [0, 4, 8]) expect(strand(column).at(-1)!.role).toBe('tip')
  })

  it('follows a V: the last bead of a short strand is already the tip', () => {
    const { at } = fox(9, 'v')
    const outer = at.filter((p) => p.row >= 1000 && p.column === 0)
    expect(outer.at(-1)!.role).toBe('tip')
  })

  it('draws the same on both earrings of a pair', () => {
    const { at, layout } = fox(7, 'straight', BRICK, 7, true)
    const first = at.filter((p) => p.column < 1000)
    const second = at.filter((p) => p.column >= 1000)
    expect(second).toHaveLength(first.length)
    for (const p of first) {
      const mate = second.find((q) => q.row === p.row && q.column === p.column + 1000)
      expect(mate?.role).toBe(p.role)
    }
    expect(layout.pair).toBeDefined()
  })

  it.each([
    ['loom', LOOM],
    ['peyote', PEYOTE],
  ] as const)('also reads a %s top by its bead centres', (_name, top) => {
    const { at } = fox(9, 'straight', top, 5)
    expect(at.some((p) => p.row < 1000 && p.role === 'accent')).toBe(true)
  })
})
