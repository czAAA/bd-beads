// @vitest-environment node
import { frameIdIn, FRAME_ID } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { withColorsInPalette } from './paletteEdits'
import { computeColorQuantities } from './beadQuantities'
import { beadCount, colorAt, forEachBead } from './canvas'
import { changeFrame, edgeStep, relaidInBead, type FrameChange } from './changeFrame'
import { findBead } from './beads'
import { customFrameSize, frameLayoutOf, settingValuesOf, type FrameSettings } from './frameShape'
import { replaceBead } from './projectBead'
import { frameGeometryOf, onLayer } from './layers'
import { beadCell } from './weave'
import { frameWeave } from './layerWeave'
import { frameBoxesOf } from './sheets'
import { projectPalette } from './palette'
import { parseProjectsFile, serializeProject } from './projectFile'
import { createProject } from './createProject'
import { fillArea } from './fill'
import { paintCells } from './drawing'
import { isInFinishedRow, rowProgressOf, rowProgressOn } from './rowProgress'
import { rotateFrame } from './rotate'
import type { Project } from './project'
import { beadsOfLayer, frameOf } from './layerRecord'
import { withFrameSheet } from './frameSheet'
import { withLayers } from '../testUtils/layerFields'
import { placeOf } from '../testUtils/placeOf'

const RED = '#ff0000'
const BLUE = '#0000ff'
/** One cube bead's width on the Table, in mm: what a move by whole beads is asked in. */
const BEAD = 1.5

/** The Frame as a rectangle in its own rows and columns, whose first are 0, 0 (spec 1234): what a resize is asked in. */
const ownRect = (project: Project) => ({ row: 0, column: 0, rows: frameOf(project)!.rows, columns: frameOf(project)!.columns })

const open = (): Project => {
  const project = withFrameSheet(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })) })
  return project
}

/** An open Canvas woven in peyote, as the Triangle is: its rows and columns are the Frame's. */
const openPeyote = (): Project => {
  const project = withFrameSheet(createProject({ technique: 'peyote', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'peyote', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })) })
  return project
}

/** The Project after a change that must happen. */
function changed(project: Project, change: FrameChange): Project {
  const result = changeFrame(project, change, frameIdIn(project))
  if (result.kind !== 'changed') throw new Error(`expected a change, got ${JSON.stringify(result)}`)
  return result.project
}

const triangle = (rounds = 4, project = open(), centre = { row: 20, column: 30 }) => changed(project, { custom: { shape: 'triangle', size: rounds, centre } })

/** Paints Frame positions (round, place in round) as a press on the Frame does. */
const paintFrame = (project: Project, positions: { row: number; column: number }[], color: string | null) =>
  onLayer(project, FRAME_ID, (view) => paintCells(view, positions, color))

describe('a Custom frame put in place holding beads (ticket 0596)', () => {
  it('keeps the beads its layout has a position for, and drops the rest', () => {
    // A Triangle of 2 rounds has 3 beads in round 0 and 6 in round 1, none in round 2 or at place 3 of round 0.
    const placed = changed(open(), { custom: { shape: 'triangle', size: 2, centre: { row: 20, column: 30 }, beads: { 0: { 0: RED, 3: RED }, 1: { 5: BLUE }, 2: { 0: BLUE } } } })
    expect(frameOf(placed)!.beads).toEqual({ 0: { 0: RED }, 1: { 5: BLUE } })
  })
})

describe('a Custom frame put on the open Canvas (ticket 0592)', () => {
  it('is a peyote Frame of its Frame shape and Rounds, empty, round the centre it was given', () => {
    const frame = frameOf(triangle(4))!
    expect(frame).toMatchObject({ shape: 'triangle', settings: { rounds: 4 }, technique: 'peyote', beads: {} })
    const place = placeOf(triangle(4))
    expect(place.row).toBeLessThanOrEqual(20)
    expect(place.row + place.rows).toBeGreaterThan(20)
    expect(place.column + place.columns / 2).toBeCloseTo(30, -1)
  })

  it('replaces the Frame there with its beads, and turns Row progress on like any first Frame (ticket 0594)', () => {
    const square = changed(triangle(), { custom: { shape: 'warpedSquare', size: 3, centre: { row: 0, column: 0 } } })
    expect(frameOf(square)).toMatchObject({ shape: 'warpedSquare', settings: { rounds: 3 } })
    expect(rowProgressOn(square, frameIdIn(square))).toBe(true)
  })
})

describe('painting a Custom frame', () => {
  it('paints and erases its positions, and nothing where it has none', () => {
    const painted = paintFrame(triangle(3), [{ row: 2, column: 8 }, { row: 2, column: 9 }, { row: 0, column: 0 }], RED)
    expect(beadCount(frameOf(painted)!.beads)).toBe(2)
    expect(colorAt(frameOf(painted)!.beads, 2, 8)).toBe(RED)
    const erased = paintFrame(painted, [{ row: 2, column: 8 }], null)
    expect(colorAt(frameOf(erased)!.beads, 2, 8)).toBeNull()
  })

  it('fills across panels where beads touch, and stops at another colour', () => {
    const project = triangle(4)
    const filled = onLayer(project, FRAME_ID, (view) => fillArea(view, 0, 0, RED))
    expect(beadCount(frameOf(filled)!.beads)).toBe(frameLayoutOf(frameOf(project)!)!.positions.length)
    // A peyote column's beads touch two rounds apart, so the wall is two rounds deep.
    const wall = [1, 2].flatMap((row) => Array.from({ length: 3 * (row + 1) }, (_unused, column) => ({ row, column })))
    const walled = paintFrame(project, wall, BLUE)
    const inner = onLayer(walled, FRAME_ID, (view) => fillArea(view, 0, 0, RED))
    expect(beadCount(frameOf(inner)!.beads)).toBe(15 + 3)
  })
})

describe('changing a Custom frame\'s Rounds', () => {
  it('grows by empty rounds outside, keeping every bead and the centre where it was', () => {
    const project = paintFrame(triangle(3), [{ row: 2, column: 4 }], RED)
    const grown = changed(project, { settings: { rounds: 6 } })
    expect(frameOf(grown)).toMatchObject({ settings: { rounds: 6 } })
    expect(colorAt(frameOf(grown)!.beads, 2, 4)).toBe(RED)
    expect(frameOf(grown)!.rows).toBeGreaterThan(frameOf(project)!.rows)
    expect(frameOf(grown)!.centre).toEqual(frameOf(project)!.centre)
  })

  it('shrinks by folding the outer rounds\' painted beads, and shows them again where they were when grown back (ticket 0640)', () => {
    const project = paintFrame(triangle(4), [{ row: 3, column: 0 }, { row: 3, column: 1 }, { row: 0, column: 0 }], RED)
    const shrunk = changed(project, { settings: { rounds: 2 } })
    expect(frameOf(shrunk)!.beads).toEqual({ 0: { 0: RED } })
    expect(frameOf(shrunk)!.folded).toEqual({ 3: { 0: RED, 1: RED } })
    expect(computeColorQuantities(shrunk, projectPalette(shrunk), frameIdIn(shrunk))).toMatchObject([{ hex: RED, count: 1 }])
    const grown = changed(changed(shrunk, { settings: { rounds: 3 } }), { settings: { rounds: 4 } })
    expect(frameOf(grown)!.beads).toEqual(frameOf(project)!.beads)
    expect(frameOf(grown)!.folded).toBeUndefined()
  })

  it('turns its Folded beads with it (ticket 0640)', () => {
    const shrunk = changed(paintFrame(triangle(4), [{ row: 3, column: 0 }], RED), { settings: { rounds: 3 } })
    const turned = rotateFrame(shrunk, frameIdIn(shrunk))!
    expect(frameOf(turned)!.folded).toEqual(frameOf(shrunk)!.folded)
    expect(frameOf(changed(turned, { settings: { rounds: 4 } }))!.beads).toEqual({ 3: { 0: RED } })
  })

  it('keeps its pointer and the same beads finished on Rotate Frame, as its order turns with its layout (ticket 0647)', () => {
    const project = withLayers(triangle(4), { rowProgress: 2 })
    const turned = rotateFrame(project, frameIdIn(project))!
    const finished = (woven: Project) =>
      frameLayoutOf(frameOf(woven)!)!.positions.filter(({ row, column }) => isInFinishedRow(woven, { row, column, layer: FRAME_ID }, frameIdIn(woven))).map(({ row, column }) => `${row},${column}`)
    expect(rowProgressOf(turned, frameIdIn(turned))).toEqual(rowProgressOf(project, frameIdIn(project)))
    expect(finished(turned)).toEqual(finished(project))
    expect(finished(project)).toHaveLength(3 + 6)
  })

  it('is no change at the Rounds it has, and keeps within the shape\'s range', () => {
    expect(changeFrame(triangle(4), { settings: { rounds: 4 } }, frameIdIn(triangle(4))).kind).toBe('unchanged')
    expect(frameOf(changed(triangle(4), { settings: { rounds: 999 } }))!.settings).toEqual({ rounds: 140 })
  })
})

