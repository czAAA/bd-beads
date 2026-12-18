import { describe, expect, it } from 'vitest'
import { withColors, sameFrame } from './canvas'
import { frameAboutCentre, fitToDrawing, frameWithEdges, frameResizedAround, frameWithEdgeStep, frameWithSize, weaveStartedAt, wholeStitches } from './frame'
import { rowOffset, type Weave } from './weave'
import { bareProject } from '../testUtils/layerFields'

describe('wholeStitches (ticket 1403)', () => {
  const [startRow, startColumn] = [(weave: Weave, row: number) => wholeStitches(weave, { row, column: 0, rows: 1, columns: 1 }).row, (weave: Weave, column: number) => wholeStitches(weave, { row: 0, column: column, rows: 1, columns: 1 }).column]

  it('starts a rectangle where it is picked, each line being a stitch with a Drop of 1', () => {
    expect(startRow({ technique: 'loom' }, 3)).toBe(3)
    expect(startRow({ technique: 'brick' }, 3)).toBe(3)
    expect(startRow({ technique: 'brick' }, -3)).toBe(-3)
    expect(startColumn({ technique: 'peyote' }, 3)).toBe(3)
    expect(startRow({ technique: 'peyote' }, 3)).toBe(3)
  })

  it('keeps the bottom and right where they are when it moves the top or left back', () => {
    const weave = { technique: 'brick' as const, techniqueSettings: { brickDrop: 2 } }
    expect(wholeStitches(weave, { row: 5, column: 4, rows: 3, columns: 2 })).toEqual({ row: 4, column: 4, rows: 4, columns: 2 })
  })
})

describe('weaveStartedAt (ticket 1403)', () => {
  it('holds which line of the stagger the first line is, on the axis that staggers', () => {
    expect(weaveStartedAt({ technique: 'brick' }, 3, 5)).toEqual({ technique: 'brick', staggerStart: 1 })
    expect(weaveStartedAt({ technique: 'peyote' }, 3, 5)).toEqual({ technique: 'peyote', staggerStart: 1 })
    expect(weaveStartedAt({ technique: 'brick' }, 4, 5)).toEqual({ technique: 'brick' })
    expect(weaveStartedAt({ technique: 'loom' }, 3, 5)).toEqual({ technique: 'loom' })
  })

  it('adds to the start it already has, in the cycle of its Drop', () => {
    const weave = { technique: 'brick' as const, techniqueSettings: { brickDrop: 2 }, staggerStart: 3 }
    expect(weaveStartedAt(weave, 2, 0)).toEqual({ technique: 'brick', techniqueSettings: { brickDrop: 2 }, staggerStart: 1 })
  })

  it('shifts the first row of the Frame when it starts on a shifted one', () => {
    const weave = weaveStartedAt({ technique: 'brick' }, 3, 0)
    expect(rowOffset(weave, 0, 1)).toBe(0.5)
    expect(rowOffset(weave, 1, 1)).toBe(0)
  })
})

