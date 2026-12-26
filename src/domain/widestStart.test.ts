// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { withLayers } from '../testUtils/layerFields'
import { frameIdIn } from '../testUtils/frameId'
import { beadsFromColors, type BeadMap } from './canvas'
import { changeFrame } from './changeFrame'
import { createProject } from './createProject'
import { frameOf } from './layerRecord'
import { parseProjectsFile, serializeProject } from './projectFile'
import type { Project } from './project'
import { rotateFrame } from './rotate'
import { arrowWayOf, frameRowOrder, moveToRow, rowProgressOf } from './rowProgress'
import type { Weave } from './weave'
import { wordChartOf } from './wordChart'

const RED = '#e63746'

const DIAMOND = ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...']

const drawn = (rows: string[]): BeadMap => beadsFromColors(rows.map((row) => [...row].map((bead) => (bead === '#' ? RED : null))))

/** A brick stitch Frame drawn from `rows`: a `#` a bead, a `.` an empty position. */
function framed(rows: string[], weave: Partial<Weave> = {}): Project {
  const base = createProject({ technique: 'brick', beadId: 'toho/cube/1.5mm', size: { width: rows[0]!.length, height: rows.length, unit: 'beads' } })
  return withLayers(base, { frame: { ...frameOf(base)!, ...weave, beads: drawn(rows) } })
}

const order = (project: Project) => frameRowOrder(project, frameIdIn(project))
const moved = (project: Project, row: number) => moveToRow(project, row, frameIdIn(project))
/** Each pass's rows, counted from 1 at the Frame's top. */
const passRows = (project: Project) => Array.from({ length: order(project).count }, (_, pass) => [...new Set(order(project).positionsOf(pass).map(({ row }) => row + 1))].sort((a, b) => a - b))
const rowsWoven = (project: Project) => passRows(project).flat()
const sides = (project: Project) => wordChartOf(project, frameIdIn(project))!.rows.map((row) => row.marker).join('')
const turned = (project: Project, quarters: number) => {
  let each = project
  for (let turn = 0; turn < quarters; turn += 1) each = rotateFrame(each, frameIdIn(each))!
  return each
}
const without = (project: Project, index: number) => {
  const result = changeFrame(project, { removeLine: { axis: 'row', index } }, frameIdIn(project))
  if (result.kind !== 'changed') throw new Error(result.kind)
  return result.project
}

