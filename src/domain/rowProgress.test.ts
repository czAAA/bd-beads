// @vitest-environment node
import { frameIdIn } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { withPictureTurned } from '../testUtils/layerFields'
import { createProject } from './createProject'
import { finishedRowsHold, finishedRowsOf, passLine, rowPassesOf, isInCurrentRow, isInFinishedRow, keepFinishedRows, moveToRow, readRowProgress, resetRowProgress, rowProgressOf, rowProgressOn, arrowWayOf, rowProgressPosition, rowProgressStarted, seenWayOf, stepLines, frameRowOrder } from './rowProgress'
import { rotateCanvas, rotateFrame, turnTableTo } from './rotate'
import { changeFrame } from './changeFrame'
import { normalizeProject } from './storedProject'
import type { ShapedSheet } from './frameShape'
import type { Project } from './project'
import { withFrame } from '../testUtils/withFrame'
import { BEAD_CATALOG } from './beads'
import { paintAt } from '../testUtils/layers'
import { frameGrid } from '../testUtils/frameGrid'
import { beadsOfLayer, frameOf, withCanvas } from './layerRecord'
import { withFrameSheet } from './frameSheet'
import { withLayers } from '../testUtils/layerFields'

const cubeBead = BEAD_CATALOG.find((bead) => bead.id === 'toho/cube/1.5mm')!

