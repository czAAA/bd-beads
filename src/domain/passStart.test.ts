import { describe, expect, it } from 'vitest'
import { frameIdIn } from '../testUtils/frameId'
import { withLayers } from '../testUtils/layerFields'
import { changeFrame } from './changeFrame'
import { createProject } from './createProject'
import { frameLayoutOf, type FrameSettings, type FrameShapeId } from './frameShape'
import { withFrameSheet } from './frameSheet'
import { frameOf } from './layerRecord'
import { passStartOf, startSideOf } from './passStart'
import type { Project } from './project'
import { frameRowOrder, moveToRow } from './rowProgress'
import { rotateFrame, turnTableTo } from './rotate'
import type { Technique, Weave } from './weave'
import { wordChartOf } from './wordChart'

const BEAD = 'toho-cube-1.5mm'

/** Each bead a color and a letter of its own, so the Word chart's first letter names one bead. */
function paintedApart(project: Project, positions: readonly { row: number; column: number }[]): Project {
  const beads: Record<number, Record<number, string>> = {}
  const letters: Record<string, string> = {}
  positions.forEach(({ row, column }, at) => {
    const hex = `#${(at + 1).toString(16).padStart(6, '0')}`
    ;(beads[row] ??= {})[column] = hex
    letters[hex] = `${row}:${column}`
  })
  return withLayers(project, { frame: { ...frameOf(project)!, beads }, letters: true, paletteLetters: letters })
}

const rectangle = (rows: number, columns: number) => Array.from({ length: rows * columns }, (_, at) => ({ row: Math.floor(at / columns), column: at % columns }))

function plain(technique: Technique, rows: number, columns: number, changes: Record<string, unknown> = {}, positions = rectangle(rows, columns)): Project {
  const base = createProject({ technique, beadId: BEAD, size: { width: columns, height: rows, unit: 'beads' } })
  return paintedApart(withLayers(base, { frame: { ...frameOf(base)!, ...changes }, rowProgress: 0 }), positions)
}

function shaped(shape: FrameShapeId, custom: ({ size: number } | { settings: FrameSettings }) & { weave?: Weave }): Project {
  const base = createProject({ technique: 'loom', beadId: BEAD, size: { width: 4, height: 4, unit: 'beads' } })
  const open = withFrameSheet(base, undefined, { frame: frameIdIn(base) })
  const placed = changeFrame(open, { custom: { shape, ...custom, centre: { row: 20, column: 20 } } }, frameIdIn(base))
  if (placed.kind !== 'changed') throw new Error('expected a Custom frame')
  return paintedApart(placed.project, frameLayoutOf(frameOf(placed.project)!)!.positions)
}

/** Of every pass: the bead `passStartOf` names beside the first the Word chart writes for that line. */
function againstTheChart(project: Project, run = 0): { named: (string | undefined)[]; written: (string | undefined)[] } {
  const ref = frameIdIn(project)
  const written = wordChartOf(project, ref)!.rows.map((row) => row.runs.at(run)?.letter)
  const named = written.map((_, pass) => {
    const start = passStartOf(moveToRow(project, pass, ref), ref)
    return start && `${start.position.row}:${start.position.column}`
  })
  return { named, written }
}

const DROPS = [1, 2, 3] as const
const TURNS = [0, 90, 180, 270] as const

