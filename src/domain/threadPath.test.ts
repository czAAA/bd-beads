import { describe, expect, it } from 'vitest'
import { frameIdIn } from '../testUtils/frameId'
import { withLayers } from '../testUtils/layerFields'
import { changeFrame } from './changeFrame'
import { createProject } from './createProject'
import { frameGeometryOf } from './frameGeometryOf'
import type { FrameSettings, FrameShapeId } from './frameShape'
import { withFrameSheet } from './frameSheet'
import type { GridPosition } from './grid'
import { frameOf } from './layerRecord'
import type { Project } from './project'
import { frameRowOrder, moveToRow } from './rowProgress'
import { threadPathOf } from './threadPath'
import type { Technique, Weave } from './weave'

const RED = '#e63746'
type Empty = (position: GridPosition) => boolean
const none: Empty = () => false

function painted(project: Project, positions: readonly GridPosition[], empty: Empty, fields = {}): Project {
  const beads: Record<number, Record<number, string>> = {}
  for (const position of positions) if (!empty(position)) (beads[position.row] ??= {})[position.column] = RED
  return withLayers(project, { frame: { ...frameOf(project)!, ...fields, beads } })
}

function plain(technique: Technique, rows: number, columns: number, { drop = 1, empty = none, quarterTurns }: { drop?: number; empty?: Empty; quarterTurns?: 1 | 2 | 3 } = {}): Project {
  const techniqueSettings = technique === 'loom' ? undefined : { [technique === 'brick' ? 'brickDrop' : 'peyoteDrop']: drop }
  const base = createProject({ technique, beadId: 'toho-cube-1.5mm', size: { width: columns, height: rows, unit: 'beads' } })
  const positions = Array.from({ length: rows * columns }, (_, at) => ({ row: Math.floor(at / columns), column: at % columns }))
  return painted(withLayers(base, { rowProgress: 0 }), positions, empty, { techniqueSettings, quarterTurns })
}

function shaped(shape: FrameShapeId, custom: ({ size: number } | { settings: FrameSettings }) & { weave?: Weave }): Project {
  const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })
  const placed = changeFrame(withFrameSheet(base, undefined, { frame: frameIdIn(base) }), { custom: { shape, ...custom, centre: { row: 20, column: 20 } } }, frameIdIn(base))
  if (placed.kind !== 'changed') throw new Error('expected a Custom frame')
  return painted(placed.project, frameGeometryOf(placed.project, frameIdIn(placed.project)).positions(), none)
}

const earring = (settings: FrameSettings = {}) =>
  shaped('fringeEarring', { settings: { topWidth: 5, topRows: 4, fringeStyle: 'straight', fringeLength: 4, ...settings }, weave: { technique: 'brick', techniqueSettings: { brickDrop: 1 } } })

const pathAt = (project: Project, pass: number) => threadPathOf(moveToRow(project, pass, frameIdIn(project)), frameIdIn(project))

/** The painted beads the thread goes through one after another, as "row:column": those it lies well inside, not along
 * the edge of. */
function beadsOn(project: Project, pass: number): string[][] {
  const [geometry, frame] = [frameGeometryOf(project, frameIdIn(project)), frameOf(project)!]
  const laid = geometry.positions().filter(({ row, column }) => frame.beads[row]?.[column]).map((position) => ({ name: `${position.row}:${position.column}`, ...geometry.place(position)! }))
  const beadAt = (x: number, y: number) =>
    laid.find(({ box, angle }) => {
      const [across, down] = [x - box.x - box.width / 2, y - box.y - box.height / 2]
      const [u, v] = [across * Math.cos(angle) + down * Math.sin(angle), down * Math.cos(angle) - across * Math.sin(angle)]
      return Math.abs(u) < box.width / 2 - 0.15 && Math.abs(v) < box.height / 2 - 0.15
    })?.name
  return pathAt(project, pass)!.stretches.map((corners) => {
    const names: string[] = []
    corners.slice(1).forEach((to, at) => {
      const from = corners[at]!
      const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.1)
      for (let step = 0; step <= steps; step += 1) {
        const name = beadAt(from.x + ((to.x - from.x) * step) / steps, from.y + ((to.y - from.y) * step) / steps)
        if (name && names.at(-1) !== name) names.push(name)
      }
    })
    return names
  })
}
const ends = (project: Project, pass: number) => {
  const { stretches } = pathAt(project, pass)!
  return [stretches[0]![0]!, stretches.at(-1)!.at(-1)!].map(({ x, y }) => ({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 }))
}

