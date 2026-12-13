// @vitest-environment node
import { FRAME_ID, frameIdIn } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { beadsFromColors, forEachBead, withColors, type BeadMap } from './canvas'
import { createProject } from './createProject'
import { rowProgressOf } from './rowProgress'
import type { Project } from './project'
import type { GridPosition, Layer } from './grid'
import { onLayer } from './layers'
import { describeWeave, type Technique, type Weave } from './weave'
import { withFrame } from '../testUtils/withFrame'
import { coveredByRotation, rotateFrame, rotateLayerSelection, rotateSelection, rotatedSelection, type TurnRun } from './rotate'
import { laidFrame } from './frameOrientation'
import { copyLayerSelection, pasteOnLayer, pastedCrosswise, type PastedStagger, type Selection } from './selection'
import { beadsOfLayer, frameOf } from './layerRecord'
import { placeOf } from '../testUtils/placeOf'
import { frameSheetOf, type LayersChange, withLayers } from '../testUtils/layerFields'

const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 2, unit: 'beads' } })

function withBeads(beads: BeadMap, extra: LayersChange = {}): Project {
  return withLayers(base, { beads, frame: { technique: 'loom' as const, row: 0, column: 0, rows: 40, columns: 40, beads: {} }, ...extra })
}

/** A 2 x 3 Selection at (10, 10) holding:  A B C / D . F  */
const SELECTION: Selection = { top: 10, left: 10, rows: 2, columns: 3 }
const SELECTION_BEADS = beadsFromColors(
  [
    ['#aa0000', '#bb0000', '#cc0000'],
    ['#dd0000', null, '#ff0000'],
  ],
  { row: 10, column: 10 },
)

function positionsOf(beads: BeadMap): string[] {
  const found: string[] = []
  forEachBead(beads, (row, column, color) => found.push(`${row},${column}:${color}`))
  return found.sort()
}

describe('rotateSelection', () => {
  it('turns the Selection\'s beads a quarter clockwise about its centre and leaves the Frame alone', () => {
    const project = withBeads(SELECTION_BEADS)
    const result = rotateSelection(project, SELECTION)

    // 2 rows x 3 columns becomes 3 rows x 2 columns about the same middle.
    expect(result.selection).toMatchObject({ top: 10, left: 11, rows: 3, columns: 2 })
    expect(frameSheetOf(result.project)).toEqual(frameSheetOf(project))
    expect(rowProgressOf(result.project, frameIdIn(result.project))).toEqual(rowProgressOf(project, frameIdIn(project)))
    // Clockwise: the old left column (A, D) is now the top row, read right to left... D A / . B / F C
    expect(positionsOf(beadsOfLayer(result.project, 'canvas'))).toEqual(
      positionsOf(
        beadsFromColors(
          [
            ['#dd0000', '#aa0000'],
            [null, '#bb0000'],
            ['#ff0000', '#cc0000'],
          ],
          { row: 10, column: 11 },
        ),
      ),
    )
  })

  it('four turns bring everything home', () => {
    let project = withBeads(SELECTION_BEADS)
    let selection = SELECTION
    for (let turn = 0; turn < 4; turn += 1) {
      const turned = rotateSelection(project, selection)
      project = turned.project
      selection = turned.selection
    }
    expect(selection).toEqual(SELECTION)
    expect(positionsOf(beadsOfLayer(project, 'canvas'))).toEqual(positionsOf(SELECTION_BEADS))
  })

  it('replaces the beads under the turned footprint', () => {
    // The turned 3 x 2 reaches row 12, below the 2 x 3 Selection, and column 11 of it is bead F.
    const beads = withColors(SELECTION_BEADS, [{ row: 12, column: 11, color: '#123456' }])
    const result = rotateSelection(withBeads(beads), SELECTION)
    expect(positionsOf(beadsOfLayer(result.project, 'canvas'))).not.toContain('12,11:#123456')
    expect(positionsOf(beadsOfLayer(result.project, 'canvas'))).toContain('12,11:#ff0000')
  })

  it('leaves beads outside both rectangles where they are', () => {
    const beads = withColors(SELECTION_BEADS, [{ row: 30, column: 30, color: '#123456' }])
    expect(positionsOf(beadsOfLayer(rotateSelection(withBeads(beads), SELECTION).project, 'canvas'))).toContain('30,30:#123456')
  })

  it('turns the rectangle about its middle, wherever the stagger falls', () => {
    expect(rotatedSelection({ top: 10, left: 11, rows: 2, columns: 5 })).toEqual({ top: 9, left: 13, rows: 5, columns: 2 })
  })
})