describe('where the current row starts (ticket 1512)', () => {
  it.each(TURNS)('is the first bead of its line in the Word chart, the Frame at %i degrees', (angle) => {
    for (const drop of DROPS) {
      for (let staggerStart = 0; staggerStart < drop * 2; staggerStart += 1) {
        for (const [technique, settings] of [['peyote', { peyoteDrop: drop }], ['brick', { brickDrop: drop }]] as const) {
          const { named, written } = againstTheChart(plain(technique, 7, 7, { angle, staggerStart, techniqueSettings: settings }))
          expect(named, `${technique} ${drop}-drop from line ${staggerStart}`).toEqual(written)
        }
      }
    }
    // Loom's needle starts where the chart's line ends.
    const loom = againstTheChart(plain('loom', 4, 5, { angle }), -1)
    expect(loom.named).toEqual(loom.written)
  })

  it.each([
    ['triangle', { size: 4 }],
    ['warpedSquare', { size: 4 }],
    ['star', { size: 4 }],
    ['kaleidocycle', { size: 4 }],
    ['kite', { size: 5 }],
    ['fringeEarring', { settings: { topWidth: 5, topRows: 3, fringeStyle: 'v', fringeLength: 4 } }],
    ['fringeEarring', { settings: { topWidth: 5, topRows: 3, fringeStyle: 'looped' } }],
    ['fringeEarring', { settings: { topWidth: 3, topRows: 5, fringeStyle: 'straight', fringeLength: 4 }, weave: { technique: 'brick', techniqueSettings: { brickDrop: 2 } } }],
  ] as const)('is the Word chart\'s first on a %s %o, and none on a join', (shape, custom) => {
    const { named, written } = againstTheChart(shaped(shape, custom))
    expect(named).toEqual(written)
    expect(written.length).toBeGreaterThan(1)
  })

  it('is the first bead painted, past the empty positions the row begins with', () => {
    const project = plain('loom', 1, 5, {}, [{ row: 0, column: 0 }, { row: 0, column: 4 }])
    const gapped = withLayers(project, { frame: { ...frameOf(project)!, rowStart: { row: 0, fromLast: false, backward: false, whole: true }, beads: { 0: { 2: '#000001', 4: '#000002' } } } })
    expect(passStartOf(gapped, frameIdIn(gapped))!.position).toEqual({ row: 0, column: 4 })
  })

  it('is none on a Frame with no beads, nor once every row is done', () => {
    const empty = plain('loom', 3, 3, {}, [])
    expect(passStartOf(empty, frameIdIn(empty))).toBeUndefined()
    const made = plain('loom', 3, 3)
    const done = moveToRow(made, frameRowOrder(made, frameIdIn(made)).count, frameIdIn(made))
    expect(passStartOf(done, frameIdIn(done))).toBeUndefined()
    expect(startSideOf(done, frameIdIn(done))).toBeUndefined()
  })

  const side = (project: Project, pass = 0) => startSideOf(moveToRow(project, pass, frameIdIn(project)), frameIdIn(project))

  it('is heard as an end of the row, turned as the Frame lies on the Table', () => {
    const loom = plain('loom', 3, 3)
    expect([0, 90, 180, 270].map((angle) => side(turnTableTo(loom, angle)))).toEqual(['right', 'bottom', 'left', 'top'])
  })

  it('is the top on a new peyote Frame, whose rows run down, and goes round with Rotate Frame', () => {
    const base = createProject({ technique: 'peyote', beadId: BEAD, size: { width: 6, height: 8, unit: 'beads' } })
    const peyote = paintedApart(withLayers(base, { rowProgress: 0 }), rectangle(frameOf(base)!.rows, frameOf(base)!.columns))
    const turned = rotateFrame(peyote, frameIdIn(peyote))!
    expect([side(peyote), side(turned)]).toEqual(['top', 'right'])

    const earring = shaped('fringeEarring', { settings: { topWidth: 3, topRows: 3, fringeStyle: 'straight', fringeLength: 4 } })
    const round = rotateFrame(earring, frameIdIn(earring))!
    expect(side(round, frameRowOrder(round, frameIdIn(round)).count - 1)).toBe('right')
  })

  it('is an end of the row on a brick Drop, whose first two beads are one stack', () => {
    const settings = { topWidth: 5, topRows: 4, fringeStyle: 'straight', fringeLength: 4 } as const
    const earring = shaped('fringeEarring', { settings, weave: { technique: 'brick', techniqueSettings: { brickDrop: 2 } } })
    expect(['left', 'right']).toContain(side(earring, 0))
    expect(['left', 'right']).toContain(side(earring, 1))
  })

  it('takes turns between the ends on peyote', () => {
    const peyote = plain('peyote', 5, 6, { angle: 0, quarterTurns: 0 })
    expect(side(peyote, 1)).not.toBe(side(peyote, 2))
    expect([side(peyote, 1), side(peyote, 2)].sort()).toEqual(['left', 'right'])
  })

  it('is the top of a strand, and none of a round', () => {
    const earring = shaped('fringeEarring', { settings: { topWidth: 3, topRows: 3, fringeStyle: 'v', fringeLength: 4 } })
    const order = frameRowOrder(earring, frameIdIn(earring))
    expect(side(earring, order.count - 1)).toBe('top')
    expect(side(earring, 0)).toBe('left')
    expect(side(shaped('triangle', { size: 3 }), 1)).toBeUndefined()
  })
})