describe('a Custom frame in another Bead (ticket 0723)', () => {
  /** Where the Frame's middle lies on the Table, in mm. */
  const middle = (project: Project) => frameOf(project)!.centre

  it('is laid out again in the Frame\'s new Bead round its own middle, every bead keeping its name and colour', () => {
    const project = paintFrame(changed(openPeyote(), { custom: { shape: 'warpedSquare', size: 6, centre: { row: 20, column: 30 } } }), [{ row: 5, column: 0 }, { row: 2, column: 4 }], RED)
    const round = findBead('toho/round/11-0')!
    const relaid = relaidInBead(project, replaceBead(project, round), frameIdIn(project))
    expect(frameOf(relaid)).toMatchObject(customFrameSize('warpedSquare', { rounds: 6 }, undefined, { technique: 'peyote' }, beadCell(round, 'peyote')))
    expect(frameOf(relaid)!.rows).not.toBe(frameOf(project)!.rows)
    expect(frameOf(relaid)!.beads).toEqual(frameOf(project)!.beads)
    expect(frameLayoutOf({ ...frameOf(relaid)!, cell: frameWeave(relaid, frameIdIn(relaid)).cell })!.beadDepth).toBeCloseTo(2.2 / 1.65, 9)
    const [before, after] = [middle(project), middle(relaid)]
    expect(after).toEqual(before)
  })

  it('leaves a Frame without a Frame shape, and a Bead as deep as it had, as Replace Bead left it', () => {
    const round = findBead('toho/round/11-0')!
    const plain = changed(openPeyote(), { place: { frame: { rows: 6, columns: 6 }, centre: { row: 3, column: 3 }, weave: { technique: 'peyote' } } })
    const rebeaded = replaceBead(plain, round)
    expect(relaidInBead(plain, rebeaded, frameIdIn(plain))).toBe(rebeaded)
    const square = changed(openPeyote(), { custom: { shape: 'warpedSquare', size: 6, centre: { row: 20, column: 30 } } })
    // A Toho Cube 1.5mm, as the Frame has: its layout and rectangle are as they were.
    const same = replaceBead(square, findBead('toho/cube/1.5mm')!)
    expect(relaidInBead(square, same, frameIdIn(square))).toBe(same)
  })
})

describe('every Frame action on a Custom frame, each done through its shape (ADR 0079, ticket 0669)', () => {
  it('takes its beads with it on Remove Frame, dropping none onto the Canvas (ticket 1215)', () => {
    const covered = withLayers(triangle(4), { beads: { 20: { 30: BLUE } } })
    const project = paintFrame(covered, [{ row: 3, column: 4 }], RED)
    const removed = changed(project, { remove: true })
    expect(frameOf(removed)).toBeUndefined()
    expect(beadsOfLayer(removed, 'canvas')).toEqual({ 20: { 30: BLUE } })
  })

  it('takes its Folded beads with it on Remove Frame too', () => {
    const painted = paintFrame(paintFrame(triangle(4), [{ row: 3, column: 0 }], BLUE), [{ row: 0, column: 0 }], RED)
    const shrunk = changed(painted, { settings: { rounds: 3 } })
    expect(frameOf(shrunk)!.folded).toEqual({ 3: { 0: BLUE } })
    expect(beadsOfLayer(changed(shrunk, { remove: true }), 'canvas')).toEqual({})
  })

  it('steps its size setting to the rectangle a resize handle asks for, folding what a smaller one leaves out', () => {
    const project = paintFrame(triangle(4), [{ row: 3, column: 0 }], RED)
    const { rows, columns } = frameOf(triangle(6))!
    expect(frameOf(changed(project, { set: { ...ownRect(project), rows, columns } }))!.settings).toEqual({ rounds: 6 })
    const smaller = changed(project, { set: { ...ownRect(project), columns: frameOf(triangle(3))!.columns } })
    expect(frameOf(smaller)).toMatchObject({ settings: { rounds: 3 }, beads: {}, folded: { 3: { 0: RED } } })
    expect(changeFrame(project, { set: { ...ownRect(project), columns: frameOf(project)!.columns } }, frameIdIn(project)).kind).toBe('unchanged')
  })

  it('holds its size still once a Row progress pass is done', () => {
    const project = withLayers(triangle(4), { rowProgress: 1 })
    expect(changeFrame(project, { set: { ...ownRect(project), columns: frameOf(project)!.columns + 6 } }, frameIdIn(project))).toEqual({ kind: 'refused', reason: 'locked' })
  })

  it('becomes its shape round a Selection on Frame from Selection, the smallest that covers it, copying the Canvas beads in', () => {
    // A rectangle of a Canvas woven like it, with Canvas beads over four of its beads. The Triangle takes the Canvas's turn,
    // so the fewest Rounds that reach as far on the Table as the rectangle is 5 (a 4-round one is half a bead short).
    const selection = { row: 16, column: 26, rows: 8, columns: 9 }
    const drawn = withLayers(triangle(4, openPeyote(), { row: 80, column: 80 }), { beads: { 16: { 29: RED }, 17: { 29: RED }, 18: { 31: BLUE }, 22: { 29: BLUE } } })
    const made = changed(drawn, { make: selection })
    expect(frameOf(made)).toMatchObject({ shape: 'triangle', settings: { rounds: 5 } })
    const place = placeOf(made)
    expect([place.row <= selection.row, place.column <= selection.column, place.row + place.rows >= selection.row + selection.rows, place.column + place.columns >= selection.column + selection.columns]).toEqual([true, true, true, true])
    expect(beadsOfLayer(made, 'canvas')).toEqual(beadsOfLayer(drawn, 'canvas'))
    expect(computeColorQuantities(made, projectPalette(made), frameIdIn(made))).toEqual(expect.arrayContaining([expect.objectContaining({ hex: RED, count: 2 }), expect.objectContaining({ hex: BLUE, count: 2 })]))
  })

  it('leaves a Canvas bead it cannot copy, on a Seam or Off-shape, only on the Canvas under it', () => {
    const made = changed(withLayers(triangle(4, openPeyote(), { row: 80, column: 80 }), { beads: { 16: { 26: RED } } }), { make: { row: 16, column: 26, rows: 8, columns: 9 } })
    expect(beadsOfLayer(made, 'canvas')).toEqual({ 16: { 26: RED } })
    expect(frameOf(made)!.beads).toEqual({})
  })

  it('is replaced, its own beads with it, on Frame from Selection elsewhere, the Canvas as it is', () => {
    const project = paintFrame(triangle(4), [{ row: 3, column: 5 }], RED)
    const made = changed(project, { make: { row: 60, column: 60, rows: 4, columns: 4 } })
    expect(beadsOfLayer(made, 'canvas')).toEqual(beadsOfLayer(project, 'canvas'))
    expect(frameOf(made)!.beads).toEqual({})
  })

  it('is woven in the Techniques its shape supports and refuses another; Remove row/column alone is not offered', () => {
    const project = triangle()
    expect(changeFrame(project, { technique: 'peyote' }, frameIdIn(project)).kind).toBe('unchanged')
    for (const change of [{ technique: 'loom' }, { removeLine: { axis: 'row', index: 0 } }] as FrameChange[]) {
      expect(changeFrame(project, change, frameIdIn(project))).toEqual({ kind: 'refused', reason: 'not-offered' })
    }
  })

  it('moves with the Move handle, its beads with it', () => {
    const project = paintFrame(triangle(), [{ row: 1, column: 1 }], RED)
    const moved = changed(project, { move: { x: 3 * BEAD, y: 2 * BEAD } })
    const { centre } = frameOf(project)!
    expect(frameOf(moved)).toMatchObject({ centre: { x: centre.x + 3 * BEAD, y: centre.y + 2 * BEAD }, beads: frameOf(project)!.beads })
  })
})

describe('Beads needed for a Custom frame', () => {
  it('counts every painted bead of it, on whichever panel', () => {
    const project = paintFrame(triangle(4), [{ row: 3, column: 0 }, { row: 3, column: 5 }, { row: 3, column: 11 }, { row: 0, column: 1 }], RED)
    expect(computeColorQuantities(project, projectPalette(project), frameIdIn(project))).toMatchObject([{ hex: RED, count: 4 }])
  })
})

