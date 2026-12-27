import { frameIdIn } from '../testUtils/frameId'
import { placeOf } from '../testUtils/placeOf'
import { firstOf, SECOND, twoFrames } from '../testUtils/twoFrames'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { computeColorQuantities } from './beadQuantities'
import { findBead } from './beads'
import { colorAt } from './canvas'
import { changeFrame, type FrameChangeResult } from './changeFrame'
import { deleteAll } from './drawing'
import { withFrameCentre } from './framePlacement'
import { withFrameSheet } from './frameSheet'
import { backgroundOf, beadOrderOn, beadsOfLayer, colorCountsOn, frameById, frameIdOf, frameOf, framesOf, layerOf, lettersOn, rowMarksOn, withBackground, withBeadOrder, withColorCounts, withLayer, withLetters, withRowMarks, wovenLayerOf } from './layerRecord'
import { layerAt, onLayer } from './layers'
import { withColors } from './canvas'
import { mirrorSettingOf, withMirrorPlace } from './mirror'
import { createPalette } from './palette'
import type { Project } from './project'
import { replaceBead } from './projectBead'
import { rotateFrame } from './rotate'
import { isInFinishedRow, moveToRow, rowProgressOf } from './rowProgress'
import { selectionInFinishedRows } from './selection'
import { placedStarter, starterById, designSizes } from './starters'
import { restoreSnapshot, snapshotOf } from './undoSnapshot'
import { withWeave } from './weaveSwitch'

// Ticket 1216: a Frame is named by its id, so every domain function given one touches that Frame and no other. The
// app makes one Frame; these Projects have two, the second named, the first left as it was.

const RED = '#ff0000'
/** One loom cube bead's width on the Table, in mm: what a move by whole beads is asked in. */
const BEAD = 1.5

/** The Project a Frame change made; fails on a refused one. */
function changed(result: FrameChangeResult): Project {
  if (result.kind !== 'changed') throw new Error(`refused: ${result.kind}`)
  return result.project
}

/** That the first Frame came through `change` as it was. */
function firstUntouched(before: Project, after: Project): void {
  expect(frameById(after, firstOf(before))).toEqual(frameById(before, firstOf(before)))
}