describe('row progress', () => {
  function project() {
    return createProject({
      technique: 'loom',
      beadId: cubeBead.id,
      size: { width: 15, height: 15, unit: 'mm' },
    })
  }

  it('starts on with the Frame its size makes, pointing at the first row (ticket 426)', () => {
    expect(rowProgressOf(project(), frameIdIn(project()))).toBe(0)
  })

  it('is on exactly when there is a Frame, and a Frame set or removed carries the pointer with it (ticket 426)', () => {
    const started = moveToRow(project(), 4, frameIdIn(project()))
    expect(rowProgressOf(started, frameIdIn(started))).toBe(4)

    const removed = withFrame(started, undefined, frameIdIn(started))
    expect(rowProgressOn(removed, frameIdIn(removed))).toBe(false)
    expect(rowProgressOf(removed, frameIdIn(removed))).toBe(0)

    const back = withFrame(removed, { row: 0, column: 0, columns: 2, rows: 2 }, frameIdIn(removed))
    expect(rowProgressOf(back, frameIdIn(back))).toBe(0)
  })

  it('moves the pointer forward and backward through the rows', () => {
    const atThree = moveToRow(project(), 3, frameIdIn(project()))
    expect(rowProgressOf(atThree, frameIdIn(atThree))).toBe(3)
    const back = moveToRow(atThree, 2, frameIdIn(atThree))
    expect(rowProgressOf(back, frameIdIn(back))).toBe(2)
  })

  it('will not step past either end of the Project; one past the last pass is every pass done (ticket 411)', () => {
    const first = project()

    expect((rowProgressOf(moveToRow(first, -1, frameIdIn(first)), frameIdIn(first)))).toBe(0)
    expect(rowProgressOf(moveToRow(first, frameOf(first)!.rows + 5, frameIdIn(first)), frameIdIn(first))).toBe(frameOf(first)!.rows)
  })

  it('counts every pass done as the whole track, on loom, brick stitch and peyote (ticket 411)', () => {
    for (const technique of ['loom', 'brick', 'peyote'] as const) {
      const base = createProject({ technique, beadId: cubeBead.id, size: { width: 6, height: 8, unit: 'beads' } })
      const ref = frameIdIn(base)
      const open = rowProgressPosition(base, ref)
      expect(rowProgressPosition(moveToRow(base, open.total, ref), ref)).toEqual({ current: open.total, total: open.total })
      expect(rowProgressPosition(moveToRow(base, open.total - 1, ref), ref).current).toBeLessThan(open.total)
    }
  })

  it('has no current pass once every pass is done, so nothing is marked', () => {
    const woven = project()
    const done = moveToRow(woven, frameOf(woven)!.rows, frameIdIn(woven))
    expect(isInCurrentRow(done, { row: 0, column: 0 }, frameIdIn(done))).toBe(false)
    expect(isInFinishedRow(done, { row: frameOf(woven)!.rows - 1, column: 0 }, frameIdIn(done))).toBe(true)
  })

  it('answers for many positions at once as it does for each, a pass at a time on peyote too (ticket 0675)', () => {
    for (const technique of ['loom', 'peyote'] as const) {
      const placed = createProject({ technique, beadId: cubeBead.id, size: { width: 4, height: 6, unit: 'beads' } })
      const woven = moveToRow(withLayers(placed, { frame: { ...frameOf(placed)!, row: 2, column: 3 } }), 3, frameIdIn(placed))
      const finished = finishedRowsOf(woven, frameIdIn(woven))
      const positions = Array.from({ length: 10 * 9 }, (_, index) => ({ row: Math.floor(index / 9), column: index % 9 }))
      const expected = positions.filter((position) => isInFinishedRow(woven, position, frameIdIn(woven)))
      expect(expected.length).toBeGreaterThan(0)
      expect(positions.filter(finished)).toEqual(expected)
      expect(finished({ row: 2, column: 3, layer: 'canvas' })).toBe(false)
      expect(finishedRowsOf(moveToRow(woven, 0, frameIdIn(woven)), frameIdIn(woven))({ row: 2, column: 3 })).toBe(false)
    }
  })

  it('tells finished and current beads for many positions at once as it does for each (ticket 0676)', () => {
    for (const technique of ['loom', 'peyote'] as const) {
      const placed = createProject({ technique, beadId: cubeBead.id, size: { width: 4, height: 6, unit: 'beads' } })
      const woven = moveToRow(withLayers(placed, { frame: { ...frameOf(placed)!, row: 2, column: 3 } }), 3, frameIdIn(placed))
      const passes = rowPassesOf(woven, frameIdIn(woven))
      const positions = Array.from({ length: 10 * 9 }, (_, index) => ({ row: Math.floor(index / 9), column: index % 9 }))
      const expected = positions.map((position) => (isInFinishedRow(woven, position, frameIdIn(woven)) ? 'finished' : isInCurrentRow(woven, position, frameIdIn(woven)) ? 'current' : undefined))
      expect(expected).toContain('finished')
      expect(expected).toContain('current')
      expect(positions.map(({ row, column }) => passes(row, column))).toEqual(expected)
      expect(passes(-1, -1)).toBeUndefined()
    }
  })

  it('is started only while on with a pass done (ticket 411)', () => {
    const woven = project()
    expect(rowProgressStarted(woven, frameIdIn(woven))).toBe(false)
    expect(rowProgressStarted(moveToRow(woven, 1, frameIdIn(woven)), frameIdIn(woven))).toBe(true)
    const unframed = withFrameSheet(moveToRow(woven, 1, frameIdIn(woven)), undefined, { frame: frameIdIn(woven) })
    expect(rowProgressStarted(unframed, frameIdIn(unframed))).toBe(false)
  })

  it('leaves the grid alone and returns a new Project rather than mutating the old one', () => {
    const before = project()

    const after = moveToRow(before, 2, frameIdIn(before))

    expect(rowProgressOf(before, frameIdIn(before))).toBe(0)
    expect(beadsOfLayer(after, 'canvas')).toBe(beadsOfLayer(before, 'canvas'))
  })
})