// A Kaleidocycle's triangles stand a gap apart round the hole, so a fill keeps to the one of its six it starts on.
describe.each([
  { shape: 'star', setting: 'partSize', size: 4, filledShare: 1 },
  { shape: 'kaleidocycle', setting: 'partSize', size: 4, filledShare: 1 / 6 },
  { shape: 'kite', setting: 'rows', size: 9, filledShare: 1 },
] as const)('a $shape Custom frame (ticket 0593)', ({ shape, setting, size, filledShare }) => {
  const placed = (at = size) => changed(open(), { custom: { shape, size: at, centre: { row: 20, column: 30 } } })
  const layout = () => frameLayoutOf(frameOf(placed())!)!
  /** A position on the last round or row, and one on the first. */
  const outer = () => layout().positions.find(({ row }) => row === size - 1)!
  const inner = () => layout().positions.find(({ row }) => row === 0)!
  const name = ({ row, column }: { row: number; column: number }) => ({ row, column })

  it('is an empty peyote Frame of its Frame shape, sized by its own setting, with Row progress on', () => {
    const project = placed()
    expect(frameOf(project)).toMatchObject({ shape, settings: { [setting]: size }, technique: 'peyote', beads: {} })
    expect(rowProgressOn(project, frameIdIn(project))).toBe(true)
  })

  it('paints and erases its positions, and nothing where it has none', () => {
    const painted = paintFrame(placed(), [name(outer()), { row: size, column: 0 }, { row: 0, column: 999 }], RED)
    expect(beadCount(frameOf(painted)!.beads)).toBe(1)
    expect(beadCount(frameOf(paintFrame(painted, [name(outer())], null))!.beads)).toBe(0)
  })

  it('fills every bead that touches, across its panels', () => {
    const filled = onLayer(placed(), FRAME_ID, (view) => fillArea(view, inner().row, inner().column, RED))
    expect(beadCount(frameOf(filled)!.beads)).toBe(layout().positions.length * filledShare)
  })

  it('grows by empty rounds or rows outside, keeping every bead, and folds what a shrink leaves out until it grows back (ticket 0640)', () => {
    const project = paintFrame(placed(), [name(inner()), name(outer())], RED)
    const grown = changed(project, { settings: { [setting]: size + 3 } })
    expect(frameOf(grown)!.settings).toEqual({ [setting]: size + 3 })
    expect(frameOf(grown)!.beads).toEqual(frameOf(project)!.beads)
    const shrunk = changed(project, { settings: { [setting]: size - 1 } })
    expect(frameOf(shrunk)!.beads).toEqual({ [inner().row]: { [inner().column]: RED } })
    expect(frameOf(shrunk)!.folded).toEqual({ [outer().row]: { [outer().column]: RED } })
    const back = changed(shrunk, { settings: { [setting]: size } })
    expect(frameOf(back)!.beads).toEqual(frameOf(project)!.beads)
    expect(frameOf(back)!.folded).toBeUndefined()
  })

  it('moves with its beads, and takes them with it on Remove Frame', () => {
    const project = paintFrame(placed(), [name(inner())], RED)
    expect(frameOf(changed(project, { move: { x: 3 * BEAD, y: 2 * BEAD } }))).toMatchObject({ centre: { x: frameOf(project)!.centre.x + 3 * BEAD, y: frameOf(project)!.centre.y + 2 * BEAD }, beads: frameOf(project)!.beads })
    const removed = changed(project, { remove: true })
    expect(frameOf(removed)).toBeUndefined()
    expect(beadCount(beadsOfLayer(removed, 'canvas'))).toBe(0)
  })

  it('steps its size setting to a resize handle, and refuses Remove row/column and another Technique', () => {
    const bigger = frameOf(changed(open(), { custom: { shape, size: size + 2, centre: { row: 20, column: 30 } } }))!
    expect(frameOf(changed(placed(), { set: { ...ownRect(placed()), rows: bigger.rows, columns: bigger.columns } }))!.settings).toEqual({ [setting]: size + 2 })
    for (const change of [{ removeLine: { axis: 'row', index: 0 } }, { technique: 'loom' }] as FrameChange[]) {
      expect(changeFrame(placed(), change, frameIdIn(placed()))).toEqual({ kind: 'refused', reason: 'not-offered' })
    }
  })

  it('counts its painted beads in Beads needed, and comes back from the Project file as it was', () => {
    const project = paintFrame(placed(), [name(inner()), name(outer())], RED)
    // A Star counts each bead front and back (ticket 0875); neither of these is a tip.
    expect(computeColorQuantities(project, projectPalette(project), frameIdIn(project))).toMatchObject([{ hex: RED, count: shape === 'star' ? 4 : 2 }])
    expect(parseProjectsFile(serializeProject(project)).projects).toEqual([withColorsInPalette(project)])
  })
})

