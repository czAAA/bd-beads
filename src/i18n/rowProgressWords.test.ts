import { frameIdIn } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { createProject } from '../domain/createProject'
import { moveToRow } from '../domain/rowProgress'
import { withLayers } from '../testUtils/layerFields'
import { en } from './en'
import { rowProgressAnnouncement as announcement, rowProgressCount as count } from './rowProgressWords'
import { canvasOf, frameOf, withColorCounts } from '../domain/layerRecord'
import type { QuarterTurns } from '../domain/frameShape'
import type { Layered } from '../domain/layerRecord'

const words = en.rowProgress
/** The words of the Project's one Frame. */
const rowProgressAnnouncement = (w: typeof words, project: Layered) => announcement(w, project, frameIdIn(project))
const rowProgressCount = (w: typeof words, project: Layered) => count(w, project, frameIdIn(project))

function framed(technique: 'loom' | 'peyote', columns: number, rows: number) {
  const project = createProject({ technique, beadId: 'toho-cube-1.5mm', size: { width: columns, height: rows, unit: 'beads' } })
  // The Frame lies as a new Project's Canvas does: peyote's turned a quarter on the Table.
  return withLayers(project, { frame: { technique, row: 0, column: 0, rows, columns, beads: {}, quarterTurns: (canvasOf(project).orientation / 90) as QuarterTurns } })
}

function atRow(project: ReturnType<typeof framed>, row: number) {
  return moveToRow(project, row, frameIdIn(project))
}

describe('rowProgressAnnouncement (ticket 0934)', () => {
  it('says the row as the counter counts it, from 1, and Pattern done after the last', () => {
    const loom = framed('loom', 3, 10)
    expect(rowProgressAnnouncement(words, atRow(loom, 6))).toBe('Row 7 of 10')
    expect(rowProgressAnnouncement(words, atRow(loom, 10))).toBe('Pattern done')
  })

  it('names peyote\'s rows as paper counts them: 1&2 for the first pass, then one a pass (ticket 1508)', () => {
    const peyote = framed('peyote', 6, 14)
    expect([0, 1, 2].map((pass) => rowProgressAnnouncement(words, atRow(peyote, pass)))).toEqual(['Rows 1&2 of 28', 'Row 3 of 28', 'Row 4 of 28'])
  })
})

describe('the row\'s beads, said after a move (ticket 1517)', () => {
  const [RED, BLUE] = ['#e63746', '#2f6fed']
  const project = (() => {
    const loom = framed('loom', 7, 3)
    const line = { 0: RED, 1: RED, 2: RED, 3: BLUE, 5: RED, 6: RED }
    return withLayers(loom, { frame: { ...frameOf(loom)!, beads: { 0: line, 2: line } }, paletteLetters: { [RED]: 'A', [BLUE]: 'B' } })
  })()

  it('says how the row goes on the needle, as the Word chart writes it, empty positions too', () => {
    expect(rowProgressAnnouncement(words, project)).toBe('Row 1 of 3. Starts at the left. 3 A, 1 B, 1 empty, 2 A')
  })

  it('says nothing of them for a row with no bead, with Color counts off or where no needle is drawn', () => {
    expect(rowProgressAnnouncement(words, atRow(project, 1))).toBe('Row 2 of 3')
    expect(rowProgressAnnouncement(words, withColorCounts(project, frameIdIn(project), false))).toBe('Row 1 of 3. Starts at the left')
    expect(announcement(words, project, frameIdIn(project), false)).toBe('Row 1 of 3')
  })
})

describe('rowProgressCount (ticket 0972)', () => {
  it('names the step with both numbers, and keeps a short form for a narrow bar', () => {
    expect(rowProgressCount(words, atRow(framed('loom', 3, 10), 6))).toEqual({ step: 'Row 7 of 10', short: '7/10', spoken: 'Row 7 of 10' })
  })

  it('names peyote\'s row in the counter, short, and as the announcer reads it', () => {
    expect(rowProgressCount(words, atRow(framed('peyote', 6, 14), 2))).toEqual({ step: 'Row 4 of 28', short: '4/28', spoken: 'Row 4 of 28' })
    expect(rowProgressCount(words, atRow(framed('peyote', 6, 14), 0))).toEqual({ step: 'Rows 1&2 of 28', short: '1&2/28', spoken: 'Rows 1&2 of 28' })
  })

  it('says Pattern done once every pass is', () => {
    expect(rowProgressCount(words, atRow(framed('loom', 3, 10), 10))).toEqual({ step: 'Pattern done', short: 'Pattern done', spoken: 'Pattern done' })
  })
})