describe('the one way each Technique is woven (ticket 1292)', () => {
  /** A new Frame 4 across and 3 down in a Technique, its own quarter turn `turns`. */
  const made = (technique: 'loom' | 'peyote' | 'brick', turns: number) => {
    const base = createProject({ technique, beadId: cubeBead.id, size: { width: 4, height: 3, unit: 'beads' } })
    return withFrameSheet(base, { ...frameOf(base)!, quarterTurns: turns as 0 }, { frame: frameIdIn(base) })
  }
  const firstRow = (project: Project) => [...new Set(frameRowOrder(project, frameIdIn(project)).positionsOf(0).map(({ row }) => row))]

  it.each([
    // The Frame's own row woven first, and the way the rows run as seen at each quarter turn.
    ['loom', 0, ['down', 'left', 'up', 'right']],
    ['peyote', 2, ['up', 'right', 'down', 'left']],
    ['brick', 2, ['up', 'right', 'down', 'left']],
  ] as const)('starts a %s Frame at its own row %i, however it lies', (technique, row, seen) => {
    for (const turns of [0, 1, 2, 3]) {
      const project = made(technique, turns)
      expect(rowProgressOf(project, frameIdIn(project))).toBe(0)
      expect(firstRow(project)).toEqual([row])
      expect(seenWayOf(project, frameIdIn(project))).toBe(seen[turns])
      // The arrows count the Table's quarter turns as well (ticket 1504).
      for (const table of [0, 1, 2, 3]) expect(arrowWayOf(withCanvas(project, { tableTurn: table * 90 }), frameIdIn(project)), `${turns} ${table}`).toBe(seen[(turns + table) % 4])
    }
  })

  it.each([
    ['loom', 'down'],
    ['peyote', 'right'],
    ['brick', 'up'],
  ] as const)('runs a new %s Project\'s rows %s as seen', (technique, way) => {
    const project = createProject({ technique, beadId: cubeBead.id, size: { width: 4, height: 3, unit: 'beads' } })
    expect(seenWayOf(project, frameIdIn(project))).toBe(way)
  })

  it('keeps the count and the finished beads through Rotate canvas, a table twist and Rotate Frame', () => {
    for (const technique of ['loom', 'peyote', 'brick'] as const) {
      const woven = moveToRow(made(technique, 0), 2, frameIdIn(made(technique, 0)))
      const ref = frameIdIn(woven)
      const finished = (project: Project) => Array.from({ length: 12 }, (_, at) => isInFinishedRow(project, { row: Math.floor(at / 4), column: at % 4 }, ref))
      for (const turned of [rotateCanvas(woven), turnTableTo(woven, 37), rotateFrame(woven, ref)!]) {
        expect(rowProgressOf(turned, ref)).toBe(2)
        expect(finished(turned)).toEqual(finished(woven))
      }
    }
  })
})

describe('keepFinishedRows', () => {
  
  /** 10 columns x 20 rows, with the overlay on and rows 0-2 finished. */
  function onRowThree() {
    const made = createProject({ technique: 'loom', beadId: cubeBead.id, size: { width: 15, height: 30, unit: 'mm' } })
    return moveToRow(made, 3, frameIdIn(made))
  }

  it('leaves beads in finished rows as they were, keeping the edit on the current row and after', () => {
    const before = onRowThree()
    const edited = paintAt(
      before,
      [{ row: 2, column: 5 }, { row: 3, column: 5 }, { row: 9, column: 5 }],
      '#e63746',
    )

    const kept = keepFinishedRows(before, edited)

    expect(frameGrid(kept)[2]![5]!.color).toBeNull()
    expect(frameGrid(kept)[3]![5]!.color).toBe('#e63746')
    expect(frameGrid(kept)[9]![5]!.color).toBe('#e63746')
  })

  it('hands back the Project it started from when the edit only touched finished rows, so nothing counts as changed', () => {
    const before = onRowThree()
    const edited = paintAt(before, [{ row: 0, column: 0 }, { row: 2, column: 9 }], '#e63746')

    expect(keepFinishedRows(before, edited)).toBe(before)
  })

  it('locks nothing without a Frame', () => {
    const unframed = withFrameSheet(onRowThree(), undefined, { frame: frameIdIn(onRowThree()) })
    const before = unframed as Project
    const edited = paintAt(before, [{ row: 0, column: 0 }], '#e63746')

    expect(frameGrid(keepFinishedRows(before, edited))[0]![0]!.color).toBe('#e63746')
  })
})