describe('coveredByRotation', () => {
  const beads = withColors(SELECTION_BEADS, [
    { row: 12, column: 11, color: '#123456' },
    { row: 30, column: 30, color: '#123456' },
  ])
  const own = [{ row: 10, column: 11 }]

  it('counts the beads not the turn\'s own that it landed on and replaced', () => {
    const after = withColors(beads, [{ row: 12, column: 11, color: '#ff0000' }, { row: 10, column: 11, color: null }])
    expect(coveredByRotation(beads, after, own, [{ row: 10, column: 11 }, { row: 12, column: 11 }])).toBe(1)
  })

  it('counts nothing a trimmed turn left in place', () => {
    expect(coveredByRotation(beads, beads, own, [{ row: 12, column: 11 }])).toBe(0)
  })
})

describe('rotateLayerSelection (ADR 0066)', () => {
  const frame = { technique: 'loom' as const, row: 10, column: 10, rows: 3, columns: 3 }
  const inFrame = (beads: BeadMap, extra: LayersChange = {}): Project => (withLayers(base, { beads: {}, frame: { ...frame, beads }, ...extra }))

  it('turns the Canvas\'s beads for a Selection on the Canvas, in Canvas positions', () => {
    const project = withBeads(SELECTION_BEADS, { frame: undefined })
    const result = rotateLayerSelection(project, SELECTION)
    expect(result.selection).toMatchObject({ top: 10, left: 11, rows: 3, columns: 2 })
    expect(positionsOf(beadsOfLayer(result.project, 'canvas'))).toEqual(positionsOf(beadsOfLayer(rotateSelection(project, SELECTION).project, 'canvas')))
  })

  it('turns the Frame\'s own beads for a Selection that begins in the Frame, and answers in the Frame\'s own positions', () => {
    const project = inFrame(beadsFromColors([['#aa0000', '#bb0000', null], [null, null, null]]), { beads: withColors({}, [{ row: 11, column: 11, color: '#999999' }]) })
    const result = rotateLayerSelection(project, { top: 0, left: 0, rows: 2, columns: 2, layer: frameIdIn(project) })
    expect(result.selection).toMatchObject({ top: 0, left: 0, rows: 2, columns: 2 })
    expect(positionsOf(frameOf(result.project)!.beads)).toEqual(['0,1:#aa0000', '1,1:#bb0000'])
    expect(beadsOfLayer(result.project, 'canvas')).toEqual(beadsOfLayer(project, 'canvas'))
  })

  it('drops what the turn would put outside the Frame', () => {
    const project = inFrame(beadsFromColors([['#aa0000', '#bb0000', '#cc0000']]))
    // A 1 x 3 row turned upright would stand 3 rows tall from row -1 to 1 about the Selection\'s middle, partly above the Frame.
    const result = rotateLayerSelection(project, { top: 0, left: 0, rows: 1, columns: 3, layer: frameIdIn(project) })
    expect(positionsOf(frameOf(result.project)!.beads).every((entry) => Number(entry.split(',')[0]) >= 0)).toBe(true)
    expect(positionsOf(frameOf(result.project)!.beads)).toHaveLength(2)
  })

  it('counts the layer\'s beads outside the Selection that the turn replaced', () => {
    const project = inFrame(beadsFromColors([['#aa0000', '#bb0000', null], ['#dd0000', '#ee0000', null], [null, '#123456', null]]))
    expect(rotateLayerSelection(project, { top: 0, left: 0, rows: 1, columns: 2, layer: frameIdIn(project) }).covered).toBe(1)
  })

  it('turns only the Canvas beads clear of the Frame and its margin for a Canvas Selection across them (ticket 0659)', () => {
    const canvas = withColors({}, [
      { row: 2, column: 2, color: '#aa0000' },
      { row: 8, column: 10, color: '#00aa00' },
      { row: 10, column: 10, color: '#0000aa' },
    ])
    const project = inFrame({}, { beads: canvas })
    const result = rotateLayerSelection(project, { top: 2, left: 2, rows: 9, columns: 9, layer: 'canvas' })
    expect(positionsOf(beadsOfLayer(result.project, 'canvas'))).toEqual(['10,10:#0000aa', '2,10:#aa0000', '8,10:#00aa00'])
  })
})

