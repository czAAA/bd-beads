import { describe, expect, it } from 'vitest'
import { frameIdIn } from '../testUtils/frameId'
import { withLayers } from '../testUtils/layerFields'
import { changeFrame } from './changeFrame'
import { createProject } from './createProject'
import { frameLayoutOf, type FrameSettings, type FrameShapeId } from './frameShape'
import { withFrameSheet } from './frameSheet'
import type { GridPosition } from './grid'
import { frameOf } from './layerRecord'
import { pickUpOf } from './pickUp'
import type { Project } from './project'
import { frameRowOrder, moveToRow } from './rowProgress'
import type { Technique, Weave } from './weave'
import { wordChartOf } from './wordChart'

const [RED, BLUE] = ['#e63746', '#2f6fed']
const LETTERS: Record<string, string> = { [RED]: 'A', [BLUE]: 'B' }

type Paint = (position: GridPosition, at: number) => string | null
/** Runs of one, two and three beads, and an empty one now and then. */
const mixed: Paint = ({ row }, at) => [RED, BLUE, BLUE, RED, RED, RED, null][(at + row * 2) % 7]!

function painted(project: Project, positions: readonly GridPosition[], paint: Paint): Project {
  const beads: Record<number, Record<number, string>> = {}
  positions.forEach((position, at) => {
    const hex = paint(position, at)
    if (hex) (beads[position.row] ??= {})[position.column] = hex
  })
  return withLayers(project, { frame: { ...frameOf(project)!, beads }, letters: true, paletteLetters: LETTERS })
}

function plain(technique: Technique, rows: number, columns: number, techniqueSettings: Weave['techniqueSettings'], paint: Paint = mixed): Project {
  const base = createProject({ technique, beadId: 'toho-cube-1.5mm', size: { width: columns, height: rows, unit: 'beads' } })
  const positions = Array.from({ length: rows * columns }, (_, at) => ({ row: Math.floor(at / columns), column: at % columns }))
  return painted(withLayers(base, { frame: { ...frameOf(base)!, techniqueSettings }, rowProgress: 0 }), positions, paint)
}

function shaped(shape: FrameShapeId, custom: ({ size: number } | { settings: FrameSettings }) & { weave?: Weave }, paint: Paint = mixed): Project {
  const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })
  const open = withFrameSheet(base, undefined, { frame: frameIdIn(base) })
  const placed = changeFrame(open, { custom: { shape, ...custom, centre: { row: 20, column: 20 } } }, frameIdIn(base))
  if (placed.kind !== 'changed') throw new Error('expected a Custom frame')
  return painted(placed.project, frameLayoutOf(frameOf(placed.project)!)!.positions, paint)
}

const earring = (brickDrop: number, paint?: Paint) =>
  shaped('fringeEarring', { settings: { topWidth: 5, topRows: 4, fringeStyle: 'straight', fringeLength: 4 }, weave: { technique: 'brick', techniqueSettings: { brickDrop } } }, paint)

const at = (project: Project, pass: number) => pickUpOf(moveToRow(project, pass, frameIdIn(project)), frameIdIn(project))
const named = (positions: readonly GridPosition[]) => positions.map(({ row, column }) => `${row}:${column}`)

describe('how the current row goes on the needle (ticket 1516)', () => {
  it.each([
    ['loom', plain('loom', 4, 9, undefined)],
    ['peyote, an even count', plain('peyote', 5, 8, { peyoteDrop: 1 })],
    ['peyote, an odd count', plain('peyote', 5, 9, { peyoteDrop: 1 })],
    ['peyote, a Drop of 2', plain('peyote', 5, 8, { peyoteDrop: 2 })],
    ['brick stitch', plain('brick', 5, 8, { brickDrop: 1 })],
    ['brick stitch, a Drop of 2', plain('brick', 8, 7, { brickDrop: 2 })],
    ['brick stitch, a Drop of 3', plain('brick', 9, 7, { brickDrop: 3 })],
    ['an earring', earring(1)],
    ['an earring with a Drop of 2', earring(2)],
    ['a Triangle', shaped('triangle', { size: 4 })],
    ['a Star', shaped('star', { size: 4 })],
    ['a Kite', shaped('kite', { size: 7 })],
  ])('groups its colors as the Word chart writes them, a loom row from its other end: %s', (name, project) => {
    const written = wordChartOf(project, frameIdIn(project))!.rows
    const { count, stepOf } = frameRowOrder(project, frameIdIn(project))
    const passes = Array.from({ length: count }, (_, pass) => pass).filter((pass) => stepOf?.(pass)?.kind !== 'join')
    expect(passes.length).toBeGreaterThan(2)
    for (const pass of passes) {
      const { groups, positions } = at(project, pass)!
      expect(groups.map(({ color, positions: beads }) => ({ count: beads.length, letter: color === null ? undefined : LETTERS[color] })), `pass ${pass}`).toEqual(name === 'loom' ? [...written[pass]!.runs].reverse() : written[pass]!.runs)
      expect(groups.flatMap(({ positions: beads }) => beads)).toEqual(positions)
    }
  })

  it('has stitches on a brick stitch Drop alone: one a stack on the ladder, then the first two stacks in one', () => {
    const red = () => RED
    const drop2 = plain('brick', 8, 4, { brickDrop: 2 }, red)
    expect(at(drop2, 0)!.stitches!.map((stitch) => stitch.length)).toEqual([2, 2, 2, 2])
    expect(at(drop2, 1)!.stitches!.map((stitch) => stitch.length)).toEqual([4, 2, 2])
    expect(at(plain('brick', 9, 4, { brickDrop: 3 }, red), 1)!.stitches!.map((stitch) => stitch.length)).toEqual([6, 3, 3])
    expect(at(earring(2, red), 0)!.stitches![0]).toHaveLength(2)
    expect(at(earring(2, red), 1)!.stitches![0]).toHaveLength(4)

    expect(at(plain('brick', 4, 4, { brickDrop: 1 }, red), 1)!.stitches).toBeUndefined()
    expect(at(plain('peyote', 4, 4, { peyoteDrop: 2 }, red), 1)!.stitches).toBeUndefined()
  })

  it('picks up only the painted beads of a stack, and an empty stack takes no stitch', () => {
    // The Frame's middle block, whose stacks at the second column are empty and at the third half empty.
    const project = plain('brick', 6, 5, { brickDrop: 2 }, ({ row, column }) => (column === 1 || (column === 2 && row % 2 === 0) ? null : RED))
    const { stitches } = at(project, 1)!
    expect(stitches!.map((stitch) => stitch.length).sort()).toEqual([1, 2, 4])
    expect(named(stitches!.flat()).some((name) => name.endsWith(':1'))).toBe(false)
  })

  it('is none for a join, or once every row is done', () => {
    const chain = shaped('kaleidocycle', { size: 3 })
    const { count, stepOf } = frameRowOrder(chain, frameIdIn(chain))
    const join = Array.from({ length: count }, (_, pass) => pass).find((pass) => stepOf!(pass)!.kind === 'join')!
    expect(at(chain, join)).toBeUndefined()
    expect(at(plain('loom', 3, 3, undefined), 3)).toBeUndefined()
  })
})