// A Frame's rectangles are in its own rows and columns, whose first are 0 (spec 1234, ticket 1237): `cell` is the bead under
// the pointer in them too, and the rectangle gives how far the Frame's own first moved.
describe('frameWithEdges', () => {
  const frame = { rows: 6, columns: 6 }

  it('drags one edge, or two for a corner, to the bead under the pointer', () => {
    expect(frameWithEdges({ technique: 'loom' }, frame, ['left'], { row: -4, column: -3 })).toEqual({ row: 0, column: -3, rows: 6, columns: 9 })
    expect(frameWithEdges({ technique: 'loom' }, frame, ['bottom', 'right'], { row: 8, column: 8 })).toEqual({ row: 0, column: 0, rows: 9, columns: 9 })
    expect(frameWithEdges({ technique: 'loom' }, frame, ['top', 'left'], { row: -2, column: -2 })).toEqual({ row: -2, column: -2, rows: 8, columns: 8 })
  })

  it('never lets an edge pass the one opposite it: one bead is the least', () => {
    expect(frameWithEdges({ technique: 'loom' }, frame, ['left'], { row: -4, column: 95 })).toEqual({ row: 0, column: 5, rows: 6, columns: 1 })
    expect(frameWithEdges({ technique: 'loom' }, frame, ['bottom'], { row: -54, column: -4 })).toEqual({ row: 0, column: 0, rows: 1, columns: 6 })
  })

  it('moves the top a row at a time for brick stitch, with the bottom where it was', () => {
    const brick = { rows: 6, columns: 3 }
    expect(frameWithEdges({ technique: 'brick' }, brick, ['top'], { row: -3, column: 0 })).toEqual({ row: -3, column: 0, rows: 9, columns: 3 })
  })

  it('moves the left a column at a time for peyote, with the right where it was (ticket 0734)', () => {
    const peyote = { rows: 3, columns: 6 }
    expect(frameWithEdges({ technique: 'peyote' }, peyote, ['left'], { row: 0, column: -3 })).toEqual({ row: 0, column: -3, rows: 3, columns: 9 })
    expect(frameWithEdges({ technique: 'peyote' }, peyote, ['top'], { row: -1, column: 0 })).toEqual({ row: -1, column: 0, rows: 4, columns: 6 })
  })
})

// Alt + a corner drag (ticket 1347): the one-sided drag's growth, given to the opposite sides too.
describe('frameAboutCentre', () => {
  const frame = { rows: 10, columns: 8 }
  const corner = ['bottom', 'right'] as const

  it('moves each side as far as the dragged one, two beads of size for each bead', () => {
    expect(frameAboutCentre({ technique: 'loom' }, frame, frameWithEdges({ technique: 'loom' }, frame, corner, { row: 12, column: 8 }))).toEqual({ row: -3, column: -1, rows: 16, columns: 10 })
    expect(frameAboutCentre({ technique: 'loom' }, frame, frameWithEdges({ technique: 'loom' }, frame, ['top', 'left'], { row: 2, column: 1 }))).toEqual({ row: 2, column: 1, rows: 6, columns: 6 })
  })

  it('moves by whole stitches where the lines stagger, from any corner', () => {
    expect(frameAboutCentre({ technique: 'brick' }, frame, frameWithEdges({ technique: 'brick' }, frame, corner, { row: 10, column: 8 }))).toEqual({ row: -1, column: -1, rows: 12, columns: 10 })
    expect(frameAboutCentre({ technique: 'peyote' }, frame, frameWithEdges({ technique: 'peyote' }, frame, corner, { row: 10, column: 8 }))).toEqual({ row: -1, column: -1, rows: 12, columns: 10 })
  })

  it('stops while the Frame still holds a bead each way', () => {
    expect(frameAboutCentre({ technique: 'loom' }, frame, frameWithEdges({ technique: 'loom' }, frame, corner, { row: -20, column: -20 }))).toEqual({ row: 4, column: 3, rows: 2, columns: 2 })
    expect(frameAboutCentre({ technique: 'brick' }, frame, frameWithEdges({ technique: 'brick' }, frame, corner, { row: -20, column: -20 }))).toEqual({ row: 4, column: 3, rows: 2, columns: 2 })
  })
})

describe('frameWithSize', () => {
  it('changes the size from the top-left corner and never below one bead', () => {
    expect(frameWithSize(10, 2)).toEqual({ row: 0, column: 0, rows: 2, columns: 10 })
    expect(frameWithSize(0, -3)).toEqual({ row: 0, column: 0, rows: 1, columns: 1 })
  })
})

