// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { withLayers, type LayersChange } from '../testUtils/layerFields'
import { frameIdIn } from '../testUtils/frameId'
import { beadsFromColors, type BeadMap } from './canvas'
import { changeFrame } from './changeFrame'
import { createProject } from './createProject'
import { deleteAll } from './drawing'
import { frameOf } from './layerRecord'
import { parseProjectsFile, serializeProject } from './projectFile'
import type { Project } from './project'
import { removeLineQuestion } from './removeLine'
import { rotateFrame } from './rotate'
import { frameRowOrder, moveToRow, resetRowProgress, rowPassesOf, rowProgressOf } from './rowProgress'
import type { Technique, Weave } from './weave'
import { wordChartOf } from './wordChart'

const RED = '#e63746'

/** A Frame drawn from `rows`: a `#` a bead, a `.` an empty position. */
function framed(technique: Technique, rows: string[], frame: Partial<Weave> = {}): Project {
  const base = createProject({ technique, beadId: 'toho/cube/1.5mm', size: { width: rows[0]!.length, height: rows.length, unit: 'beads' } })
  return withLayers(base, { frame: { ...frameOf(base)!, ...frame, beads: drawn(rows) } })
}

const drawn = (rows: string[]): BeadMap => beadsFromColors(rows.map((row) => [...row].map((bead) => (bead === '#' ? RED : null))))

const redrawn = (project: Project, rows: string[], change: LayersChange = {}): Project => withLayers(project, { frame: { ...frameOf(project)!, beads: drawn(rows) }, ...change })

const order = (project: Project) => frameRowOrder(project, frameIdIn(project))
const moved = (project: Project, row: number) => moveToRow(project, row, frameIdIn(project))
const passes = (project: Project) => Array.from({ length: order(project).count }, (_, pass) => order(project).positionsOf(pass))
const sizes = (project: Project) => passes(project).map((pass) => pass.length)
const rowsWoven = (project: Project) => passes(project).map((pass) => pass[0]!.row)
const chartSizes = (project: Project) => wordChartOf(project, frameIdIn(project))!.rows.map((row) => row.runs.reduce((sum, run) => sum + run.count, 0))

/** The beads ringed at each pass, as the Frame draws them. */
function ringed(project: Project): number[] {
  const { rows, columns } = frameOf(project)!
  return Array.from({ length: order(project).count }, (_, pass) => {
    const at = rowPassesOf(moved(project, pass), frameIdIn(project))
    let beads = 0
    for (let row = 0; row < rows; row += 1) for (let column = 0; column < columns; column += 1) if (at(row, column) === 'current') beads += 1
    return beads
  })
}

describe('empty edges (ticket 1506)', () => {
  it.each([
    ['right', 0],
    ['right', 1],
    ['left', 0],
    ['left', 1],
  ])('weaves 7 painted columns of a peyote Frame 8 wide as 7, the %s one empty, stagger start %i', (side, staggerStart) => {
    const row = side === 'right' ? '#######.' : '.#######'
    const project = framed('peyote', [row, row, row], { staggerStart })
    const expected = [7, 4, 3, 4, 3]

    expect(sizes(project)).toEqual(expected)
    expect(ringed(project)).toEqual(expected)
    expect(chartSizes(project)).toEqual(expected)
  })

  it('neither rings nor counts an empty edge row, so the first pass is the first painted one', () => {
    const rows = ['....', '####', '#..#', '####', '....']
    expect(rowsWoven(framed('loom', rows))).toEqual([1, 2, 3])
    expect(rowsWoven(framed('brick', rows))).toEqual([3, 2, 1])
    // Empty positions inside the painted box still count.
    expect(ringed(framed('loom', rows))).toEqual([4, 4, 4])
  })

  it('weaves a Frame with no beads whole', () => {
    expect(sizes(framed('loom', ['...', '...']))).toEqual([3, 3])
  })

  it('follows the beads until the first row is done', () => {
    const project = framed('loom', ['....', '.##.', '....'])
    expect(sizes(project)).toEqual([2])
    expect(sizes(redrawn(project, ['####', '.##.', '....']))).toEqual([4, 4])
  })
})