describe('a Fringe earring Custom frame (ticket 0597)', () => {
  const settings = { topWidth: 6, topRows: 4, fringeStyle: 'straight', fringeLength: 9 } as const
  const earring = (given: FrameSettings = settings) => changed(open(), { custom: { shape: 'fringeEarring', settings: given, centre: { row: 20, column: 30 } } })
  /** One saved in peyote: none is switched to it (ticket 1511). */
  const peyoteEarring = (given: FrameSettings, peyoteDrop = 1) =>
    changed(open(), { custom: { shape: 'fringeEarring', settings: given, centre: { row: 20, column: 30 }, weave: { technique: 'peyote', techniqueSettings: { peyoteDrop } } } })
  /** The first bead of the base row, and the last bead of the first strand. */
  const base = { row: 0, column: 0 }
  const strandEnd = { row: 1008, column: 0 }

  it('is an empty brick-stitch Frame with its four settings, Row progress on', () => {
    const project = earring()
    expect(frameOf(project)).toMatchObject({ shape: 'fringeEarring', settings, technique: 'brick', beads: {} })
    expect(frameLayoutOf(frameOf(project)!)!.positions).toHaveLength(6 + 5 + 4 + 3 + 6 * 9)
    expect(rowProgressOn(project, frameIdIn(project))).toBe(true)
  })

  it('reads settings it was not given as the shape\'s defaults, and Top rows no taller than its point, never a body under it', () => {
    expect(frameOf(earring({ topWidth: 5, topRows: 9 }))!.settings).toEqual({ topWidth: 5, topRows: 5, fringeStyle: 'straight', fringeLength: 12 })
  })

  describe('with its top woven in another Technique (ticket 0814)', () => {
    const woven = (technique: 'peyote' | 'loom' | 'brick', techniqueSettings?: Record<string, number>, given: FrameSettings = settings) =>
      changed(open(), { custom: { shape: 'fringeEarring', settings: given, centre: { row: 20, column: 30 }, weave: { technique, ...(techniqueSettings ? { techniqueSettings } : {}) } } })

    it('cannot be switched to peyote (ticket 1511)', () => {
      for (const technique of ['brick', 'loom'] as const) {
        const project = woven(technique)
        expect(changeFrame(project, { technique: 'peyote' }, frameIdIn(project))).toMatchObject({ kind: 'refused' })
      }
    })

    it('opens one saved in peyote as it was, still set in it, and switches it away for good (ticket 1511)', () => {
      const saved = paintFrame(woven('peyote', undefined, { ...settings, topWidth: 7 }), [{ row: 1000, column: 0 }], RED)
      const [read] = parseProjectsFile(serializeProject(saved)).projects
      expect(read).toEqual(withColorsInPalette(saved))
      const dropped = changed(read!, { techniqueSettings: { peyoteDrop: 2 } })
      expect(frameOf(dropped)).toMatchObject({ technique: 'peyote', techniqueSettings: { peyoteDrop: 2 } })
      // As the app sends a setting: the Technique it has, with its settings.
      expect(frameOf(changed(read!, { technique: 'peyote', techniqueSettings: { peyoteDrop: 2 } }))!.techniqueSettings).toEqual({ peyoteDrop: 2 })
      const brick = changed(read!, { technique: 'brick' })
      expect(changeFrame(brick, { technique: 'peyote' }, frameIdIn(brick))).toMatchObject({ kind: 'refused' })
    })

    it('keeps a peyote Width an odd number of blocks of Drop, stepping it by two blocks', () => {
      expect(frameOf(woven('peyote'))!.settings!.topWidth).toBe(5)
      const peyote = woven('peyote', undefined, { ...settings, topWidth: 7 })
      expect(frameOf(changed(peyote, { settings: { topWidth: 8 } }))!.settings!.topWidth).toBe(9)
      expect(frameOf(changed(peyote, { settings: { topWidth: 6 } }))!.settings!.topWidth).toBe(5)
      expect(frameOf(woven('peyote', { peyoteDrop: 2 }, { ...settings, topWidth: 8 }))!.settings!.topWidth).toBe(6)
      // Its stepper offers only those: from 3 to 75 on 1-drop.
      expect(settingValuesOf(frameOf(peyote)!).find(({ name }) => name === 'topWidth')).toMatchObject({ min: 3, max: 75 })
    })

    it('stops Top rows at the point in peyote, loom and 2-drop brick, + there growing the Width a stitch (ticket 1336)', () => {
      // A peyote Width of 5 tapers in 3 lines, a loom one in 3 rows; a 2-drop brick Width of 6 in 12 rows.
      const peyote = woven('peyote', undefined, { ...settings, topWidth: 5, topRows: 3 })
      expect(frameOf(changed(peyote, { settings: { topRows: 4 } }))!.settings).toMatchObject({ topWidth: 7, topRows: 4 })
      const loom = woven('loom', undefined, { ...settings, topWidth: 5, topRows: 3 })
      expect(frameOf(changed(loom, { settings: { topRows: 4 } }))!.settings).toMatchObject({ topWidth: 7, topRows: 4 })
      const brick = woven('brick', { brickDrop: 2 }, { ...settings, topRows: 12 })
      expect(frameOf(changed(brick, { settings: { topRows: 13 } }))!.settings).toMatchObject({ topWidth: 7, topRows: 13 })
    })

    it('switches its top\'s Technique keeping each bead\'s row and column, folding what has no place, the strands untouched, as one change', () => {
      const project = paintFrame(earring(), [base, { row: 3, column: 1 }, strandEnd], RED)
      const loom = changed(project, { technique: 'loom' })
      expect(frameOf(loom)).toMatchObject({ technique: 'loom', settings: { ...settings, topRows: 3 } })
      // A loom row 3 of a Width of 6 has no place: the point tapers to a pair in 3 rows, which cuts Top rows to 3.
      expect(frameOf(loom)!.beads).toEqual({ [base.row]: { [base.column]: RED }, [strandEnd.row]: { [strandEnd.column]: RED } })
      expect(colorAt(frameOf(loom)!.folded!, 3, 1)).toBe(RED)
      expect(frameOf(changed(loom, { technique: 'brick' }))!.beads).toEqual(frameOf(loom)!.beads)
      // On 2-drop the base row's block is two rows of the Width.
      expect(frameLayoutOf(frameOf(changed(project, { techniqueSettings: { brickDrop: 2 } }))!)!.positions.filter(({ row }) => row === 1)).toHaveLength(6)
    })
  })

  describe('resized by its handles and steppers (ticket 0814)', () => {
    /** Where the Frame's four edges lie on the Table, in mm. */
    const edges = (project: Project) => frameBoxesOf(project, frameIdIn(project))!.frame
    /** The Frame's own rectangle with one edge dragged out by some rows or columns. */
    const dragged = (project: Project, edge: 'top' | 'bottom' | 'left' | 'right', by: number) => {
      const frame = ownRect(project)
      if (edge === 'top') return { ...frame, row: -by, rows: frame.rows + by }
      if (edge === 'left') return { ...frame, column: -by, columns: frame.columns + by }
      return edge === 'bottom' ? { ...frame, rows: frame.rows + by } : { ...frame, columns: frame.columns + by }
    }

    it('changes Width by its left and right handles, only the dragged side moving', () => {
      const project = earring()
      const right = changed(project, { set: dragged(project, 'right', 2) })
      expect(frameOf(right)!.settings).toEqual({ ...settings, topWidth: 8 })
      expect(edges(right).left).toBe(edges(project).left)
      expect(edges(right).right).toBeGreaterThan(edges(project).right)
      expect([edges(right).top, edges(right).bottom]).toEqual([edges(project).top, edges(project).bottom])
      const left = changed(project, { set: dragged(project, 'left', 2) })
      expect(frameOf(left)!.settings).toEqual({ ...settings, topWidth: 8 })
      expect(edges(left).right).toBe(edges(project).right)
      expect(edges(left).left).toBeLessThan(edges(project).left)
    })

    /** Every painted bead's place, measured from the Frame's edge across from `edge`, which a drag of `edge` leaves put. */
    const fromKeptEdge = (project: Project, edge: 'top' | 'bottom' | 'left' | 'right') => {
      const geometry = frameGeometryOf(project, frameIdIn(project))
      const extent = geometry.extent()!
      // The first strand's own first bead: an arrowhead's hangs in from the widest row's first column.
      const seam = Array.from({ length: 9 }, (_unused, column) => geometry.place({ row: 1000, column })).find((place) => place)!
      const places: string[] = []
      forEachBead(frameOf(project)!.beads, (row, column) => {
        const { box } = geometry.place({ row, column })!
        const across = edge === 'left' ? extent.x + extent.width - box.x : edge === 'right' ? box.x - extent.x : edge === 'top' ? extent.y + extent.height - box.y : box.y - extent.y
        // Along it, from the Seam the strands hang from: a Width change grows a whole point up and a V's tip down.
        const along = edge === 'left' || edge === 'right' ? box.y - seam.box.y : box.x - extent.x
        places.push(`${across.toFixed(2)}:${along.toFixed(2)}`)
      })
      return places.sort()
    }
    const paintedAll = (project: Project) => paintFrame(project, [...frameGeometryOf(project, frameIdIn(project)).positions()], RED)

    /** The Starter's own sizes: a whole point and no body. */
    const starter = { topWidth: 7, topRows: 7, fringeStyle: 'straight', fringeLength: 10 } as const
    /** Each with the side its handle drives Top rows by: the top, or a turned earring's right. */
    const handleCases: [string, () => Project, 'top' | 'right'][] = [
      ['a cut-off point', () => earring(), 'top'],
      ['the Starter\'s whole point', () => earring(starter), 'top'],
      ['a 2-drop top', () => changed(earring(starter), { techniqueSettings: { brickDrop: 2 } }), 'top'],
      ['a loom top', () => changed(earring(starter), { technique: 'loom' }), 'top'],
      ['a V fringe', () => earring({ ...starter, fringeStyle: 'v' }), 'top'],
      ['a steep V under a 2-drop top', () => changed(earring({ ...starter, fringeStyle: 'v', fringeLength: 24, fringeStep: 4 }), { techniqueSettings: { brickDrop: 2 } }), 'top'],
      ['Rotate Frame', () => rotateFrame(earring(starter), frameIdIn(earring(starter)))!, 'right'],
    ]

    /** An arrowhead's fringe hangs from a level base, a wider one's as many rows down (ticket 1434). */
    const arrowheadCases: typeof handleCases = [
      ['an arrowhead top', () => earring({ ...starter, topWidth: 9, topRows: 9, topShape: 'arrowhead', lowerRows: 3, fringeStyle: 'v', fringeLength: 24 }), 'top'],
      ['a 2-drop arrowhead top', () => changed(earring({ ...starter, topShape: 'arrowhead', lowerRows: 3, fringeStyle: 'v', fringeLength: 24 }), { techniqueSettings: { brickDrop: 2 } }), 'top'],
    ]

    /** A diamond's middle strands start lower as it widens, so their first beads fold (ticket 1433). */
    const diamondCases: typeof handleCases = [
      ['a diamond top', () => earring({ ...starter, topShape: 'diamond', fringeStyle: 'v', fringeLength: 24 }), 'top'],
      ['a 2-drop diamond top', () => changed(earring({ ...starter, topShape: 'diamond', fringeStyle: 'v', fringeLength: 40, fringeStep: 3 }), { techniqueSettings: { brickDrop: 2 } }), 'top'],
      ['a Long diamond', () => earring({ topWidth: 7, topRows: 7, bodyRows: 6, topShape: 'longDiamond', fringeStyle: 'tail', fringeLength: 30, tailLength: 8 }), 'top'],
    ]

    /** Whether `edge` as seen is an end of the Width. */
    const endsWidth = (edge: string, topSide: 'top' | 'right') => (edge === 'left' || edge === 'right') === (topSide === 'top')

    it.each(['left', 'right', 'top', 'bottom'] as const)('grows on the side its %s handle drags alone, every bead staying where it lay but those a sloped fringe has no place for', (edge) => {
      // A whole point has no room above it: only a cut-off one grows on top, which a turned earring's right side is.
      for (const [name, made, topSide] of [...handleCases, ...arrowheadCases, ...diamondCases].filter(([name, , topSide]) => topSide !== edge || name === 'a cut-off point')) {
        const project = paintedAll(made())
        const grown = changed(project, { set: dragged(project, edge, 2) })
        const [was, now] = [fromKeptEdge(project, edge), fromKeptEdge(grown, edge)]
        const folded = beadCount(frameOf(grown)!.folded ?? {})
        expect(was, `${name}, ${edge}`).toEqual(expect.arrayContaining(now))
        expect(was.length - now.length, `${name}, ${edge}`).toBe(folded)
        if (frameOf(project)!.settings!.fringeStyle === 'straight' || !endsWidth(edge, topSide)) expect(folded, `${name}, ${edge}`).toBe(0)
        const across = edge === 'left' || edge === 'right' ? 'rows' : 'columns'
        expect(frameOf(grown)![across], `${name}, ${edge}`).toBe(frameOf(project)![across])
        expect(frameOf(grown)!.settings, `${name}, ${edge}`).not.toEqual(frameOf(project)!.settings)
      }
    })

    it.each(['left', 'right', 'top', 'bottom'] as const)('loses beads on the side its %s handle drags in, and has them back as it drags out again', (edge) => {
      // A loom top's point is 4 rows, so dragging in below Top rows' least of 3 and back out would grow it (ticket 1336).
      for (const [name, made, topSide] of [...handleCases, ...diamondCases, ...arrowheadCases].filter(([name]) => name !== 'a cut-off point' && !(name === 'a loom top' && edge === 'top'))) {
        const project = paintedAll(made())
        const shrunk = changed(project, { set: dragged(project, edge, -2) })
        expect(fromKeptEdge(project, edge), `${name}, ${edge}`).toEqual(expect.arrayContaining(fromKeptEdge(shrunk, edge)))
        const out = changed(shrunk, { set: dragged(shrunk, edge, 2) })
        // A side changes the Width only, so the top rows a narrower point gave up come back by Top rows.
        const { topRows } = frameOf(project)!.settings!
        const back = endsWidth(edge, topSide) && frameOf(out)!.settings!.topRows !== topRows ? changed(out, { settings: { topRows } }) : out
        expect(frameOf(back)!.settings, `${name}, ${edge}`).toEqual(frameOf(project)!.settings)
        expect(frameOf(back)!.beads, `${name}, ${edge}`).toEqual(frameOf(project)!.beads)
      }
    })

    it('grows a Long diamond taller by its body from the top handle, both points kept whole and every bead staying where it lay (ticket 1435)', () => {
      const project = paintedAll(earring({ topWidth: 7, topRows: 7, bodyRows: 4, topShape: 'longDiamond', fringeStyle: 'tail', fringeLength: 30, tailLength: 8 }))
      const grown = changed(project, { set: dragged(project, 'top', 2) })
      expect(frameOf(grown)!.settings).toMatchObject({ topWidth: 7, topRows: 7, bodyRows: 6 })
      expect(fromKeptEdge(grown, 'top')).toEqual(fromKeptEdge(project, 'top'))
      expect(frameOf(changed(project, { set: dragged(project, 'top', -8) }))!.settings).toMatchObject({ topRows: 7, bodyRows: 0 })
    })

    it('grows on both sides a corner handle drags, every bead staying where it lay on the Canvas', () => {
      // Upright, so the Seam lies across: a turned earring's sides are each checked above.
      for (const [name, made] of handleCases.filter(([name]) => name !== 'Rotate Frame')) {
        const project = paintedAll(made())
        const frame = ownRect(project)
        const grown = changed(project, { set: { row: -2, rows: frame.rows + 2, column: -2, columns: frame.columns + 2 } })
        // From the right edge, which the drag leaves put, and the Seam, which a V's tip moving with Width leaves put.
        const fromCorner = (each: Project) => {
          const geometry = frameGeometryOf(each, frameIdIn(each))
          const extent = geometry.extent()!
          const seam = geometry.place({ row: 1000, column: 0 })!
          const places: string[] = []
          forEachBead(frameOf(each)!.beads, (row, column) => {
            const { box } = geometry.place({ row, column })!
            places.push(`${(extent.x + extent.width - box.x).toFixed(2)}:${(box.y - seam.box.y).toFixed(2)}`)
          })
          return places.sort()
        }
        expect(fromCorner(project), name).toEqual(expect.arrayContaining(fromCorner(grown)))
        expect(beadCount(frameOf(grown)!.beads) + beadCount(frameOf(grown)!.folded ?? {}), name).toBe(beadCount(frameOf(project)!.beads))
        expect([frameOf(grown)!.rows > frame.rows, frameOf(grown)!.columns > frame.columns], name).toEqual([true, true])
      }
    })

    it('grows a peyote top\'s Width on the side dragged alone, every column staying as far from the other (ticket 1460)', () => {
      const project = paintedAll(peyoteEarring(starter))
      for (const edge of ['left', 'right'] as const) {
        const across = (each: Project) => fromKeptEdge(each, edge).map((place) => place.split(':')[0])
        const grown = changed(project, { set: dragged(project, edge, 2) })
        expect(frameOf(grown)!.settings).toEqual({ ...starter, topRows: frameOf(project)!.settings!.topRows, topWidth: 9 })
        expect(across(grown), edge).toEqual(across(project))
      }
    })

    describe('stepped at one edge (ticket 1460)', () => {
      const step = (project: Project, edge: 'top' | 'bottom' | 'left' | 'right', by: 1 | -1) => edgeStep(project, frameIdIn(project), edge, by)

      it('adds and removes a strand on that side alone, the height staying', () => {
        for (const edge of ['left', 'right'] as const) {
          const project = paintedAll(earring())
          const wider = changed(project, step(project, edge, 1)!)
          expect(frameOf(wider)!.settings).toEqual({ ...settings, topWidth: 7 })
          expect(fromKeptEdge(wider, edge)).toEqual(fromKeptEdge(project, edge))
          expect(frameOf(changed(wider, step(wider, edge, -1)!))!.beads).toEqual(frameOf(project)!.beads)
        }
      })

      it('steps a peyote Width and a pair, which a bead of drag is too little for', () => {
        const peyote = peyoteEarring(starter)
        expect(frameOf(changed(peyote, step(peyote, 'left', -1)!))!.settings!.topWidth).toBe(5)
        const pair = earring({ ...settings, pair: true })
        expect(frameOf(changed(pair, step(pair, 'right', 1)!))!.settings).toEqual({ ...settings, pair: true, topWidth: 7 })
      })

      it('steps the setting of the side seen there on a turned earring', () => {
        const turned = rotateFrame(earring(), frameIdIn(earring()))!
        expect(step(turned, 'bottom', 1)).toEqual({ settings: { topWidth: 7 }, edges: ['bottom'] })
        expect(step(turned, 'left', 1)).toEqual({ settings: { fringeLength: 10 }, edges: ['left'] })
      })

      it('is none at the ends of the Width\'s range', () => {
        const widest = earring({ ...settings, topWidth: 75 })
        const narrowest = earring({ ...settings, topWidth: 3 })
        expect([step(widest, 'left', 1), step(narrowest, 'right', -1)]).toEqual([undefined, undefined])
      })
    })

    it('is the size its settings give from the start, on a Canvas of another Technique (ticket 1460)', () => {
      const project = earring(starter)
      const { rows, columns } = frameOf(project)!
      const { rows: tall, columns: across } = frameOf(changed(changed(project, { settings: { topRows: 5 } }), { settings: { topRows: 7 } }))!
      expect({ rows, columns }).toEqual({ rows: tall, columns: across })
    })

    it('changes Top rows by its top handle, growing upwards with the strands staying put', () => {
      const project = earring()
      const taller = changed(project, { set: dragged(project, 'top', 1) })
      expect(frameOf(taller)!.settings).toMatchObject({ topWidth: 6, fringeLength: 9, topRows: 5 })
      expect(edges(taller).bottom).toBe(edges(project).bottom)
      expect(edges(taller).top).toBeLessThan(edges(project).top)
      // Past a whole point the Width grows a stitch and the point with it, never a body under it (ticket 1336).
      expect(frameOf(changed(taller, { set: dragged(taller, 'top', 3) }))!.settings!.topWidth).toBeGreaterThan(6)
    })

    it('changes Fringe length by its bottom handle, the top staying put', () => {
      const project = earring()
      const longer = changed(project, { set: dragged(project, 'bottom', 3) })
      expect(frameOf(longer)!.settings).toEqual({ ...settings, fringeLength: 12 })
      expect(edges(longer).top).toBe(edges(project).top)
      // A V's tip moves the same way.
      const v = earring({ ...settings, fringeStyle: 'v' })
      expect(frameOf(changed(v, { set: dragged(v, 'bottom', 3) }))!.settings).toEqual({ ...settings, fringeStyle: 'v', fringeLength: 12, fringeStep: 2 })
    })

    it('moves a V fringe\'s length with its Width, two beads a strand gained on a side, so the outer strands keep their length (ticket 0816)', () => {
      const v = earring({ ...settings, topWidth: 7, fringeStyle: 'v', fringeLength: 12 })
      // Its strands 6 8 10 12 10 8 6 become 6 8 10 12 14 12 10 8 6: the V reaches the new edges.
      expect(frameOf(changed(v, { settings: { topWidth: 9 } }))!.settings).toMatchObject({ topWidth: 9, fringeLength: 14 })
      expect(frameOf(changed(v, { settings: { topWidth: 5 } }))!.settings).toMatchObject({ topWidth: 5, fringeLength: 10 })
      // A strand gained in the middle only (an even Width) keeps the length.
      expect(frameOf(changed(v, { settings: { topWidth: 8 } }))!.settings).toMatchObject({ topWidth: 8, fringeLength: 12 })
    })

    it('keeps a V fringe\'s length within its range as Width moves it (ticket 0816)', () => {
      const v = earring({ ...settings, topWidth: 7, fringeStyle: 'v', fringeLength: 12 })
      expect(frameOf(changed(v, { settings: { topWidth: 3 } }))!.settings).toMatchObject({ topWidth: 3, fringeLength: 8 })
      const long = changed(v, { settings: { fringeLength: 199 } })
      expect(frameOf(changed(long, { settings: { topWidth: 11 } }))!.settings).toMatchObject({ topWidth: 11, fringeLength: 200 })
    })

    it('keeps a V\'s outer strands\' length at any Fringe step as Width changes, Fringe length staying in its range (ticket 1431)', () => {
      const outer = (project: Project) => frameLayoutOf(frameOf(project)!)!.positions.filter(({ row, column }) => row >= 1000 && column === 0).length
      for (const fringeStep of [1, 4, 6]) {
        const v = earring({ ...settings, topWidth: 7, fringeStyle: 'v', fringeLength: 40, fringeStep })
        for (const topWidth of [5, 9, 11]) expect(outer(changed(v, { settings: { topWidth } })), `${topWidth} at ${fringeStep}`).toBe(outer(v))
      }
      const steep = earring({ ...settings, topWidth: 7, fringeStyle: 'v', fringeLength: 12, fringeStep: 6 })
      expect(frameOf(changed(steep, { settings: { topWidth: 3 } }))!.settings!.fringeLength).toBe(4)
      expect(frameOf(changed(steep, { settings: { topWidth: 75 } }))!.settings!.fringeLength).toBe(200)
    })

    it('keeps a straight fringe\'s length as Width changes, and a V\'s as another setting does (ticket 0816)', () => {
      const v = earring({ ...settings, topWidth: 7, fringeStyle: 'v', fringeLength: 12 })
      expect(frameOf(changed(earring(), { settings: { topWidth: 8 } }))!.settings!.fringeLength).toBe(9)
      expect(frameOf(changed(v, { settings: { topRows: 5 } }))!.settings!.fringeLength).toBe(12)
    })

    it('drives both sides\' settings about its centre by an Alt corner drag, its beads staying put (ticket 1347)', () => {
      const project = earring({ ...settings, topWidth: 7 })
      const frame = frameOf(project)!
      const grown = changed(project, { set: { row: -2, column: -2, rows: frame.rows + 4, columns: frame.columns + 4 } })
      const now = frameOf(grown)!.settings!
      expect(now.topWidth).toBeGreaterThan(7)
      expect(now.fringeLength).toBeGreaterThan(settings.fringeLength!)
      expect(edges(grown).top).toBeLessThan(edges(project).top)
      expect(edges(grown).bottom).toBeGreaterThan(edges(project).bottom)
      expect((edges(grown).top + edges(grown).bottom) / 2).toBeCloseTo((edges(project).top + edges(project).bottom) / 2)
      expect((edges(grown).left + edges(grown).right) / 2).toBeCloseTo((edges(project).left + edges(project).right) / 2)
    })

    it('follows an Alt drag to the rectangle asked, the point growing with the Width (ticket 1347)', () => {
      const project = earring({ ...settings, topWidth: 7, topRows: 7, fringeLength: 12 })
      const { rows, columns } = frameOf(project)!
      const grown = frameOf(changed(project, { set: { row: -10, column: -1, rows: rows + 20, columns: columns + 2 } }))!
      expect(Math.abs(grown.rows - (rows + 20))).toBeLessThanOrEqual(1)
      expect(Math.abs(grown.columns - (columns + 2))).toBeLessThanOrEqual(1)
    })

    it('drives the setting of the shape\'s side a handle sits on once Rotate Frame has turned it', () => {
      // A quarter turn clockwise lays the top on the right and the strands on the left.
      const turned = rotateFrame(earring(), frameIdIn(earring()))!
      expect(frameOf(changed(turned, { set: dragged(turned, 'right', 1) }))!.settings!.topRows).toBe(5)
      expect(frameOf(changed(turned, { set: dragged(turned, 'left', 3) }))!.settings).toEqual({ ...settings, fringeLength: 12 })
      expect(frameOf(changed(turned, { set: dragged(turned, 'bottom', 2) }))!.settings).toEqual({ ...settings, topWidth: 8 })
    })

    it('stops Top rows at its point, grows the Width past it, and keeps a whole point whole when Width changes', () => {
      // A Width of 6 tapers to one bead in 6 rows.
      const point = changed(earring(), { settings: { topRows: 6 } })
      expect(frameOf(changed(point, { settings: { topRows: 7 } }))!.settings).toMatchObject({ topWidth: 7, topRows: 7 })
      expect(frameOf(changed(point, { settings: { topRows: 4 } }))!.settings!.topRows).toBe(4)
      // A whole point stays whole, and a cut-off one keeps its rows where the point has them.
      expect(frameOf(changed(point, { settings: { topWidth: 4 } }))!.settings).toMatchObject({ topWidth: 4, topRows: 4 })
      expect(frameOf(changed(point, { settings: { topWidth: 8 } }))!.settings).toMatchObject({ topWidth: 8, topRows: 8 })
      expect(frameOf(changed(earring(), { settings: { topWidth: 8 } }))!.settings).toMatchObject({ topWidth: 8, topRows: 4 })
      expect(frameOf(changed(earring(), { settings: { topWidth: 4 } }))!.settings).toMatchObject({ topWidth: 4, topRows: 4 })
      // At the range's end + is dead.
      const widest = changed(earring(), { settings: { topWidth: 75, topRows: 75 } })
      expect(changeFrame(widest, { settings: { topRows: 76 } }, frameIdIn(widest)).kind).toBe('unchanged')
    })

    it('folds the point\'s given-up rows as Top rows shrink, until they come back', () => {
      const whole = changed(earring(), { settings: { topRows: 6 } })
      const topBead = frameLayoutOf(frameOf(whole)!)!.positions.find(({ row }) => row === 5)!
      const painted = paintFrame(whole, [base, topBead], RED)
      const short = changed(painted, { settings: { topRows: 3 } })
      expect(frameOf(short)!.beads).toEqual({ [base.row]: { [base.column]: RED } })
      expect(colorAt(frameOf(short)!.folded!, topBead.row, topBead.column)).toBe(RED)
      expect(frameOf(changed(short, { settings: { topRows: 6 } }))!.beads).toEqual(frameOf(painted)!.beads)
    })
  })

  describe('with a diamond top (ticket 1433)', () => {
    const diamond = { topWidth: 9, topRows: 9, topShape: 'diamond', fringeStyle: 'v', fringeLength: 57, fringeStep: 2 } as const satisfies FrameSettings

    it('keeps its top shape as its sizes change, and reads a file with none, or an unknown one, as a point', () => {
      expect(frameOf(changed(earring(diamond), { settings: { fringeLength: 50 } }))!.settings).toEqual({ ...diamond, fringeLength: 50 })
      const { topShape: _shape, ...point } = diamond
      expect(frameOf(earring({ ...point, topShape: 'star' } as unknown as FrameSettings))!.settings).toEqual(point)
      expect(frameOf(earring({ ...point, topShape: 'point' }))!.settings).toEqual(point)
    })

    it('stays whole as Width changes, the outer strands keeping their length and beads that lose their place folding till it is back', () => {
      const outer = (project: Project) => frameLayoutOf(frameOf(project)!)!.positions.filter(({ row, column }) => row >= 1000 && column === 0).length
      for (const fringeStep of [1, 2, 5]) {
        const project = earring({ ...diamond, fringeStep })
        const wider = changed(project, { settings: { topWidth: 13 } })
        expect(frameOf(wider)!.settings).toMatchObject({ topWidth: 13, topRows: 13 })
        expect(outer(wider), `step ${fringeStep}`).toBe(outer(project))
      }
      const painted = paintFrame(earring(diamond), [...frameGeometryOf(earring(diamond), frameIdIn(earring(diamond))).positions()], RED)
      const narrow = changed(painted, { settings: { topWidth: 7 } })
      expect(beadCount(frameOf(narrow)!.beads) + beadCount(frameOf(narrow)!.folded!)).toBe(beadCount(frameOf(painted)!.beads))
      expect(frameOf(changed(narrow, { settings: { topWidth: 9 } }))!.beads).toEqual(frameOf(painted)!.beads)
    })

    it('goes no wider than Top rows can point at its Drop, so it is always whole', () => {
      const widest = (project: Project) => settingValuesOf(frameOf(project)!).find(({ name }) => name === 'topWidth')!.max
      const wide = earring({ ...diamond, topWidth: 75, topRows: 75 })
      expect(widest(wide)).toBe(75)
      const twoDrop = changed(wide, { techniqueSettings: { brickDrop: 2 } })
      expect([widest(twoDrop), frameOf(twoDrop)!.settings!.topWidth]).toEqual([37, 37])
      const steepest = changed(wide, { techniqueSettings: { brickDrop: 20 } })
      expect(frameOf(steepest)!.settings!.topWidth).toBe(3)
      const names = frameLayoutOf(frameOf(steepest)!)!.positions.map(({ row, column }) => `${row}:${column}`)
      expect(new Set(names).size).toBe(names.length)
    })

    it('is saved with its shape, every bead where it was', () => {
      const project = paintFrame(earring(diamond), [{ row: 507, column: 0 }, { row: 1008, column: 4 }, base], RED)
      expect(frameOf(parseProjectsFile(serializeProject(project)).projects![0]!)).toEqual(frameOf(project))
    })
  })

  describe('with a Long diamond top (ticket 1435)', () => {
    const long = { topWidth: 15, topRows: 15, bodyRows: 14, topShape: 'longDiamond', fringeStyle: 'tail', fringeLength: 70, tailLength: 28, pair: true } as const satisfies FrameSettings
    const settingsIn = (project: Project) => frameOf(project)!.settings!
    /** How many beads its outermost strand has. */
    const outer = (project: Project) => frameLayoutOf(frameOf(project)!)!.positions.filter(({ row, column }) => row >= 1000 && column === 0).length
    /** An earring's top woven in a Technique, made in brick stitch. */
    const wovenIn = (technique: 'brick' | 'loom' | 'peyote', project: Project) =>
      technique === 'brick' ? project : technique === 'loom' ? changed(project, { technique }) : peyoteEarring(settingsIn(project))
    const rangeOf = (project: Project, id: string) => {
      const { min, max } = settingValuesOf(frameOf(project)!).find(({ name }) => name === id)!
      return [min, max]
    }

    it('has Body rows and Tail length of its own, no other top or fringe any', () => {
      expect(settingValuesOf(frameOf(earring(long))!).map(({ name }) => name)).toEqual(['topWidth', 'topRows', 'bodyRows', 'fringeLength', 'tailLength'])
      const other = earring({ ...long, topShape: 'diamond', fringeStyle: 'v' })
      expect(settingValuesOf(frameOf(other)!).map(({ name }) => name)).toEqual(['topWidth', 'topRows', 'fringeLength', 'fringeStep'])
      expect(Object.keys(settingsIn(other))).not.toContain('bodyRows')
    })

    it('steps Body rows two at a time in brick stitch, by its Drop, so both points meet them, and one at a time elsewhere', () => {
      const project = earring(long)
      expect([1, -1].map((by) => settingsIn(changed(project, { settings: { bodyRows: 14 + by } })).bodyRows)).toEqual([16, 12])
      expect(rangeOf(project, 'bodyRows')).toEqual([0, 60])
      const twoDrop = changed(project, { techniqueSettings: { brickDrop: 2 } })
      expect([settingsIn(twoDrop).bodyRows, settingsIn(changed(twoDrop, { settings: { bodyRows: 13 } })).bodyRows]).toEqual([12, 16])
      for (const technique of ['loom', 'peyote'] as const) expect(settingsIn(changed(wovenIn(technique, project), { settings: { bodyRows: 15 } })).bodyRows, technique).toBe(15)
    })

    it('leaves Top rows to its point, and a point top without a body', () => {
      expect(settingsIn(changed(earring(long), { settings: { topRows: 16 } }))).toMatchObject({ topWidth: 16, topRows: 16, bodyRows: 14 })
      expect(settingsIn(earring({ ...settings, bodyRows: 14 }))).toEqual(settings)
    })

    it('hangs its tail no lower than leaves every strand beside it a bead', () => {
      const project = earring(long)
      expect(rangeOf(project, 'tailLength')).toEqual([1, 71])
      expect(outer(changed(project, { settings: { tailLength: 200 } }))).toBe(1)
      expect(settingsIn(changed(project, { settings: { fringeLength: 20 } }))).toMatchObject({ fringeLength: 20, tailLength: 21 })
      // A shorter fringe than any tail fits stays long enough for one, however wide.
      for (const technique of ['brick', 'loom', 'peyote'] as const) {
        for (const topWidth of [3, 15, 75]) {
          const short = wovenIn(technique, earring({ ...long, topWidth, topRows: 75, fringeLength: 4, pair: undefined }))
          const { panels, positions } = frameLayoutOf(frameOf(short)!)!
          const ends = panels.flatMap(({ strand }, panel) => (strand ? [positions.filter((each) => each.panel === panel).at(-1)!.row] : []))
          expect(settingsIn(short).tailLength, `${technique}, ${topWidth} wide`).toBeGreaterThanOrEqual(1)
          // A strand a side at least ends higher than the tail, none of them at the same bead.
          expect(new Set(ends.slice(0, Math.ceil(ends.length / 2))).size, `${technique}, ${topWidth} wide`).toBe(Math.ceil(ends.length / 2))
        }
      }
    })

    it('stays whole as Width changes, its body and tail kept and the outer strands their length', () => {
      for (const technique of ['brick', 'loom', 'peyote'] as const) {
        const project = wovenIn(technique, earring(long))
        const wider = changed(project, { settings: { topWidth: 21 } })
        expect(settingsIn(wider), technique).toMatchObject({ topWidth: 21, bodyRows: 14, tailLength: 28 })
        expect(outer(wider), technique).toBe(outer(project))
      }
    })

    it('keeps each bead in its part as Body rows step', () => {
      const project = paintFrame(earring(long), [{ row: 14, column: 0 }, { row: 513, column: 0 }, { row: 1014, column: 7 }], RED)
      expect(beadCount(frameOf(project)!.beads)).toBe(3)
      for (const bodyRows of [0, 20]) expect(frameOf(changed(project, { settings: { bodyRows } }))!.beads, `${bodyRows} rows`).toEqual(frameOf(project)!.beads)
    })

    it('is saved with its shape, every bead where it was', () => {
      const project = paintFrame(earring(long), [{ row: -1000, column: 0 }, { row: -987, column: 13 }, { row: 513, column: 0 }, { row: 1083, column: 7 }], RED)
      expect(beadCount(frameOf(project)!.beads)).toBe(4)
      expect(frameOf(parseProjectsFile(serializeProject(project)).projects![0]!)).toEqual(frameOf(project))
    })
  })

  describe('with an arrowhead top (ticket 1434)', () => {
    const arrowhead = { topWidth: 9, topRows: 9, lowerRows: 3, topShape: 'arrowhead', fringeStyle: 'v', fringeLength: 24, fringeStep: 2, pair: true } as const satisfies FrameSettings
    const valuesOf = (project: Project) => settingValuesOf(frameOf(project)!)
    const lowerRows = (project: Project) => valuesOf(project).find(({ name }) => name === 'lowerRows')

    it('has Lower rows of its own, no other top any', () => {
      expect(valuesOf(earring(arrowhead)).map(({ name }) => name)).toEqual(['topWidth', 'topRows', 'lowerRows', 'fringeLength', 'fringeStep'])
      for (const topShape of ['point', 'diamond'] as const) {
        const other = earring({ ...arrowhead, topShape })
        expect(lowerRows(other), topShape).toBeUndefined()
        expect(frameOf(other)!.settings, topShape).not.toHaveProperty('lowerRows')
      }
    })

    it('takes from 1 Lower row to where three strands are left, in every Technique and Drop, a narrower top or a new Weave fewer', () => {
      const range = (project: Project) => [lowerRows(project)!.min, lowerRows(project)!.max]
      const project = earring(arrowhead)
      expect(range(project)).toEqual([1, 6])
      expect(range(changed(project, { techniqueSettings: { brickDrop: 2 } }))).toEqual([1, 12])
      expect(range(changed(project, { technique: 'loom' }))).toEqual([1, 3])
      expect(range(peyoteEarring(arrowhead))).toEqual([1, 3])
      expect(range(peyoteEarring({ ...arrowhead, topWidth: 14, topRows: 14 }, 2))).toEqual([1, 2])
      expect(frameOf(changed(project, { settings: { topWidth: 5 } }))!.settings).toMatchObject({ topWidth: 5, topRows: 5, lowerRows: 2 })
      expect(frameOf(changed(earring({ ...arrowhead, lowerRows: 6 }), { technique: 'loom' }))!.settings).toMatchObject({ topWidth: 9, lowerRows: 3 })
    })

    it('is at least five beads wide, so a new Technique never has to widen it', () => {
      const narrowest = (project: Project) => valuesOf(project).find(({ name }) => name === 'topWidth')!.min
      expect(narrowest(earring(arrowhead))).toBe(5)
      expect(narrowest(changed(earring(arrowhead), { technique: 'loom' }))).toBe(5)
      expect(narrowest(peyoteEarring(arrowhead))).toBe(5)
      expect([2, 3].map((drop) => narrowest(peyoteEarring({ ...arrowhead, topWidth: 18, topRows: 18 }, drop)))).toEqual([10, 9])
    })

    it('keeps the fringe centred as Lower rows change, no painted strand moving more than half a bead across and none lost till its place goes', () => {
      const project = paintFrame(earring(arrowhead), [...frameGeometryOf(earring(arrowhead), frameIdIn(earring(arrowhead))).positions()], RED)
      for (const [rows, strands] of [[1, 8], [2, 7], [4, 5], [6, 3]] as const) {
        const next = changed(project, { settings: { lowerRows: rows } })
        const { positions, pair } = frameLayoutOf(frameOf(next)!)!
        const firsts = positions.filter(({ row, column }) => row === 1000 && column < 1000)
        const widest = positions.filter(({ row, column }) => row === 0 && column < 1000)
        const middle = (beads: typeof firsts) => (beads[0]!.x + beads.at(-1)!.x) / 2
        expect(firsts, `${rows} rows`).toHaveLength(strands)
        expect(middle(firsts), `${rows} rows`).toBeCloseTo(middle(widest))
        expect(firsts.every(({ column, x }) => Math.abs(x - widest[0]!.x - column) <= 0.5 + 1e-9), `${rows} rows`).toBe(true)
        expect(pair!.x, `${rows} rows`).toBe(arrowhead.topWidth + 3)
        expect(beadCount(frameOf(next)!.beads) + beadCount(frameOf(next)!.folded ?? {}), `${rows} rows`).toBe(beadCount(frameOf(project)!.beads))
        expect(frameOf(changed(next, { settings: { lowerRows: 3 } }))!.beads, `${rows} rows`).toEqual(frameOf(project)!.beads)
      }
    })

    it('leaves Lower rows to its stepper: the bottom handle drives Fringe length, and Undo and a file keep every bead', () => {
      const project = paintFrame(earring(arrowhead), [{ row: 502, column: 0 }, { row: 1010, column: 4 }, base], RED)
      expect(frameOf(changed(project, { set: { ...ownRect(project), rows: ownRect(project).rows + 2 } }))!.settings).toEqual({ ...arrowhead, fringeLength: 26 })
      expect(frameOf(parseProjectsFile(serializeProject(project)).projects![0]!)).toEqual(frameOf(project))
    })
  })

  describe('with a Slanted fringe (ticket 1432)', () => {
    const slanted = { topWidth: 10, topRows: 10, fringeStyle: 'slanted', fringeLength: 95, fringeStep: 3, pair: true } as const satisfies FrameSettings
    const painted = (project: Project) => paintFrame(project, [...frameGeometryOf(project, frameIdIn(project)).positions()], RED)
    const lengths = (project: Project) => {
      const strands = new Map<number, number>()
      for (const { row, column } of frameLayoutOf(frameOf(project)!)!.positions) if (row >= 1000) strands.set(column, (strands.get(column) ?? 0) + 1)
      return [...strands.values()]
    }
    /** Every painted bead of one earring, measured from its own strand on the side a drag of `edge` leaves put. */
    const placesOn = (project: Project, earringAt: number, edge: 'left' | 'right') => {
      const geometry = frameGeometryOf(project, frameIdIn(project))
      const kept = geometry.place({ row: 1000, column: 1000 * earringAt + (edge === 'left' ? frameOf(project)!.settings!.topWidth! - 1 : 0) })!.box
      const places: string[] = []
      forEachBead(frameOf(project)!.beads, (row, column) => {
        if (Math.floor(column / 1000) !== earringAt) return
        const { box } = geometry.place({ row, column })!
        places.push(`${(box.x - kept.x).toFixed(2)}:${(box.y - kept.y).toFixed(2)}`)
      })
      return places.sort()
    }
    const dragged = (project: Project, edge: 'left' | 'right', by: number) => {
      const frame = ownRect(project)
      return edge === 'left' ? { ...frame, column: -by, columns: frame.columns + by } : { ...frame, columns: frame.columns + by }
    }

    it('moves Fringe length a Fringe step for each strand gained or lost, so the shortest keeps its length, within its range', () => {
      const project = earring(slanted)
      expect(Math.min(...lengths(project))).toBe(68)
      for (const topWidth of [3, 9, 11, 20]) {
        const changedTo = changed(project, { settings: { topWidth } })
        expect(frameOf(changedTo)!.settings).toMatchObject({ topWidth, topRows: topWidth, fringeLength: 95 + 3 * (topWidth - 10) })
        expect(Math.min(...lengths(changedTo))).toBe(68)
      }
      expect(frameOf(changed(project, { settings: { topWidth: 75 } }))!.settings!.fringeLength).toBe(200)
    })

    it.each(['left', 'right'] as const)('gains and loses strands on the side its %s handle drags, on both earrings, every other bead staying where it lay', (edge) => {
      const project = painted(earring(slanted))
      const wider = changed(project, { set: dragged(project, edge, 4) })
      const narrower = changed(project, { set: dragged(project, edge, -4) })
      expect([frameOf(wider), frameOf(narrower)].map((frame) => frame!.settings)).toEqual([{ ...slanted, topWidth: 12 }, { ...slanted, topWidth: 8, topRows: 8 }])
      for (const each of [0, 1]) {
        expect(placesOn(project, each, edge)).toEqual(expect.arrayContaining(placesOn(wider, each, edge)))
        expect(placesOn(project, each, edge)).toEqual(expect.arrayContaining(placesOn(narrower, each, edge)))
      }
      const back = changed(narrower, { set: dragged(narrower, edge, 4) })
      expect(frameOf(changed(back, { settings: { topRows: 10 } }))!.beads).toEqual(frameOf(project)!.beads)
    })

    it('is saved with its style, every bead where it was', () => {
      const project = paintFrame(earring(slanted), [base, { row: 1094, column: 9 }, { row: 1094, column: 1000 }], RED)
      expect(beadCount(frameOf(project)!.beads)).toBe(3)
      expect(frameOf(parseProjectsFile(serializeProject(project)).projects![0]!)).toEqual(frameOf(project))
    })
  })

  it('has a Fringe step of 1 to 6 in a V, none in a straight fringe, 2 where none is saved (ticket 1431)', () => {
    const names = (project: Project) => settingValuesOf(frameOf(project)!).map(({ name }) => name)
    const v = earring({ ...settings, fringeStyle: 'v' })
    expect(names(earring({ ...settings, fringeStep: 4 }))).toEqual(['topWidth', 'topRows', 'fringeLength'])
    expect(frameOf(earring({ ...settings, fringeStep: 4 }))!.settings).toEqual(settings)
    expect(settingValuesOf(frameOf(v)!).at(-1)).toEqual({ name: 'fringeStep', value: 2, min: 1, max: 6 })
  })

  it('folds what a steeper Fringe step takes off the outer strands until it is back, the longest strand as it was (ticket 1431)', () => {
    const v = earring({ ...settings, topWidth: 7, fringeStyle: 'v', fringeLength: 12 })
    const painted = paintFrame(v, [base, { row: 1005, column: 0 }, { row: 1011, column: 3 }], RED)
    const steep = changed(painted, { settings: { fringeStep: 3 } })
    expect(frameOf(steep)!.settings).toMatchObject({ topWidth: 7, fringeLength: 12, fringeStep: 3 })
    expect(frameOf(steep)!.beads).toEqual({ [base.row]: { [base.column]: RED }, 1011: { 3: RED } })
    expect(frameOf(changed(steep, { settings: { fringeStep: 2 } }))!.beads).toEqual(frameOf(painted)!.beads)
  })

  it('opens a V saved before Fringe step with every bead where it was (ticket 1431)', () => {
    const project = paintFrame(earring({ ...settings, fringeStyle: 'v' }), [base, { row: 1004, column: 0 }, { row: 1008, column: 2 }], RED)
    const saved = serializeProject(project)
    const before = saved.replace(/,\s*"fringeStep":\s*2/, '')
    expect(before).not.toBe(saved)
    expect(parseProjectsFile(before).projects).toEqual(parseProjectsFile(saved).projects)
  })

  it('paints its top and its strands, and nothing on the Seam between them', () => {
    const painted = paintFrame(earring(), [base, strandEnd, { row: 1009, column: 0 }, { row: 4, column: 0 }], RED)
    expect(beadCount(frameOf(painted)!.beads)).toBe(2)
  })

  it('changes one setting at a time, keeping every bead still in it, and folds the strands\' ends a V or a shorter fringe leaves out until they come back (ticket 0640)', () => {
    const project = paintFrame(earring(), [base, strandEnd], RED)
    const longer = changed(project, { settings: { fringeLength: 12 } })
    expect(frameOf(longer)!.settings).toEqual({ ...settings, fringeLength: 12 })
    expect(frameOf(longer)!.beads).toEqual(frameOf(project)!.beads)
    const shorter = changed(project, { settings: { fringeLength: 8 } })
    expect(frameOf(shorter)!.beads).toEqual({ [base.row]: { [base.column]: RED } })
    expect(frameOf(shorter)!.folded).toEqual({ [strandEnd.row]: { [strandEnd.column]: RED } })
    expect(frameOf(changed(shorter, { settings: { fringeLength: 9 } }))!.beads).toEqual(frameOf(project)!.beads)
    const v = changed(project, { settings: { fringeStyle: 'v' } })
    expect(colorAt(frameOf(v)!.beads, 0, 0)).toBe(RED)
    expect(colorAt(frameOf(v)!.folded!, strandEnd.row, strandEnd.column)).toBe(RED)
    expect(frameOf(changed(v, { settings: { fringeStyle: 'straight' } }))!.beads).toEqual(frameOf(project)!.beads)
    expect(changeFrame(project, { settings: { fringeStyle: 'straight' } }, frameIdIn(project)).kind).toBe('unchanged')
  })

  it('moves with its beads, takes them with it on Remove Frame, and comes back from the Project file', () => {
    const project = paintFrame(earring(), [base, strandEnd], RED)
    expect(frameOf(changed(project, { move: { x: 3 * BEAD, y: 2 * BEAD } }))!.beads).toEqual(frameOf(project)!.beads)
    const removed = changed(project, { remove: true })
    expect(frameOf(removed)).toBeUndefined()
    expect(beadCount(beadsOfLayer(removed, 'canvas'))).toBe(0)
    expect(parseProjectsFile(serializeProject(project)).projects).toEqual([withColorsInPalette(project)])
  })
})