describe('fitToDrawing', () => {
  const beads = withColors({}, [
    { row: 1, column: -3, color: '#f00' },
    { row: 6, column: 8, color: '#f00' },
  ])

  it('wraps every bead drawn', () => {
    expect(fitToDrawing(bareProject({ technique: 'loom', beads }))).toEqual({ row: 1, column: -3, rows: 6, columns: 12 })
  })

  it('leaves out beads the current Frame covers', () => {
    const current = { technique: 'loom' as const, row: 20, column: 20, rows: 3, columns: 3, beads: {} }
    const withHidden = withColors(beads, [{ row: 21, column: 21, color: '#f00' }])
    expect(fitToDrawing(bareProject({ technique: 'loom', beads: withHidden, frame: current }))).toEqual({ row: 1, column: -3, rows: 6, columns: 12 })
  })

  it('wraps the Canvas beads that show only, leaving out those a Frame covers and the Frame\'s own beads (spec 1234)', () => {
    const frame = { technique: 'loom' as const, row: 20, column: 20, rows: 5, columns: 5, beads: withColors({}, [{ row: 4, column: 2, color: '#0f0' }]) }
    const covered = withColors(beads, [{ row: 21, column: 21, color: '#f00' }])
    expect(fitToDrawing(bareProject({ technique: 'loom', beads: covered, frame }))).toEqual({ row: 1, column: -3, rows: 6, columns: 12 })
  })

  it('starts on the first row drawn where rows alternate, with no empty row above', () => {
    expect(fitToDrawing(bareProject({ technique: 'brick', beads }))).toEqual({ row: 1, column: -3, rows: 6, columns: 12 })
  })

  it('starts on the first column drawn where columns alternate, with no empty column beside it (ticket 0734)', () => {
    expect(fitToDrawing(bareProject({ technique: 'peyote', beads }))).toEqual({ row: 1, column: -3, rows: 6, columns: 12 })
  })

  it('is nothing for an empty canvas', () => {
    expect(fitToDrawing(bareProject({ technique: 'loom', beads: {} }))).toBeUndefined()
  })
})

it('compares frames by their position and size', () => {
  expect(sameFrame({ row: 0, column: 0, rows: 1, columns: 1 }, { row: 0, column: 0, rows: 1, columns: 1 })).toBe(true)
  expect(sameFrame({ row: 0, column: 0, rows: 1, columns: 1 }, { row: 0, column: 1, rows: 1, columns: 1 })).toBe(false)
  expect(sameFrame(undefined, undefined)).toBe(true)
  expect(sameFrame(undefined, { row: 0, column: 0, rows: 1, columns: 1 })).toBe(false)
})

