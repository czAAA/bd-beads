import { describe, expect, it } from 'vitest'
import { frameIdIn } from '../testUtils/frameId'
import { withLayers } from '../testUtils/layerFields'
import { changeFrame } from './changeFrame'
import { fringeLayout, SECOND_EARRING_COLUMN } from './frameLayout'
import { frameLayoutOf, isPair, settingsOf } from './frameShape'
import { shapedFrame } from './frameGeometryOf'
import { frameOf } from './layerRecord'
import { layerSheet } from './layers'
import { counterparts, MIRROR_OFF, type MirrorSetting } from './mirror'
import { designSizes, starterBeadCount, starterById, starterProject } from './starters'
import { findBead } from './beads'
import { frameRowOrder } from './rowProgress'
import type { Technique } from './weave'
import { wordChartOf } from './wordChart'

// A pair of earrings: one Fringe earring Frame with two earrings side by side; Mirror lays the second as the first's
// reflection, Repeat as its copy.
const beadId = 'miyuki/delica/11-0'
const asDesigned = (id: Parameters<typeof starterById>[0]) => ({ sizes: designSizes(starterById(id)) })
const pairProject = () => starterProject(starterById('vFringe'), { name: 'Drop', beadId, ...asDesigned('vFringe') })
const inMode = (mode: MirrorSetting['mode']): MirrorSetting => ({ ...MIRROR_OFF, mode, axes: { ...MIRROR_OFF.axes, leftRight: true }, place: { layer: 'frame' } })
const second = (column: number) => column + SECOND_EARRING_COLUMN