describe('rotateFrame (tickets 471, 0667, ADR 0052, 0079)', () => {
  const frame = { technique: 'loom' as const, row: 20, column: 20, rows: 4, columns: 6 }
  const framed = (beads: BeadMap, extra: LayersChange = {}): Project => (withLayers(base, { beads: {}, frame: { ...frame, beads }, ...extra }))

  it('steps the Frame\'s orientation about its centre: its beads keep their own rows and columns, what it covers turns', () => {
    const project = framed(withColors({}, [{ row: 0, column: 0, color: '#aa0000' }, { row: 3, column: 5, color: '#bb0000' }]))
    const turned = rotateFrame(project, frameIdIn(project))!

    // The 4 x 6 Frame at (20, 20) lies 6 x 4 about the same centre, at (19, 21); its own size and beads are as they were.
    expect(frameOf(turned)).toMatchObject({ rows: 4, columns: 6, quarterTurns: 1 })
    expect(frameOf(turned)!.centre).toEqual(frameOf(project)!.centre)
    expect(placeOf(turned)).toEqual({ row: 19, column: 21, rows: 6, columns: 4 })
    expect(frameOf(turned)!.beads).toBe(frameOf(project)!.beads)
    expect(laidFrame(turned, frameIdIn(turned))).toEqual({ row: 0, column: 0, rows: 6, columns: 4 })
  })

  it('comes back after four turns, upright again', () => {
    const project = framed(withColors({}, [{ row: 1, column: 2, color: '#aa0000' }]))
    let turned = project
    for (let i = 0; i < 4; i++) turned = rotateFrame(turned, frameIdIn(turned))!
    expect(frameSheetOf(turned)).toEqual(frameSheetOf(project))
  })

  it('leaves the Canvas where it is, and keeps the Frame\'s name', () => {
    const canvas = withColors({}, [{ row: 21, column: 22, color: '#999999' }])
    const project = framed(withColors({}, [{ row: 1, column: 2, color: '#aa0000' }]), { beads: canvas })
    const named = withLayers(project, { frame: { ...frameOf(project)!, name: 'Leaf' } })
    const turned = rotateFrame(named, frameIdIn(named))!
    expect(beadsOfLayer(turned, 'canvas')).toBe(canvas)
    expect(frameOf(turned)!.name).toBe('Leaf')
  })

  it('rewrites nothing on peyote and brick stitch, so no row snaps (ADR 0079)', () => {
    const beads = withColors({}, [{ row: 0, column: 0, color: '#aa0000' }, { row: 1, column: 3, color: '#bb0000' }])
    for (const [technique, techniqueSettings] of [['peyote', undefined], ['brick', { brickDrop: 3 }]] as const) {
      const project = withLayers(base, { technique, beads: {}, frame: { technique, ...(techniqueSettings ? { techniqueSettings } : {}), row: 20, column: 20, rows: 5, columns: 4, beads } })
      let turned: Project = project
      for (let turn = 1; turn <= 4; turn++) {
        turned = rotateFrame(turned, frameIdIn(turned))!
        expect(frameOf(turned)!.beads, `${technique} turn ${turn}`).toBe(beads)
        expect(frameOf(turned)).toMatchObject({ rows: 5, columns: 4 })
      }
      expect(frameSheetOf(turned)).toEqual(frameSheetOf(project))
    }
  })

  it('does nothing without a Frame', () => {
    expect(rotateFrame(withLayers(base, { beads: {}, frame: undefined }), frameIdIn(base))).toBeUndefined()
  })

  it('keeps its Folded beads as they are, in its own rows and columns (ticket 0638)', () => {
    const project = framed(withColors({}, [{ row: 0, column: 0, color: '#aa0000' }]))
    const folded = withLayers(project, { frame: { ...frameOf(project)!, folded: withColors({}, [{ row: 0, column: 7, color: '#cc0000' }]) } })
    expect(frameOf(rotateFrame(folded, frameIdIn(folded)))!.folded).toBe(frameOf(folded)!.folded)
  })
})