describe('finishedRowsHold (ticket 0848)', () => {
  const before = moveToRow(createProject({ technique: 'loom', beadId: cubeBead.id, size: { width: 15, height: 30, unit: 'mm' } }), 3, frameIdIn(createProject({ technique: 'loom', beadId: cubeBead.id, size: { width: 15, height: 30, unit: 'mm' } })))

  it('says so when rows marked done take back some of an edit', () => {
    expect(finishedRowsHold(before, paintAt(before, [{ row: 2, column: 5 }, { row: 3, column: 5 }], '#e63746'))).toBe(true)
    expect(finishedRowsHold(before, paintAt(before, [{ row: 0, column: 0 }], '#e63746'))).toBe(true)
  })

  it('stays quiet for an edit that keeps off them, or changes nothing', () => {
    expect(finishedRowsHold(before, paintAt(before, [{ row: 3, column: 5 }], '#e63746'))).toBe(false)
    expect(finishedRowsHold(before, paintAt(before, [{ row: 0, column: 0 }], null))).toBe(false)
    expect(finishedRowsHold(before, before)).toBe(false)
  })
})

describe('Row progress on the Frame (ticket 233)', () => {
  const base = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 6, unit: 'beads' } })
  const framed: Project = withLayers(base, { frame: { technique: 'loom' as const, row: 10, column: 10, rows: 6, columns: 4, beads: {} }, rowProgress: 2 })

  it('names the current row of the Frame, and nothing outside it (ticket 352)', () => {
    expect(isInCurrentRow(framed, { row: 2, column: 0 }, frameIdIn(framed))).toBe(true)
    expect(isInCurrentRow(framed, { row: 2, column: 3 }, frameIdIn(framed))).toBe(true)
    expect(isInCurrentRow(framed, { row: 1, column: 0 }, frameIdIn(framed))).toBe(false)
    expect(isInCurrentRow(framed, { row: 3, column: 0 }, frameIdIn(framed))).toBe(false)
    expect(isInCurrentRow(framed, { row: 2, column: 10 }, frameIdIn(framed))).toBe(false)
    const unframed = withFrameSheet(framed, undefined, { frame: frameIdIn(framed) })
    expect(isInCurrentRow(unframed, { row: 2, column: 0 }, frameIdIn(unframed))).toBe(false)
  })

  it('does not lock a position that names the Canvas, whatever row of the Frame its number is (ADR 0066)', () => {
    expect(isInFinishedRow(framed, { row: 0, column: 0, layer: 'canvas' }, frameIdIn(framed))).toBe(false)
    expect(isInCurrentRow(framed, { row: 0, column: 0, layer: 'canvas' }, frameIdIn(framed))).toBe(false)
  })

  it('locks the finished rows of the Frame, and nothing outside it', () => {
    expect(isInFinishedRow(framed, { row: 0, column: 0 }, frameIdIn(framed))).toBe(true)
    expect(isInFinishedRow(framed, { row: 1, column: 3 }, frameIdIn(framed))).toBe(true)
    expect(isInFinishedRow(framed, { row: 2, column: 0 }, frameIdIn(framed))).toBe(false)
    // Above, left of, and below the Frame: not the weaver's rows.
    expect(isInFinishedRow(framed, { row: -7, column: 0 }, frameIdIn(framed))).toBe(false)
    expect(isInFinishedRow(framed, { row: 0, column: -6 }, frameIdIn(framed))).toBe(false)
    expect(isInFinishedRow(framed, { row: 1, column: 10 }, frameIdIn(framed))).toBe(false)
  })

  it('is on exactly when there is a Frame (ticket 434)', () => {
    const open = withFrameSheet(base, undefined, { frame: frameIdIn(base) })
    expect(rowProgressOn(base, frameIdIn(base))).toBe(true)
    expect(rowProgressOn(open as Project, frameIdIn(open as Project))).toBe(false)
    expect(frameOf(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm' }))).toBeUndefined()
  })

  it('opens with Row progress on exactly for a Frame, whatever else a file stored (tickets 426, 434)', () => {
    const fromFile = normalizeProject(framed)
    expect(rowProgressOn(fromFile, frameIdIn(fromFile))).toBe(true)
    const open = normalizeProject(withFrameSheet(base, undefined, { frame: frameIdIn(base) }))
    expect(rowProgressOn(open, frameIdIn(open))).toBe(false)
  })

  it('turns on with a Frame set and off with it removed, passes cleared, without any flag to set (ticket 434)', () => {
    const open = withFrameSheet(base, undefined, { frame: frameIdIn(base) })
    const framedNow = withFrame(open as Project, { row: 0, column: 0, rows: 3, columns: 3 }, frameIdIn(open as Project))
    expect(rowProgressOn(framedNow, frameIdIn(framedNow))).toBe(true)
    const removed = withFrame(moveToRow(framedNow, 2, frameIdIn(framedNow)), undefined, frameIdIn(framedNow))
    expect(rowProgressOn(removed, frameIdIn(removed))).toBe(false)
    expect(rowProgressOf(removed, frameIdIn(removed))).toBe(0)
  })
})