describe('a pair of earrings', () => {
  it('lays two earrings side by side in one layout, the second named from its own columns', () => {
    const settings = { topWidth: 7, topRows: 6, fringeStyle: 'v' as const, fringeLength: 12 }
    const [one, two] = [fringeLayout(settings), fringeLayout({ ...settings, pair: true })]
    expect(two.positions).toHaveLength(one.positions.length * 2)
    expect(two.pair).toEqual({ x: 10, y: 0 })
    expect(one.pair).toBeUndefined()
    expect(new Set(two.positions.map(({ row, column }) => `${row}:${column}`)).size).toBe(two.positions.length)
    expect(two.width).toBeCloseTo(one.width + 10, 6)
  })

  it('is what an Earring Starter makes: a pair, counted by one earring', () => {
    const project = pairProject()
    expect(isPair(frameOf(project)!)).toBe(true)
    expect(settingsOf(frameOf(project)!)).toMatchObject({ pair: true })
    expect(starterBeadCount(starterById('vFringe'), asDesigned('vFringe'), findBead(beadId)!)).toBe(88)
  })

  it('writes its rows earring by earring, the strands counted again for the second', () => {
    const project = pairProject()
    const order = frameRowOrder(project, frameIdIn(project))
    const steps = Array.from({ length: order.count }, (_unused, pass) => order.stepOf!(pass)!)
    expect(new Set(steps.flatMap((step) => (step.kind === 'row' ? [step.part] : [])))).toEqual(new Set([1, 2]))
    expect(steps.filter((step) => step.kind === 'strand').map((step) => step.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 1, 2, 3, 4, 5, 6, 7])
  })

  it('weaves a Long V\'s beads once each, its tops from the base row up, two rows a pass, and its strands from the top down (tickets 1431, 1438)', () => {
    const project = starterProject(starterById('longV'), { name: 'Drop', beadId, ...asDesigned('longV') })
    const order = frameRowOrder(project, frameIdIn(project))
    const passes = Array.from({ length: order.count }, (_unused, pass) => order.positionsOf(pass))
    const at = ({ row, column }: { row: number; column: number }) => `${row}:${column}`
    expect(passes.flat().map(at).sort()).toEqual(frameLayoutOf(frameOf(project)!)!.positions.map(at).sort())
    const strand = passes.find((beads) => beads[0]!.row === 1000)!
    expect(strand.map(({ row }) => row)).toEqual(Array.from({ length: 28 }, (_unused, bead) => 1000 + bead))
    expect(passes[0]!.map(at)).toEqual([0, 1].flatMap((row) => Array.from({ length: 11 }, (_unused, column) => `${row}:${column}`)))
  })

  it.each((['diamondTop', 'arrowheadTop', 'longDiamond'] as const).flatMap((id) => (['brick', 'loom', 'peyote'] as const).map((technique) => [technique, id] as const)))('weaves a %s %s\'s beads once each: its widest row, up to its point, then down from it to its lowest, then its strands (tickets 1433, 1434, 1435)', (technique, id) => {
    const project = starterProject(starterById(id), { name: 'Drop', beadId, ...asDesigned(id), weave: { technique } })
    // Upright: a peyote Project's Canvas starts turned.
    const layout = frameLayoutOf({ ...shapedFrame(project, frameIdIn(project)), quarterTurns: 0 })!
    const heights = new Map(layout.positions.map(({ row, column, y }) => [`${row}:${column}`, y]))
    const order = frameRowOrder(project, frameIdIn(project))
    const passes = Array.from({ length: order.count }, (_unused, pass) => order.positionsOf(pass))
    expect(passes.flat().map(({ row, column }) => `${row}:${column}`).sort()).toEqual([...heights.keys()].sort())
    const rows = passes.filter((beads) => beads[0]!.row < 1000 && beads[0]!.column < SECOND_EARRING_COLUMN)
    expect(rows[0]).toHaveLength({ diamondTop: 9, arrowheadTop: 17, longDiamond: 15 }[id])
    const middle = rows.map((beads) => beads.reduce((sum, { row, column }) => sum + heights.get(`${row}:${column}`)!, 0) / beads.length)
    // Four Lower rows leave 13 strands in brick stitch, 9 where each takes a bead off both sides.
    const strands = { diamondTop: 9, arrowheadTop: technique === 'brick' ? 13 : 9, longDiamond: 15 }[id]
    const turn = rows.findIndex((beads) => beads[0]!.row >= 500)
    expect(middle.slice(0, turn).every((y) => y <= middle[0]!)).toBe(true)
    // Going down, every pass lies under the one before.
    expect(middle.slice(turn).every((y, at) => y > (at ? middle[turn + at - 1]! : middle[0]!))).toBe(true)
    expect(wordChartOf(project, frameIdIn(project))).toMatchObject({ start: id === 'longDiamond' ? 'lowestWidest' : 'widest', earrings: 'copy', rows: { length: rows.length + strands } })
  })

  describe('under the Mirror', () => {
    const project = pairProject()
    const sheetOf = () => layerSheet(project, frameIdIn(project))

    it('in Mirror mode lays a bead of the first earring on the reflected place of the second', () => {
      const result = counterparts(sheetOf(), inMode('mirror'), [{ row: 1000, column: 0 }])
      expect(result.positions.map(({ row, column }) => [row, column])).toEqual([[1000, 0], [1000, second(6)]])
      expect(result.dropped).toBe(0)
    })

    it('in Repeat mode lays it on the same place of the second, and a second\'s bead back on the first', () => {
      expect(counterparts(sheetOf(), inMode('repeat'), [{ row: 1000, column: 0 }]).positions.map(({ column }) => column)).toEqual([0, second(0)])
      expect(counterparts(sheetOf(), inMode('repeat'), [{ row: 1000, column: second(2) }]).positions.map(({ column }) => column)).toEqual([second(2), 2])
    })

    it.each(['vFringe', 'longV', 'diamondTop', 'arrowheadTop', 'longDiamond'])('lands every counterpart of every bead of a %s, in both modes', (id) => {
      const pair = starterProject(starterById(id), { name: 'Drop', beadId, ...asDesigned(id) })
      const sheet = layerSheet(pair, frameIdIn(pair))
      for (const mode of ['mirror', 'repeat'] as const) {
        for (const { row, column } of frameLayoutOf(frameOf(pair)!)!.positions) expect(counterparts(sheet, inMode(mode), [{ row, column }]).dropped).toBe(0)
      }
    })
  })

  describe('with a Slanted fringe, the second earring the first\'s reflection (ticket 1432)', () => {
    const settings = { topWidth: 4, topRows: 4, fringeStyle: 'slanted', fringeLength: 12, fringeStep: 3 } as const
    const slanted = (technique: Technique = 'brick', pair = true) => {
      const open = pairProject()
      const made = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { ...settings, topWidth: technique === 'peyote' ? 5 : 4, ...(pair ? { pair } : {}) }, centre: { row: 20, column: 20 }, weave: { technique } } }, frameIdIn(open))
      if (made.kind !== 'changed') throw new Error(made.kind)
      return made.project
    }
    const landed = (project: ReturnType<typeof slanted>, mode: MirrorSetting['mode'], row: number, column: number) => {
      const { positions, dropped } = counterparts(layerSheet(project, frameIdIn(project)), inMode(mode), [{ row, column }])
      return { on: positions.slice(1).map((each) => [each.row, each.column]), dropped }
    }

    it.each(['brick', 'peyote', 'loom'] as const)('is exact under Mirror mode across a %s pair', (technique) => {
      const project = slanted(technique)
      const positions = frameLayoutOf(shapedFrame(project, frameIdIn(project)))!.positions
      expect(positions.filter(({ row, column }) => {
        const { on, dropped } = landed(project, 'mirror', row, column)
        return dropped > 0 || on.length !== 1 || (on[0]![1]! >= SECOND_EARRING_COLUMN) === (column >= SECOND_EARRING_COLUMN)
      })).toEqual([])
      expect(landed(slanted(), 'mirror', 1011, 3)).toEqual({ on: [[1011, second(0)]], dropped: 0 })
    })

    it('takes the first\'s beads strand by strand in Repeat mode, dropping those past the end of a shorter strand', () => {
      // The strands hold 3, 6, 9, 12 beads and 12, 9, 6, 3.
      expect(landed(slanted(), 'repeat', 1005, 2)).toEqual({ on: [[1005, second(2)]], dropped: 0 })
      expect(landed(slanted(), 'repeat', 1006, 2)).toEqual({ on: [], dropped: 1 })
      expect(landed(slanted(), 'repeat', 1002, second(0))).toEqual({ on: [[1002, 0]], dropped: 0 })
      expect(landed(slanted(), 'repeat', 1003, second(0))).toEqual({ on: [], dropped: 1 })
    })

    it('skips a mirrored bead with no position under Mirror inside one earring', () => {
      expect(landed(slanted('brick', false), 'mirror', 1002, 3)).toEqual({ on: [[1002, 0]], dropped: 0 })
      expect(landed(slanted('brick', false), 'mirror', 1003, 3)).toEqual({ on: [], dropped: 1 })
    })

    it.each(['brick', 'peyote', 'loom'] as const)('writes out both %s earrings in the Word chart, each bead once, though painted alike or not at all', (technique) => {
      const project = slanted(technique)
      const alike = withLayers(project, { frame: { ...frameOf(project)!, beads: { 0: { 0: '#ff0000', [second(0)]: '#ff0000' } } }, letters: true, paletteLetters: { '#ff0000': 'A' } })
      for (const each of [project, alike]) {
        const chart = wordChartOf(each, frameIdIn(each))!
        expect(chart).toMatchObject({ start: 'base', earrings: 'two' })
        const counted = chart.rows.flatMap(({ runs }) => runs).reduce((sum, { count }) => sum + count, 0)
        expect(counted).toBe(frameLayoutOf(shapedFrame(each, frameIdIn(each)))!.positions.length)
      }
      const strands = wordChartOf(project, frameIdIn(project))!.rows.filter(({ step }) => step?.kind === 'strand').map(({ runs }) => runs[0]!.count)
      expect(strands).toEqual(technique === 'peyote' ? [1, 3, 6, 9, 12, 12, 9, 6, 3, 1] : [3, 6, 9, 12, 12, 9, 6, 3])
    })
  })

  describe('in the Word chart', () => {
    const lettered = (project: ReturnType<typeof pairProject>, beads: Record<number, Record<number, string>>) =>
      withLayers(project, { frame: { ...frameOf(project)!, beads }, letters: true, paletteLetters: { '#ff0000': 'A', '#0000ff': 'B' } })

    it('is one earring and a note to make it twice, where the second is an exact copy of the first', () => {
      const project = lettered(pairProject(), { 0: { 0: '#ff0000', [second(0)]: '#ff0000' }, 1000: { 3: '#0000ff', [second(3)]: '#0000ff' } })
      const chart = wordChartOf(project, frameIdIn(project))!
      expect(chart.earrings).toBe('copy')
      expect(chart.rows.every((row) => row.step?.kind === 'strand' || (row.step?.kind === 'row' && row.step.part === undefined))).toBe(true)
      expect(chart.rows.filter((row) => row.step?.kind === 'strand')).toHaveLength(7)
    })

    it('writes both earrings, one after the other, where they differ', () => {
      const project = lettered(pairProject(), { 0: { 0: '#ff0000', [second(0)]: '#0000ff' } })
      const chart = wordChartOf(project, frameIdIn(project))!
      expect(chart.earrings).toBe('two')
      expect(chart.rows.filter((row) => row.step?.kind === 'strand')).toHaveLength(14)
    })
  })
})