describe('rotating a Piece-tool shape (ticket 547)', () => {
  // A bar of three red beads with a blue bead beside its middle one, inside the bar's bounding rectangle.
  const beads = beadsFromColors(
    [
      ['#aa0000', '#aa0000', '#aa0000'],
      [null, '#0000bb', null],
    ],
    { row: 10, column: 10 },
  )
  const shape: Selection = {
    top: 10,
    left: 10,
    rows: 2,
    columns: 3,
    cells: [{ row: 10, column: 10 }, { row: 10, column: 11 }, { row: 10, column: 12 }],
  }

  it('turns its own beads, leaves the other Piece where it is and keeps the turned shape selected', () => {
    const result = rotateSelection(withBeads(beads), shape)
    expect(result.selection.cells).toHaveLength(3)
    expect(result.selection).toMatchObject({ rows: 3, columns: 2 })
    expect(positionsOf(beadsOfLayer(result.project, 'canvas')).filter((entry) => entry.endsWith('#aa0000'))).toHaveLength(3)
    // the blue bead is under the turned footprint but not on a turned cell: it stays
    expect(positionsOf(beadsOfLayer(result.project, 'canvas'))).toContain('11,11:#0000bb')
  })

  it('reports as covered only the beads the shape landed on', () => {
    expect(rotateLayerSelection(withBeads(beads, { frame: undefined }), shape).covered).toBe(0)
  })
})

/** A blob whose lines are all different, so a sheared one cannot pass for it: 5 rows, 4 columns. */
const BLOB = [
  [0, 0], [0, 1], [1, 1], [1, 2], [2, 0], [2, 1], [3, 1], [3, 3], [3, 2], [4, 0],
].map(([row, column]) => ({ row: row!, column: column! }))
/** A colour of its own for each bead, so beads swapping places show. */
const colorOf = (index: number) => `#0000${(index + 16).toString(16)}`

const CASES = [
  ['brick', 1],
  ['brick', 2],
  ['peyote', 1],
  ['peyote', 2],
] as const

const weaveFor = (technique: Technique, drop: number): Weave => ({ technique, techniqueSettings: { [`${technique}Drop`]: drop } })

function positions(beads: BeadMap): (GridPosition & { color: string })[] {
  const found: (GridPosition & { color: string })[] = []
  forEachBead(beads, (row, column, color) => found.push({ row, column, color }))
  return found
}

/** Where each bead is drawn, in half beads from the first in screen reading order, after `halfTurns` half turns or a
 * quarter turn clockwise: equal for two sets whose beads touch alike. */