describe('peyote passes (ticket 347)', () => {
  /** 3 columns x 7 rows, the reporter's example, woven from its first row (ticket 1488). */
  function peyote(pass: number) {
    const project = createProject({ technique: 'peyote', beadId: cubeBead.id, size: { width: 4.5, height: 10.5, unit: 'mm' } })
    return moveToRow(project, pass, frameIdIn(project))
  }
  const finished = (project: Project, row: number) => [0, 1, 2].filter((column) => isInFinishedRow(project, { row, column }, frameIdIn(project)))

  it('counts one pass for the first row and two for each later one, the edge beads first', () => {
    expect(rowProgressPosition(peyote(0), frameIdIn(peyote(0))).total).toBe(13)
    expect(finished(peyote(1), 0)).toEqual([0, 1, 2])
    expect(finished(peyote(2), 1)).toEqual([0, 2])
    expect(finished(peyote(3), 1)).toEqual([0, 1, 2])
  })
})

describe('resetRowProgress (ticket 455)', () => {
  it('takes the pointer back to the first pass, keeping the beads', () => {
    const project = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 3, height: 5, unit: 'beads' } })
    const woven = moveToRow(project, 2, frameIdIn(project))
    expect(rowProgressStarted(woven, frameIdIn(woven))).toBe(true)
    const reset = resetRowProgress(woven, frameIdIn(woven))
    expect(rowProgressOf(reset, frameIdIn(reset))).toBe(0)
    expect(beadsOfLayer(reset, 'canvas')).toBe(beadsOfLayer(woven, 'canvas'))
    expect(rowProgressStarted(reset, frameIdIn(reset))).toBe(false)
  })
})

describe('passLine (ticket 0849)', () => {
  it('names the ruler line of the pass where a row takes two passes, on peyote only, as the Frame lies (tickets 0849, 1165)', () => {
    // A new peyote Project's Frame lies a quarter round, its last row at the left, where the rulers' 1 is.
    const peyote = createProject({ technique: 'peyote', beadId: cubeBead.id, size: { width: 6, height: 8, unit: 'beads' } })
    const ref = frameIdIn(peyote)
    const lines = frameOf(peyote)!.rows
    expect(passLine(peyote, ref)).toEqual({ line: 1, lines })
    expect(passLine(moveToRow(peyote, 1, ref), ref)).toEqual({ line: 2, lines })
    expect(passLine(moveToRow(peyote, 2, ref), ref)).toEqual({ line: 2, lines })
    expect(passLine(moveToRow(peyote, 3, ref), ref)).toEqual({ line: 3, lines })
    // Turned half round, its first row woven is at the right.
    const half = withPictureTurned(peyote, 270)
    expect(passLine(half, ref)).toEqual({ line: lines, lines })
    // None once every pass is done, and none where a pass is a whole row.
    const done = moveToRow(peyote, rowProgressPosition(peyote, ref).total, ref)
    expect(passLine(done, ref)).toBeUndefined()
    const loom = createProject({ technique: 'loom', beadId: cubeBead.id, size: { width: 6, height: 8, unit: 'beads' } })
    expect(passLine(loom, frameIdIn(loom))).toBeUndefined()
  })
})