describe('a Frame named by its id (ticket 1216)', () => {
  it('reads and writes only the Frame named', () => {
    const project = twoFrames()
    expect(framesOf(project).map((frame) => frame.id)[1]).toBe('second')
    expect(placeOf(project, SECOND)).toEqual({ row: 20, column: 20, rows: 6, columns: 4 })
    expect(frameById(project, 'canvas')).toBeUndefined()
    expect(frameById(project, frameIdIn(project))).toBe(frameOf(project))
    expect(frameIdOf(frameById(project, SECOND)!)).toBe(SECOND)
    expect(frameIdOf(frameOf(project)!)).toBe(frameIdIn(project))

    const painted = withLayer(project, SECOND, { beads: withColors({}, [{ row: 1, column: 1, color: RED }]), name: 'Earring' })
    firstUntouched(project, painted)
    expect(layerOf(painted, SECOND)).toMatchObject({ name: 'Earring' })
    expect(colorAt(beadsOfLayer(painted, SECOND)!, 1, 1)).toBe(RED)

    const lettered = withBackground(withLetters(project, SECOND, true), SECOND, 2)
    firstUntouched(project, lettered)
    expect([lettersOn(lettered, SECOND), backgroundOf(lettered, SECOND)]).toEqual([true, 2])
  })

  it('switches row marks off per Frame, on by default', () => {
    const project = twoFrames()
    const off = withRowMarks(project, SECOND, false)
    expect([rowMarksOn(project, SECOND), rowMarksOn(off, SECOND), rowMarksOn(off, frameIdIn(project))]).toEqual([true, false, true])
    expect(rowMarksOn(withRowMarks(off, SECOND, true), SECOND)).toBe(true)
  })

  it('switches Color counts off per Frame, on by default, and off while the row marks are hidden (ticket 1517)', () => {
    const project = twoFrames()
    const off = withColorCounts(project, SECOND, false)
    expect([colorCountsOn(project, SECOND), colorCountsOn(off, SECOND), colorCountsOn(off, frameIdIn(project))]).toEqual([true, false, true])
    expect(withColorCounts(off, SECOND, true)).toEqual(project)
    const hidden = withRowMarks(project, SECOND, false)
    expect([colorCountsOn(hidden, SECOND), colorCountsOn(withRowMarks(hidden, SECOND, true), SECOND)]).toEqual([false, true])
  })

  it('switches Bead order on per Frame, off by default and while the row marks are hidden (ticket 1518)', () => {
    const project = twoFrames()
    const on = withBeadOrder(project, SECOND, true)
    expect([beadOrderOn(project, SECOND), beadOrderOn(on, SECOND), beadOrderOn(on, frameIdIn(project))]).toEqual([false, true, false])
    expect(withBeadOrder(on, SECOND, false)).toEqual(project)
    const hidden = withRowMarks(on, SECOND, false)
    expect([beadOrderOn(hidden, SECOND), beadOrderOn(withRowMarks(hidden, SECOND, true), SECOND)]).toEqual([false, true])
  })

  it('removes only the Frame named', () => {
    const project = twoFrames()
    const removed = withFrameSheet(project, undefined, { frame: SECOND })
    expect(framesOf(removed)).toEqual([frameOf(project)])
  })

  it('places a press, paints and weaves anew on the Frame under it', () => {
    const project = twoFrames()
    expect(layerAt(project, { row: 21, column: 21 })).toBe(SECOND)
    expect(layerAt(project, { row: 1, column: 1 })).toBe(frameIdIn(project))
    expect(placeOf(project, SECOND)).toEqual({ row: 20, column: 20, rows: 6, columns: 4 })

    const painted = onLayer(project, SECOND, (sheet) => withColors(sheet.beads, [{ row: 0, column: 0, color: RED }]))
    firstUntouched(project, painted)
    expect(colorAt(beadsOfLayer(painted, SECOND)!, 0, 0)).toBe(RED)

    const rewoven = withWeave(project, SECOND, { technique: 'peyote' })
    firstUntouched(project, rewoven)
    expect(frameById(rewoven, SECOND)!.technique).toBe('peyote')
  })

  it('moves, turns and removes only the Frame named', () => {
    const project = twoFrames()
    const moved = changed(changeFrame(project, { move: { x: 3 * BEAD, y: 2 * BEAD } }, SECOND))
    firstUntouched(project, moved)
    expect(placeOf(moved, SECOND)).toMatchObject({ row: 22, column: 23 })

    const turned = rotateFrame(project, SECOND)!
    firstUntouched(project, turned)
    expect(frameById(turned, SECOND)!.quarterTurns).toBe(1)

    const { centre } = frameById(project, SECOND)!
    const carried = withFrameCentre(project, { x: centre.x + 3, y: centre.y }, SECOND)
    firstUntouched(project, carried)
    expect(placeOf(carried, SECOND).column).toBe(22)

    const removed = changed(changeFrame(project, { remove: true }, SECOND))
    expect(framesOf(removed).map((frame) => frame.id)).toEqual([firstOf(project)])
  })

  it('keeps Row progress, its lock and Beads needed per Frame', () => {
    // Its first and third rows painted, so three are woven.
    const project = withLayer(twoFrames(), SECOND, { beads: withColors({}, [{ row: 0, column: 0, color: RED }, { row: 2, column: 0, color: RED }]) })
    const woven = moveToRow(project, 2, SECOND)
    firstUntouched(project, woven)
    expect(rowProgressOf(woven, SECOND)).toBe(2)
    expect(isInFinishedRow(woven, { row: 0, column: 0, layer: SECOND }, SECOND)).toBe(true)
    expect(isInFinishedRow(woven, { row: 0, column: 0 }, frameIdIn(woven))).toBe(false)
    expect(selectionInFinishedRows(woven, { top: 0, left: 0, rows: 1, columns: 1, layer: SECOND })).toBe(true)

    const palette = createPalette([RED])
    expect(computeColorQuantities(project, palette, SECOND).map(({ count }) => count)).toEqual([2])
    expect(computeColorQuantities(project, palette, frameIdIn(project))).toEqual([])
  })

  it('puts back each Frame as it was, keeping its Letters as they are now', () => {
    const project = twoFrames()
    const entry = snapshotOf(project)
    const painted = withLetters(withLayer(project, SECOND, { beads: withColors({}, [{ row: 0, column: 0, color: RED }]) }), SECOND, true)
    const restored = restoreSnapshot(painted, entry)
    firstUntouched(project, restored)
    expect(beadsOfLayer(restored, SECOND)).toEqual({})
    expect(lettersOn(restored, SECOND)).toBe(true)
  })

  it('empties every Frame on Delete all and keeps them', () => {
    const project = moveToRow(withLayer(twoFrames(), SECOND, { beads: withColors({}, [{ row: 0, column: 0, color: RED }]) }), 1, SECOND)
    const emptied = deleteAll(project)
    expect(framesOf(emptied)).toHaveLength(2)
    expect(beadsOfLayer(emptied, SECOND)).toEqual({})
    expect(rowProgressOf(emptied, SECOND)).toBe(0)
  })

  it('mirrors, swaps the Bead of and places a Starter on only the Frame named', () => {
    const project = twoFrames()
    const mirrored = withMirrorPlace(project, { layer: 'frame', frame: SECOND })
    expect(mirrorSettingOf(mirrored).place).toEqual({ layer: 'frame', frame: SECOND })

    const delica = findBead('miyuki/delica/11-0')!
    const swapped = replaceBead(project, delica, SECOND)
    firstUntouched(project, swapped)
    expect(layerOf(swapped, SECOND)!.beadId).toBe(delica.id)
    // Replace Bead leaves the Palette as it is (ADR 0103).
    expect(wovenLayerOf(swapped)).toBe(frameIdIn(project))
    expect(swapped.palette).toEqual(project.palette)

    const starter = starterById('triangle')
    const placed = changed(placedStarter(project, starter, { sizes: designSizes(starter) }, { row: 30, column: 30 }, SECOND))
    firstUntouched(project, placed)
    expect(frameById(placed, SECOND)!.shape).toBe('triangle')
    // A Custom frame named turns about its own centre, in its own Weave.
    const turned = rotateFrame(placed, SECOND)!
    firstUntouched(project, turned)
    expect(frameById(turned, SECOND)!.quarterTurns).toBe(1)
  })

  it('is how every domain and renderer module reaches a Frame: never by its place in the list', () => {
    const modules = ['domain', 'rendering'].flatMap((folder) => {
      const dir = join(import.meta.dirname, '..', folder)
      return readdirSync(dir).filter((name) => name.endsWith('.ts') && !name.includes('.test.') && name !== 'layerRecord.ts').map((name) => join(dir, name))
    })
    const reading = modules.filter((path) => /\bframeOf\(|\blayers\[1\]|\bheldFrame\(/.test(readFileSync(path, 'utf8')))
    expect(reading).toEqual([])
  })
})