function shape(weave: Weave, beads: BeadMap, quarters = 0): string[] {
  const points = positions(beads).map(({ color, ...cell }) => {
    let { x, y } = describeWeave(weave).center(cell, 1, 1)
    for (let turn = 0; turn < quarters; turn += 1) [x, y] = [-y, x]
    return { x, y, color }
  })
  const left = Math.min(...points.map(({ x }) => x))
  const top = Math.min(...points.map(({ y }) => y))
  return points.map(({ x, y, color }) => `${x - left},${y - top},${color}`).sort()
}

const blobAt = (row: number, column: number): BeadMap => withColors({}, BLOB.map((cell, index) => ({ row: cell.row + row, column: cell.column + column, color: colorOf(index) })))

function canvas(technique: Technique, drop: number, beads: BeadMap): Project {
  const base = createProject({ technique, techniqueSettings: { [`${technique}Drop`]: drop }, beadId: 'toho-cube-1.5mm' })
  return withLayers(base, { beads })
}

/** `turns` turns in a row, as the flow makes them: each given the run the last one left. */
function turn(project: Project, selection: Selection, turns: number, pasted?: PastedStagger) {
  let current = { project, selection, run: undefined as TurnRun | undefined }
  for (let step = 0; step < turns; step += 1) {
    const turned = rotateLayerSelection(current.project, current.selection, { run: current.run, pasted })
    current = { project: turned.project, selection: turned.selection, run: turned.run }
  }
  return current
}

describe.each(CASES)('turns in a row never drift (spec 1374), %s with a Drop of %i', (technique, drop) => {
  const weave = weaveFor(technique, drop)

  describe.each([0, 1, 2, 3])('from line %i', (line) => {
    const at = 10 + line
    const project = canvas(technique, drop, blobAt(at, at))
    const selection: Selection = { top: at, left: at, rows: 5, columns: 4, layer: 'canvas' }

    it('gives the starting beads and Selection after four', () => {
      const turned = turn(project, selection, 4)
      expect(turned.selection).toEqual(selection)
      expect(beadsOfLayer(turned.project, 'canvas')).toEqual(beadsOfLayer(project, 'canvas'))
    })

    it('keeps the same beads touching after two, and after two more from one', () => {
      const half = turn(project, selection, 2)
      expect(shape(weave, beadsOfLayer(half.project, 'canvas'))).toEqual(shape(weave, beadsOfLayer(project, 'canvas'), 2))
      const one = turn(project, selection, 1)
      const three = turn(project, selection, 3)
      expect(shape(weave, beadsOfLayer(three.project, 'canvas'))).toEqual(shape(weave, beadsOfLayer(one.project, 'canvas'), 2))
    })
  })

  it('gives a Piece\'s shape and its beads back after four', () => {
    const project = canvas(technique, drop, blobAt(11, 11))
    const cells = positions(beadsOfLayer(project, 'canvas')).map(({ row, column }) => ({ row, column }))
    const piece: Selection = { top: 11, left: 11, rows: 5, columns: 4, layer: 'canvas', cells }
    const turned = turn(project, piece, 4)
    expect(turned.selection).toEqual(piece)
    expect(beadsOfLayer(turned.project, 'canvas')).toEqual(beadsOfLayer(project, 'canvas'))
  })

  it('gives a Frame\'s beads back after four, those its edge cut on the way included', () => {
    const base = canvas(technique, drop, {})
    const framed = withFrame(base, { row: 0, column: 0, rows: 8, columns: 8 }, FRAME_ID)
    const project = onLayer(framed, FRAME_ID, () => blobAt(0, 0))
    const selection: Selection = { top: 0, left: 0, rows: 5, columns: 4, layer: FRAME_ID }
    const turned = turn(project, selection, 4)
    expect(turned.selection).toEqual(selection)
    expect(beadsOfLayer(turned.project, FRAME_ID)).toEqual(beadsOfLayer(project, FRAME_ID))
  })

  it('starts from what is there once the beads are edited or selected anew', () => {
    const project = canvas(technique, drop, blobAt(11, 11))
    const selection: Selection = { top: 11, left: 11, rows: 5, columns: 4, layer: 'canvas' }
    const first = rotateLayerSelection(project, selection)

    const edited = onLayer(first.project, 'canvas', ({ beads }) => withColors(beads, [{ row: 40, column: 40, color: '#ffffff' }]))
    const afterEdit = rotateLayerSelection(edited, first.selection, { run: first.run })
    expect(afterEdit.run).toMatchObject({ turns: 1, from: first.selection })

    const reselected = rotateLayerSelection(first.project, { ...first.selection }, { run: first.run })
    expect(reselected.run).toMatchObject({ turns: 1, from: first.selection })

    expect(rotateLayerSelection(first.project, first.selection, { run: first.run }).run).toMatchObject({ turns: 2, from: selection })
  })
})