describe('stepLines (ticket 1038)', () => {
  const frame = (technique: 'loom' | 'peyote') => withLayers(createProject({ technique, beadId: 'toho-cube-1.5mm', size: { width: 20, height: 30, unit: 'beads' } }), { rowProgress: 0 })
  const step = (project: Project, from: number, to: number) => stepLines(moveToRow(project, to, frameIdIn(project)), rowProgressOf(moveToRow(project, from, frameIdIn(project)), frameIdIn(project)), frameIdIn(project))

  it('names the lines of the passes a step crossed, the one it left and the one it reached, either way', () => {
    expect(step(frame('loom'), 12, 13)).toEqual([12, 13])
    expect(step(frame('loom'), 16, 12)).toEqual([12, 13, 14, 15, 16])
  })

  it('names a row once where two passes are its halves (peyote), and none past the last pass', () => {
    // Woven from the last of 30 rows: passes 23 and 24 are the halves of the row 12 up from it.
    expect(step(frame('peyote'), 23, 24)).toEqual([17])
    const { total } = rowProgressPosition(frame('loom'), frameIdIn(frame('loom')))
    expect(step(frame('loom'), total - 1, total)).toEqual([total - 1])
  })

  it('names none for a Custom frame, whose passes are rounds, not lines', () => {
    const open = withFrameSheet(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 60, height: 60, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 60, height: 60, unit: 'beads' } })) })
    const placed = changeFrame(open, { custom: { shape: 'triangle', size: 10, centre: { row: 30, column: 30 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error('expected a Custom frame')
    expect(step(placed.project, 2, 3)).toBeUndefined()
  })
})

describe('a count saved before a brick stitch top\'s Drop rows were one pass (ticket 1438)', () => {
  const earring: ShapedSheet = { shape: 'fringeEarring', settings: { topWidth: 3, topRows: 5, fringeStyle: 'straight', fringeLength: 4 }, rows: 1, columns: 1, technique: 'brick' }
  const twoDrop: ShapedSheet = { ...earring, techniqueSettings: { brickDrop: 2 } }
  const read = (sheet: ShapedSheet, byDrop: boolean, counts: readonly number[]) => counts.map((count) => readRowProgress(count, sheet, 0, byDrop))

  it('keeps the rows it had done, one inside a block going back to the block\'s start, on each earring and in the strands', () => {
    // Rows 1-2, 3-4 and the short 5, then three strands.
    expect(read(twoDrop, false, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])).toEqual([0, 0, 1, 1, 2, 3, 4, 5, 6, 6])
    const pair: ShapedSheet = { ...twoDrop, settings: { ...twoDrop.settings, pair: true } }
    expect(read(pair, false, [8, 9, 10, 13, 14, 16])).toEqual([6, 6, 7, 9, 10, 12])
    // Up through a Long diamond's body and point, then down.
    const long: ShapedSheet = { ...twoDrop, settings: { ...twoDrop.settings, topRows: 3, topShape: 'longDiamond', bodyRows: 4 } }
    expect(read(long, false, [3, 4, 6, 7, 8, 9, 11, 12])).toEqual([1, 2, 3, 4, 4, 5, 6, 7])
  })

  it('stays as it is once saved by Drop, and on every Frame whose passes did not change', () => {
    expect(read(twoDrop, true, [1, 3, 5, 7])).toEqual([1, 3, 5, 6])
    const unchanged: ShapedSheet[] = [
      earring,
      { ...earring, technique: 'peyote', techniqueSettings: { peyoteDrop: 2 } },
      { ...earring, technique: 'loom' },
      { ...earring, shape: 'kite', settings: { rows: 8 }, technique: 'peyote' },
      { ...earring, shape: 'star', settings: { partSize: 3 }, technique: 'peyote' },
      { rows: 9, columns: 3, technique: 'brick', techniqueSettings: { brickDrop: 2 } },
    ]
    for (const sheet of unchanged) expect(read(sheet, false, [1, 2, 3, 4, 5])).toEqual(read(sheet, true, [1, 2, 3, 4, 5]))
  })
})