describe('the way the thread goes through the current row (ticket 1519)', () => {
  it('loom: once across the row, in at the right and out past the left', () => {
    const loom = plain('loom', 3, 4)
    expect(beadsOn(loom, 1)).toEqual([['1:3', '1:2', '1:1', '1:0']])
    expect(pathAt(loom, 1)!.endsWithin).toBeUndefined()
    const [start, end] = ends(loom, 1)
    expect(start!.x).toBeGreaterThan(3)
    expect(end!.x).toBeLessThan(0)
    expect(end!.y).toBe(start!.y)
  })

  it('peyote: each new bead, then the one of the row before between it and the next, out at the edge', () => {
    const even = plain('peyote', 4, 6)
    // Rows 1 and 2 go on the thread as one line; row 3 goes back over it.
    const first = beadsOn(even, 0)[0]!
    expect(first).toEqual(['3:0', '3:1', '3:2', '3:3', '3:4', '3:5'])
    expect(beadsOn(even, 1)).toEqual([['2:5', '3:4', '2:3', '3:2', '2:1', '3:0']])
    expect(beadsOn(even, 2)).toEqual([['2:0', '2:1', '2:2', '2:3', '2:4', '2:5']])
    expect(ends(even, 1)[0]!.x).toBeGreaterThan(6)
    expect(ends(even, 1)[1]!.x).toBeLessThan(0)
  })

  it('peyote, an odd count: the last bead of every other row goes round the edge and back through itself', () => {
    const odd = plain('peyote', 4, 5)
    expect(beadsOn(odd, 1)).toEqual([['1:4', '0:3', '1:2', '0:1', '1:0']])
    expect(beadsOn(odd, 2)).toEqual([['1:1', '1:2', '1:3', '1:4']])
    expect(beadsOn(odd, 3)).toEqual([['2:4', '1:3', '2:2', '1:1', '2:0']])
    // In from outside, and back in through its last bead, where the next row starts and from where it goes out again.
    expect(ends(odd, 1)).toEqual([{ x: 5.55, y: 1.5 }, { x: 1, y: 1.5 }])
    expect(ends(odd, 2)).toEqual([{ x: 1, y: 2 }, { x: 5.55, y: 1.5 }])
    expect(Math.min(...pathAt(odd, 1)!.stretches[0]!.map(({ x }) => x))).toBeCloseTo(-0.4)
  })

  it('peyote with a Drop of 2: two new beads, then the two between', () => {
    expect(beadsOn(plain('peyote', 4, 8, { drop: 2 }), 1)[0]).toHaveLength(8)
    expect(new Set(beadsOn(plain('peyote', 4, 8, { drop: 2 }), 1)[0]!.map((name) => name.split(':')[0]))).toEqual(new Set(['2', '3']))
  })

  it('goes straight on over an empty position', () => {
    const full = beadsOn(plain('peyote', 4, 6), 1)[0]!
    const gap = plain('peyote', 4, 6, { empty: ({ row, column }) => row === 2 && column === 3 })
    // The way still passes where the bead would be only between the two beads of the row before.
    expect(beadsOn(gap, 1)[0]!.filter((name) => name !== '2:3' && name !== '3:3')).toEqual(full.filter((name) => name !== '2:3'))
  })

  const rounded = (points: readonly { x: number; y: number }[]) => points.map(({ x, y }) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100])
  const corners = (project: Project, pass: number) => rounded(pathAt(project, pass)!.stretches[0]!)

  it('brick stitch: out of the row before, up the first bead, then down under its thread and up each next one', () => {
    const brick = plain('brick', 4, 3)
    expect(new Set(beadsOn(brick, 1)[0]!.filter((name) => name.startsWith('2:')))).toEqual(new Set(['2:0', '2:1', '2:2']))
    const way = corners(brick, 1)
    expect(way[0]![1]).toBeGreaterThan(3)
    expect(way.at(-1)![1]).toBeLessThan(2)
    // Under each bead it dips below the row's own edge, to the thread of the row before.
    expect(Math.max(...way.slice(2).map(([, y]) => y!))).toBeCloseTo(3.2)
    // The rows under the widest one grow downward.
    const down = plain('brick', 4, 5, { empty: ({ row, column }) => row > 1 && column > 2 })
    const last = frameRowOrder(down, frameIdIn(down)).count - 1
    const [from, to] = ends(down, last)
    expect(to!.y).toBeGreaterThan(from!.y)
  })

  it('brick stitch: a later row sews its first two beads together, set in from the row before or not (ticket 1556)', () => {
    /** The row's own beads in the order sewn, counted from the row's start, and where it comes from in the row before. */
    const order = (project: Project, pass: number) => {
      const row = frameRowOrder(project, frameIdIn(project)).positionsOf(pass).map((position) => `${position.row}:${position.column}`)
      const names = beadsOn(project, pass)[0]!
      return { from: names[0], sewn: names.filter((name) => row.includes(name)).map((name) => row.indexOf(name) + 1) }
    }
    const four = plain('brick', 4, 4)
    // Row 2 goes back from the right, its first bead set in; row 1 starts at the left, over the gap. Both come out of
    // the last bead of the row before.
    expect(order(four, 1)).toEqual({ from: '3:3', sewn: [1, 2, 1, 2, 3, 4] })
    expect(order(four, 2)).toEqual({ from: '2:0', sewn: [1, 2, 1, 2, 3, 4] })
    expect(order(plain('brick', 4, 2), 1).sewn).toEqual([1, 2, 1, 2])
    expect(order(plain('brick', 4, 1), 1).sewn).toEqual([1])
    // Up 1, down 2, up 2, down 1, up 2, then down and up each next one.
    const [start, ...rest] = corners(four, 1).slice(2).filter((_, at) => at % 2 === 0).map(([x]) => x!)
    expect([start!, ...rest].map((x) => Math.round(Math.abs(x - start!)) + 1)).toEqual([1, 2, 2, 1, 2, 3, 3, 4, 4])
  })

  it('brick stitch: no two passes lie on one line, and turns over one place lie on two levels at most (ticket 1556)', () => {
    const BEAD_PX = 20
    for (const drop of [1, 2, 3]) {
      for (let columns = 1; columns <= 12; columns += 1) {
        for (const pass of [0, 1, 2]) {
          const points = pathAt(plain('brick', drop * 3, columns, { drop }), pass)!.stretches[0]!
          const shown = points.map(({ x, y, px }) => ({ x: x * BEAD_PX + px!.x, y: y * BEAD_PX + px!.y }))
          const lines = shown.slice(1).map((to, at) => [shown[at]!, to] as const)
          const shared = lines.flatMap(([a, b], at) =>
            lines.slice(at + 1).filter(([c, d]) =>
              (['x', 'y'] as const).some((across) => {
                const along = across === 'x' ? 'y' : 'x'
                if (Math.abs(a[across] - b[across]) > 0.01 || Math.abs(c[across] - d[across]) > 0.01 || Math.abs(a[across] - c[across]) > 2.5) return false
                return Math.min(Math.max(a[along], b[along]), Math.max(c[along], d[along])) - Math.max(Math.min(a[along], b[along]), Math.min(c[along], d[along])) > 0.01
              }),
            ),
          )
          expect(shared, `Drop ${drop}, ${columns} beads, pass ${pass}`).toEqual([])
          expect(Math.max(...points.map(({ px }) => Math.abs(px!.y)))).toBeLessThanOrEqual(6)
        }
      }
    }
  })

  it('brick stitch: the ladder starts up, sews the first two beads twice, then each new one with the one before', () => {
    const order = (columns: number) => beadsOn(plain('brick', 2, columns), 0)[0]!.map((name) => Number(name.split(':')[1]))
    expect(order(2)).toEqual([0, 1, 0, 1])
    expect(order(3)).toEqual([0, 1, 0, 1, 2, 1, 2])
    expect(order(4)).toEqual([0, 1, 0, 1, 2, 1, 2, 3, 2, 3])
    for (const columns of [2, 3, 4]) {
      const way = corners(plain('brick', 2, columns), 0)
      expect(way[0]![1]).toBeGreaterThan(way[1]![1]!)
      expect(way.at(-1)![1]).toBeLessThan(way.at(-2)![1]!)
    }
  })

  it.each([1, 2, 3])('brick stitch with a Drop of %i: a stack is sewn through as one', (drop) => {
    const brick = plain('brick', drop * 2, 4, { drop })
    // Each visit goes through every bead of its stack before the next stack's.
    expect(beadsOn(brick, 0)[0]!.slice(0, drop * 2).map((name) => name.split(':')[1])).toEqual([...Array(drop).fill('0'), ...Array(drop).fill('1')])
    const heights = corners(brick, 0).map(([, y]) => y!)
    expect(Math.max(...heights) - Math.min(...heights)).toBeCloseTo(drop + 0.1, 1)
  })

  it('turns level beside a stack with an empty position, and holds to the row before under it', () => {
    const way = corners(plain('brick', 4, 4, { drop: 2, empty: ({ row, column }) => row === 0 && column === 1 }), 1)
    way.slice(1).forEach(([x, y], at) => expect(Math.min(Math.abs(x! - way[at]![0]!), Math.abs(y! - way[at]![1]!))).toBeCloseTo(0))
    // Level above the row, and every turn under it at the row before's thread.
    expect(new Set(way.slice(2).map(([, y]) => y))).toEqual(new Set([-0.05, 2.2]))
  })

  it.each([1, 2, 3] as const)('goes with a Frame turned by %i quarters', (quarterTurns) => {
    for (const technique of ['peyote', 'brick'] as const) expect(beadsOn(plain(technique, 4, 6, { quarterTurns }), 1)).toEqual(beadsOn(plain(technique, 4, 6), 1))
    // A loom row is picked up from the right of the picture.
    const loom = ['1:3', '1:2', '1:1', '1:0']
    expect(beadsOn(plain('loom', 3, 4, { quarterTurns }), 1)).toEqual([quarterTurns === 1 ? loom : loom.map((name) => `1:${3 - Number(name.slice(2))}`)])
  })

  it('an earring: its rows as brick stitch, a strand down and back up round its last bead, a loop straight through', () => {
    const straight = earring()
    const strand = beadsOn(straight, 4)[0]!
    expect(strand).toHaveLength(4 + 3)
    expect(strand.slice(4)).toEqual(strand.slice(0, 3).reverse())
    expect(pathAt(straight, 4)!.endsWithin).toBe(true)

    const looped = earring({ fringeStyle: 'looped', loopDrop: 2 })
    const beads = frameRowOrder(looped, frameIdIn(looped)).positionsOf(4).map(({ row, column }) => `${row}:${column}`)
    expect(beadsOn(looped, 4)).toEqual([beads])
  })

  it('a round: every new bead and those between, straight over a corner, and up through its first bead again', () => {
    const triangle = shaped('triangle', { size: 4 })
    const [beads] = beadsOn(triangle, 2)
    // Nine new, two of the round before between a side's three, and the first again.
    expect(beads!.filter((name) => name.startsWith('2:'))).toHaveLength(9 + 1)
    expect(beads!.filter((name) => name.startsWith('1:'))).toHaveLength(6)
    expect(beads!.at(-1)).toBe(beads![0])
  })

  it('a Star: only what shows on the face, so its round comes up twice', () => {
    const star = shaped('star', { size: 4 })
    const stretches = beadsOn(star, 2)
    expect(stretches).toHaveLength(2)
    expect(stretches.map((beads) => beads.filter((name) => name.startsWith('2:')).length)).toEqual([4, 3])
    // Its ridge goes out on the face and comes back behind.
    expect(beadsOn(star, 3)).toHaveLength(1)
  })

  it('a Kite: each wing with the row before, straight over the spine', () => {
    const kite = shaped('kite', { size: 7 })
    const [beads] = beadsOn(kite, 5)
    expect(beads!.filter((name) => name.startsWith('5:'))).toHaveLength(6)
    expect(beads!.filter((name) => name.startsWith('4:')).length).toBeGreaterThanOrEqual(4)
  })

  it('is none where no needle stands: every row done, or a row with no bead', () => {
    const loom = plain('loom', 3, 4, { empty: ({ row }) => row === 1 })
    expect(pathAt(loom, 1)).toBeUndefined()
    expect(pathAt(loom, 3)).toBeUndefined()
  })
})