describe('frameWithEdgeStep', () => {
  const frame = { rows: 6, columns: 6 }

  it('moves one edge a bead out or in and leaves the other three', () => {
    expect(frameWithEdgeStep({ technique: 'loom' }, frame, 'left', 1)).toEqual({ row: 0, column: -1, rows: 6, columns: 7 })
    expect(frameWithEdgeStep({ technique: 'loom' }, frame, 'left', -1)).toEqual({ row: 0, column: 1, rows: 6, columns: 5 })
    expect(frameWithEdgeStep({ technique: 'loom' }, frame, 'right', 1)).toEqual({ row: 0, column: 0, rows: 6, columns: 7 })
    expect(frameWithEdgeStep({ technique: 'loom' }, frame, 'right', -1)).toEqual({ row: 0, column: 0, rows: 6, columns: 5 })
    expect(frameWithEdgeStep({ technique: 'loom' }, frame, 'top', 1)).toEqual({ row: -1, column: 0, rows: 7, columns: 6 })
    expect(frameWithEdgeStep({ technique: 'loom' }, frame, 'top', -1)).toEqual({ row: 1, column: 0, rows: 5, columns: 6 })
    expect(frameWithEdgeStep({ technique: 'loom' }, frame, 'bottom', 1)).toEqual({ row: 0, column: 0, rows: 7, columns: 6 })
    expect(frameWithEdgeStep({ technique: 'loom' }, frame, 'bottom', -1)).toEqual({ row: 0, column: 0, rows: 5, columns: 6 })
  })

  it('stops an edge at four beads (ticket 473), but still lets a smaller Frame grow', () => {
    const four = { rows: 4, columns: 4 }
    for (const edge of ['top', 'bottom', 'left', 'right'] as const) expect(frameWithEdgeStep({ technique: 'loom' }, four, edge, -1)).toBe(four)
    const one = { rows: 1, columns: 1 }
    expect(frameWithEdgeStep({ technique: 'loom' }, one, 'right', 1)).toEqual({ row: 0, column: 0, rows: 1, columns: 2 })
  })

  it('moves the top edge a row at a time where rows alternate', () => {
    const brick = { rows: 6, columns: 3 }
    expect(frameWithEdgeStep({ technique: 'brick' }, brick, 'top', 1)).toEqual({ row: -1, column: 0, rows: 7, columns: 3 })
    expect(frameWithEdgeStep({ technique: 'brick' }, brick, 'top', -1)).toEqual({ row: 1, column: 0, rows: 5, columns: 3 })
    const five = { ...brick, rows: 4 }
    expect(frameWithEdgeStep({ technique: 'brick' }, five, 'top', -1)).toBe(five)
    expect(frameWithEdgeStep({ technique: 'brick' }, brick, 'bottom', 1)).toEqual({ row: 0, column: 0, rows: 7, columns: 3 })
  })

  it('moves the left edge a column at a time where columns alternate (ticket 0734)', () => {
    const peyote = { rows: 3, columns: 6 }
    expect(frameWithEdgeStep({ technique: 'peyote' }, peyote, 'left', 1)).toEqual({ row: 0, column: -1, rows: 3, columns: 7 })
    expect(frameWithEdgeStep({ technique: 'peyote' }, peyote, 'left', -1)).toEqual({ row: 0, column: 1, rows: 3, columns: 5 })
    const five = { ...peyote, columns: 4 }
    expect(frameWithEdgeStep({ technique: 'peyote' }, five, 'left', -1)).toBe(five)
    expect(frameWithEdgeStep({ technique: 'peyote' }, peyote, 'right', 1)).toEqual({ row: 0, column: 0, rows: 3, columns: 7 })
    expect(frameWithEdgeStep({ technique: 'peyote' }, peyote, 'top', 1)).toEqual({ row: -1, column: 0, rows: 4, columns: 6 })
  })
})

describe('frameResizedAround (ticket 473)', () => {
  const frame = { rows: 10, columns: 10 }
  const same = { row: 0, column: 0, rows: 10, columns: 10 }

  it('grows and shrinks both edges of a side evenly, the odd bead going right or down', () => {
    expect(frameResizedAround({ technique: 'loom' }, frame, 20, 14)).toEqual({ row: -2, column: -5, rows: 14, columns: 20 })
    expect(frameResizedAround({ technique: 'loom' }, frame, 13, 7)).toEqual({ row: 1, column: -1, rows: 7, columns: 13 })
    expect(frameResizedAround({ technique: 'loom' }, frame, 10, 10)).toEqual(same)
  })

  it('moves the top edge by whole stitches where rows alternate', () => {
    expect(frameResizedAround({ technique: 'brick' }, frame, 10, 20)).toEqual({ row: -5, column: 0, rows: 20, columns: 10 })
    expect(frameResizedAround({ technique: 'brick' }, frame, 10, 12)).toEqual({ ...same, row: -1, rows: 12 })
  })

  it('moves the left edge by whole stitches where columns alternate (ticket 0734)', () => {
    expect(frameResizedAround({ technique: 'peyote' }, frame, 20, 10)).toEqual({ row: 0, column: -5, rows: 10, columns: 20 })
    expect(frameResizedAround({ technique: 'peyote' }, frame, 12, 10)).toEqual({ ...same, column: -1, columns: 12 })
    expect(frameResizedAround({ technique: 'peyote' }, frame, 10, 20)).toEqual({ row: -5, column: 0, rows: 20, columns: 10 })
  })

  it('keeps each side between four and 999 beads', () => {
    expect(frameResizedAround({ technique: 'loom' }, frame, 1, 5000)).toMatchObject({ columns: 4, rows: 999 })
  })
})