describe('a Fringe earring pair\'s top and fringe, each its own section', () => {
  /** The Earrings Starter's Frame: a pair, its top 2-drop brick stitch. */
  const earrings = () =>
    changed(open(), {
      custom: { shape: 'fringeEarring', settings: { topWidth: 6, topRows: 12, fringeStyle: 'straight', fringeLength: 10, pair: true }, centre: { row: 30, column: 40 }, weave: { technique: 'brick', techniqueSettings: { brickDrop: 2 } } },
    })
  const filledFrom = (bead: { row: number; column: number }) => frameOf(onLayer(earrings(), FRAME_ID, (view) => fillArea(view, bead.row, bead.column, RED)))!.beads
  const at = (beads: ReturnType<typeof filledFrom>, row: number, column: number) => colorAt(beads, row, column)

  it('fills only the top from a top bead, never down the strands that touch its base row', () => {
    const beads = filledFrom({ row: 0, column: 0 })
    expect([at(beads, 0, 5), at(beads, 1000, 0), at(beads, 0, 1000)]).toEqual([RED, null, null])
  })

  it('fills only the fringe from a strand, every strand of that earring and never up into its top', () => {
    const beads = filledFrom({ row: 1000, column: 0 })
    expect([at(beads, 1009, 5), at(beads, 0, 0), at(beads, 1000, 1000)]).toEqual([RED, null, null])
  })

  it.each(['brick', 'peyote', 'loom'] as const)('fills a whole %s arrowhead top, and the whole fringe under it, each from one bead (ticket 1434)', (technique) => {
    const arrowhead = changed(open(), { custom: { shape: 'fringeEarring', settings: { topWidth: 9, topRows: 5, lowerRows: 2, topShape: 'arrowhead', fringeStyle: 'v', fringeLength: 20 }, centre: { row: 30, column: 40 }, weave: { technique } } })
    const names = frameLayoutOf({ ...frameOf(arrowhead)!, technique })!.positions
    const top = names.filter(({ row }) => row < 1000)
    const filled = (bead: { row: number; column: number }) => beadCount(frameOf(onLayer(arrowhead, FRAME_ID, (view) => fillArea(view, bead.row, bead.column, RED)))!.beads)
    expect(filled(top.find(({ row }) => row === 501)!)).toBe(top.length)
    expect(filled(names.find(({ row, column }) => row >= 1000 && column === 4)!)).toBe(names.length - top.length)
  })

  it.each(['brick', 'peyote', 'loom'] as const)('fills a whole %s diamond from either half, and the whole fringe round it from a strand in its notch (ticket 1433)', (technique) => {
    const diamond = changed(open(), { custom: { shape: 'fringeEarring', settings: { topWidth: 9, topRows: 5, topShape: 'diamond', fringeStyle: 'v', fringeLength: 20 }, centre: { row: 30, column: 40 }, weave: { technique } } })
    const names = frameLayoutOf({ ...frameOf(diamond)!, technique })!.positions
    const top = names.filter(({ row }) => row < 1000)
    const filled = (bead: { row: number; column: number }) => beadCount(frameOf(onLayer(diamond, FRAME_ID, (view) => fillArea(view, bead.row, bead.column, RED)))!.beads)
    expect([top[0]!, top.filter(({ row }) => row >= 500).at(-1)!].map(filled)).toEqual([top.length, top.length])
    expect(filled(names.find(({ row, column }) => row >= 1000 && column === 4)!)).toBe(names.length - top.length)
  })

  it('keeps a Fill on the second earring to its own top or fringe', () => {
    const top = filledFrom({ row: 0, column: 1000 })
    expect([at(top, 0, 1005), at(top, 1000, 1000), at(top, 0, 0)]).toEqual([RED, null, null])
    const fringe = filledFrom({ row: 1000, column: 1000 })
    expect([at(fringe, 1009, 1005), at(fringe, 0, 1000), at(fringe, 1000, 0)]).toEqual([RED, null, null])
  })
})