describe('brick stitch starts at the widest row (ticket 1507)', () => {
  it('goes from the widest row up to the top, then from the row under it down', () => {
    const project = framed(DIAMOND)

    expect(rowsWoven(project)).toEqual([4, 3, 2, 1, 5, 6, 7])
    // The chart numbers them as woven (ticket 1508): 1 the widest row.
    expect(wordChartOf(project, frameIdIn(project))!.rows.map((row) => row.number)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('starts the first row down where the first row started, the other end of the thread hanging there', () => {
    const project = framed(DIAMOND)
    const chart = wordChartOf(project, frameIdIn(project))!

    expect(sides(project)).toBe('LRLRLRL')
    expect(chart.rows.map((row) => !!row.otherEnd)).toEqual([false, false, false, false, true, false, false])
    // Two rows up, so the alternation and the other end differ.
    const uneven = framed(['###', '###', '####', '###'].map((row) => row.padEnd(4, '.')))
    expect(sides(uneven)).toBe('LRLL')
  })

  it.each([
    ['a rectangle', ['###', '###', '###']],
    ['a shape widest at its bottom', ['.#.', '.#.', '###']],
    ['a shape as wide at its bottom as higher up', ['###', '.#.', '###']],
  ])('keeps the order of %s', (_name, rows) => {
    const project = framed(rows)

    expect(rowsWoven(project)).toEqual([3, 2, 1])
    expect(order(project).fromLast).toBe(true)
    expect(sides(project)).toBe('LRL')
  })

  it('counts gaps into a row\'s width', () => {
    expect(rowsWoven(framed(['#...#', '.###.', '..#..']))).toEqual([1, 2, 3])
  })

  it('weaves a shape widest at its top downward, with no other end to take', () => {
    const project = framed(['#####', '.###.', '..#..'])

    expect(rowsWoven(project)).toEqual([1, 2, 3])
    expect(order(project).otherEndFrom).toBeUndefined()
    expect(sides(project)).toBe('LRL')
    expect(arrowWayOf(project, frameIdIn(project))).toBe('down')
  })

  it.each([0, 1])('goes from the widest block of a Drop of 2, the blocks kept whole, stagger start %i', (staggerStart) => {
    const rows = ['..##..', '..##..', '.####.', '######', '.####.', '..##..', '..##..', '..##..']
    const project = framed(rows, { techniqueSettings: { brickDrop: 2 }, staggerStart })

    expect(passRows(project)).toEqual(staggerStart === 0 ? [[3, 4], [1, 2], [5, 6], [7, 8]] : [[4, 5], [2, 3], [1], [6, 7], [8]])
    expect(sides(project)).toBe(staggerStart === 0 ? 'LRLR' : 'LRLLR')
  })

  it.each([
    [0, [[4, 5, 6], [1, 2, 3], [7]]],
    [1, [[3, 4, 5], [1, 2], [6, 7]]],
  ])('goes from the widest block of a Drop of 3, stagger start %i', (staggerStart, passes) => {
    expect(passRows(framed(DIAMOND, { techniqueSettings: { brickDrop: 3 }, staggerStart }))).toEqual(passes)
  })

  it.each([0, 1, 2, 3])('keeps the order with empty edge rows, after %i quarter turns', (quarters) => {
    const project = turned(framed(['.......', ...DIAMOND, '.......']), quarters)

    expect(rowsWoven(project)).toEqual([5, 4, 3, 2, 6, 7, 8])
  })

  it('points the arrows the way the rows run, down once the upper half is woven', () => {
    const project = framed(DIAMOND)
    const ways = [0, 2, 3, 4, 7].map((pass) => arrowWayOf(moved(project, pass), frameIdIn(project)))

    expect(ways).toEqual(['up', 'up', 'down', 'down', 'down'])
  })

  it('keeps the start of a Frame saved with rows done before file version 22: the whole Frame\'s bottom row', () => {
    const earlier = JSON.parse(serializeProject(moved(framed(DIAMOND), 1)))
    earlier.version = 21
    delete earlier.projects[0].layers[1].rowStart
    const [opened] = parseProjectsFile(JSON.stringify(earlier)).projects

    expect(rowsWoven(opened!)).toEqual([7, 6, 5, 4, 3, 2, 1])
  })

  // Passes woven: rows 4, 3, 2, 1 and then 5.
  it.each([
    ['a finished row above the start', 1, 4, [3, 2, 1, 4, 5, 6]],
    ['the start itself', 3, 4, [3, 2, 1, 4, 5, 6]],
    ['a finished row below the start', 4, 4, [4, 3, 2, 1, 5, 6]],
    ['a row not yet woven', 6, 5, [4, 3, 2, 1, 5, 6]],
  ])('removes %s across the turn, the finished rows staying finished', (_name, index, progress, rows) => {
    const removed = without(moved(framed(DIAMOND), 5), index)

    expect(rowProgressOf(removed, frameIdIn(removed))).toBe(progress)
    expect(rowsWoven(removed)).toEqual(rows)
  })

  it('moves a removed start at the top row on to the row under it', () => {
    const started = moved(framed(['...', '###', '.#.', '.#.']), 2)

    expect(rowsWoven(without(started, 1))).toEqual([2, 3])
    expect(rowProgressOf(without(started, 1), frameIdIn(started))).toBe(1)
  })

  it('keeps the start when a wider row is painted after the first Row done', () => {
    const started = moved(framed(['.#.', '###', '.#.', '.#.']), 1)
    const wider = withLayers(started, { frame: { ...frameOf(started)!, beads: drawn(['.#.', '.#.', '.#.', '###']) } })

    expect(rowsWoven(wider)).toEqual([2, 1, 3, 4])
    expect(rowProgressOf(wider, frameIdIn(wider))).toBe(1)
  })

  it('keeps the progress and the start when removing a column moves the widest row', () => {
    // Without its first column the bottom row is narrower than the top one.
    const project = moved(framed(['.###', '.##.', '###.']), 1)
    const result = changeFrame(project, { removeLine: { axis: 'column', index: 0 } }, frameIdIn(project))
    const removed = result.kind === 'changed' ? result.project : project

    expect(frameOf(removed)!.columns).toBe(3)
    expect(rowsWoven(removed)).toEqual([3, 2, 1])
    expect(rowProgressOf(removed, frameIdIn(removed))).toBe(1)
  })

  it('goes back a row from below the start to the top row', () => {
    const back = moved(moved(framed(DIAMOND), 5), 3)

    expect(order(back).positionsOf(rowProgressOf(back, frameIdIn(back)))[0]!.row).toBe(0)
  })
})