describe('the start (ticket 1506)', () => {
  const narrow = ['.....', '.###.', '.###.', '.....']

  it('stays when a wider row is painted after the first Row done, the row behind the start woven last', () => {
    const started = moved(framed('brick', narrow), 1)
    const wider = redrawn(started, ['.....', '.###.', '.###.', '#####'])

    expect(rowsWoven(wider)).toEqual([2, 1, 3])
    expect(sizes(wider)).toEqual([5, 5, 5])
    expect(rowProgressOf(wider, frameIdIn(wider))).toBe(1)
  })

  it('leaves the finished pass alone when a Drop block gains a row behind the start', () => {
    const project = framed('brick', ['###', '###', '###', '...'], { techniqueSettings: { brickDrop: 2 } })
    const started = moved(project, 1)
    const more = redrawn(started, ['###', '###', '###', '###'])

    expect(passes(more)[0]).toEqual(passes(started)[0])
    expect(sizes(more)).toEqual([3, 6, 3])
  })

  it('is chosen again after Reset progress, once no row is done, and after Delete all', () => {
    const wider = redrawn(moved(framed('brick', narrow), 1), ['.....', '.###.', '.###.', '#####'])

    expect(rowsWoven(resetRowProgress(wider, frameIdIn(wider)))).toEqual([3, 2, 1])
    expect(rowsWoven(moved(wider, 0))).toEqual([3, 2, 1])
    expect(frameOf(deleteAll(wider))!.rowStart).toBeUndefined()
  })

  it('keeps the end a peyote Frame is woven from, and its side, when an even count becomes odd', () => {
    const started = moved(framed('peyote', ['####.', '####.', '####.']), 1)
    const before = order(started)
    const wider = redrawn(started, ['#####', '#####', '#####'])

    expect(order(wider).fromLast).toBe(before.fromLast)
    expect(order(wider).backwardOf!(0)).toBe(before.backwardOf!(0))
  })

  it('belongs to the Frame: turning it moves neither the start bead nor the count, and only the letter follows', () => {
    const project = moved(framed('brick', ['###', '###']), 1)
    const half = rotateFrame(rotateFrame(project, frameIdIn(project))!, frameIdIn(project))!

    expect(passes(half)).toEqual(passes(project))
    const sides = (each: Project) => wordChartOf(each, frameIdIn(each))!.rows.map((row) => row.marker)
    expect(sides(project)).toEqual(['L', 'R'])
    expect(sides(half)).toEqual(['R', 'L'])
  })

  it('moves with the rows as one before it is removed, and on to the next row where it is removed itself', () => {
    const project = moved(framed('loom', ['###', '###', '###', '###']), 2)
    const removed = (index: number) => {
      const result = changeFrame(project, { removeLine: { axis: 'row', index } }, frameIdIn(project))
      return result.kind === 'changed' ? result.project : project
    }

    expect(frameOf(removed(0))!.rowStart!.row).toBe(0)
    expect(rowsWoven(removed(0))).toEqual([0, 1, 2])
    expect(rowProgressOf(removed(0), frameIdIn(project))).toBe(1)
    const upward = moved(framed('brick', ['###', '###', '###', '###']), 2)
    const without = changeFrame(upward, { removeLine: { axis: 'row', index: 3 } }, frameIdIn(upward))
    expect(without.kind === 'changed' && rowsWoven(without.project)).toEqual([2, 1, 0])
  })

  it('numbers the row Remove row asks about among the woven ones', () => {
    const project = moved(framed('loom', ['...', '###', '###', '...']), 2)
    const selection = { layer: frameIdIn(project), top: 2, left: 0, rows: 1, columns: 3, cells: [] }

    expect(removeLineQuestion(project, selection, frameIdIn(project))).toMatchObject({ kind: 'finished-row', rows: { first: 2, last: 2 } })
  })

  it('is saved with the Frame, and a Frame saved with rows done before it keeps the whole Frame until reset', () => {
    const project = moved(framed('loom', ['...', '.#.', '...']), 1)
    const [reopened] = parseProjectsFile(serializeProject(project)).projects
    expect(frameOf(reopened!)!.rowStart).toEqual(frameOf(project)!.rowStart)

    const earlier = JSON.parse(serializeProject(project))
    earlier.version = 21
    delete earlier.projects[0].layers[1].rowStart
    const [opened] = parseProjectsFile(JSON.stringify(earlier)).projects
    expect(sizes(opened!)).toEqual([3, 3, 3])
    expect(rowProgressOf(opened!, frameIdIn(opened!))).toBe(1)
    expect(sizes(resetRowProgress(opened!, frameIdIn(opened!)))).toEqual([1])
  })
})