describe('a Drop (tickets 477, 0691)', () => {
  const block2 = { technique: 'brick' as const, techniqueSettings: { brickDrop: 2 } }
  const block3 = { technique: 'brick' as const, techniqueSettings: { brickDrop: 3 } }

  it('starts a rectangle on a multiple of N rows with a Drop of N, reaching up rather than splitting a stitch', () => {
    const rowOf = (weave: Weave, row: number) => wholeStitches(weave, { row, column: 0, rows: 1, columns: 1 }).row
    expect(rowOf(block2, 7)).toBe(6)
    expect(rowOf(block2, 4)).toBe(4)
    expect(rowOf(block2, -1)).toBe(-2)
    expect(rowOf(block3, 11)).toBe(9)
  })

  it('leaves a Drop of 1 going by lines, each Technique reading only its own, and loom as it was', () => {
    const at = (weave: Weave) => wholeStitches(weave, { row: 7, column: 7, rows: 1, columns: 1 })
    expect(at({ technique: 'brick', techniqueSettings: { peyoteDrop: 5 } })).toMatchObject({ row: 7, column: 7 })
    expect(at({ technique: 'peyote', techniqueSettings: { brickDrop: 5 } })).toMatchObject({ row: 7, column: 7 })
    expect(at({ technique: 'loom', techniqueSettings: { brickDrop: 5, peyoteDrop: 5 } })).toMatchObject({ row: 7, column: 7 })
  })

  it('goes by N columns with a Drop of N on a peyote Frame, as brick stitch does rows (ticket 0734)', () => {
    const peyote2 = { technique: 'peyote' as const, techniqueSettings: { peyoteDrop: 2 } }
    expect(wholeStitches(peyote2, { row: 0, column: 7, rows: 1, columns: 1 }).column).toBe(6)
    expect(frameWithEdges(peyote2, { rows: 4, columns: 12 }, ['left'], { row: 0, column: -5 })).toEqual({ row: 0, column: -6, rows: 4, columns: 18 })
    const frame = { rows: 12, columns: 12 }
    expect(frameWithEdgeStep({ technique: 'peyote', techniqueSettings: { peyoteDrop: 3 } }, frame, 'left', 1)).toEqual({ row: 0, column: -3, rows: 12, columns: 15 })
  })

  it('drags the top edge by a stitch of the Frame\'s own rows', () => {
    const frame = { rows: 12, columns: 4 }
    expect(frameWithEdges(block3, frame, ['top'], { row: -5, column: 0 })).toEqual({ row: -6, column: 0, rows: 18, columns: 4 })
  })

  it('steps the top edge by a stitch and the bottom by a row', () => {
    const frame = { rows: 12, columns: 12 }
    expect(frameWithEdgeStep(block3, frame, 'top', 1)).toEqual({ row: -3, column: 0, rows: 15, columns: 12 })
    expect(frameWithEdgeStep(block3, frame, 'top', -1)).toEqual({ row: 3, column: 0, rows: 9, columns: 12 })
    expect(frameWithEdgeStep(block3, frame, 'bottom', 1)).toEqual({ row: 0, column: 0, rows: 13, columns: 12 })
  })

  it('resizes round the middle with the top edge moving by whole stitches', () => {
    const resized = frameResizedAround(block3, { rows: 12, columns: 12 }, 12, 30)
    expect(resized.rows).toBe(30)
    expect(resized.row).toBe(-9)
  })

  it('fits to the drawing from a legal row', () => {
    const beads = withColors({}, [{ row: 9, column: 1, color: '#111111' }, { row: 13, column: 4, color: '#111111' }])
    expect(fitToDrawing(bareProject({ ...block2, beads }))).toEqual({ row: 8, column: 1, rows: 6, columns: 4 })
  })
})