describe.each([1, 2])('a piece pasted crosswise turns into the shape it was copied with, Drop %i', (drop) => {
  const peyote = weaveFor('peyote', drop)
  const brick = weaveFor('brick', drop)

  it.each([0, 1, 2, 3].flatMap((from) => [0, 1, 2, 3].map((to) => [from, to] as const)))('copied from brick row %i, pasted on peyote at column %i', (from, to) => {
    const source = canvas('brick', drop, blobAt(10 + from, 10))
    const block = copyLayerSelection(source, { top: 10 + from, left: 10, rows: 5, columns: 4, layer: 'canvas' })!
    // Peyote lying the same way as brick: upright.
    const upright = canvas('peyote', drop, {})
    const empty = withLayers(upright, { orientation: 0 })
    const aim = { row: 40, column: 40 + to }
    const project = pasteOnLayer(empty, block, aim)
    const layer: Layer = 'canvas'
    const pasted: PastedStagger = { ...pastedCrosswise(empty, block, aim)!, beads: beadsOfLayer(project, layer)! }
    const selection: Selection = { top: 38, left: 38 + to, rows: 9, columns: 8, layer }
    const original = beadsOfLayer(source, layer)!

    for (const turns of [1, 3]) {
      const turned = turn(project, selection, turns, pasted)
      expect(shape(peyote, beadsOfLayer(turned.project, layer)!), `${turns} turns`).toEqual(shape(brick, original, turns))
    }
    const half = turn(project, selection, 2, pasted)
    expect(shape(peyote, beadsOfLayer(half.project, layer)!)).toEqual(shape(peyote, beadsOfLayer(project, layer)!, 2))
    const round = turn(project, selection, 4, pasted)
    expect(beadsOfLayer(round.project, layer)).toEqual(beadsOfLayer(project, layer))
    expect(round.selection).toEqual(selection)
  })

  it('forgets the Paste once the beads change, or the Selection holds other than what was pasted', () => {
    const source = canvas('brick', drop, blobAt(11, 10))
    const block = copyLayerSelection(source, { top: 11, left: 10, rows: 5, columns: 4, layer: 'canvas' })!
    const empty = withLayers(canvas('peyote', drop, {}), { orientation: 0 })
    const aim = { row: 40, column: 41 }
    const project = pasteOnLayer(empty, block, aim)
    const pasted: PastedStagger = { ...pastedCrosswise(empty, block, aim)!, beads: beadsOfLayer(project, 'canvas')! }
    const selection: Selection = { top: 38, left: 39, rows: 9, columns: 8, layer: 'canvas' }
    const turnedBy = (from: Project, of: Selection, memory?: PastedStagger) => beadsOfLayer(rotateLayerSelection(from, of, { pasted: memory }).project, 'canvas')

    const edited = onLayer(project, 'canvas', ({ beads }) => withColors(beads, [{ row: 80, column: 80, color: '#ffffff' }]))
    expect(turnedBy(edited, selection, pasted)).toEqual(turnedBy(edited, selection))
    const part = { ...selection, rows: 3 }
    expect(turnedBy(project, part, pasted)).toEqual(turnedBy(project, part))
    expect(turnedBy(project, selection, pasted)).not.toEqual(turnedBy(project, selection))
  })
})
