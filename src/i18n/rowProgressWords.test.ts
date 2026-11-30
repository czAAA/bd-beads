import { frameIdIn } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { createProject } from '../domain/createProject'
import { moveToRow } from '../domain/rowProgress'
import { withLayers } from '../testUtils/layerFields'
import { en } from './en'
import { rowProgressAnnouncement as announcement, rowProgressCount as count } from './rowProgressWords'
import { canvasOf } from '../domain/layerRecord'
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

  it('says the pass and the rulers\' row on peyote, where a row takes two passes', () => {
    // A new peyote Project's Frame lies a quarter round, its last row at the left: the 2nd row woven is the rulers' 2nd.
    expect(rowProgressAnnouncement(words, atRow(framed('peyote', 6, 14), 2))).toBe('Pass 3 of 27, row 2')
  })
})

describe('rowProgressCount (ticket 0972)', () => {
  it('names the step with both numbers, and keeps a short form for a narrow bar', () => {
    expect(rowProgressCount(words, atRow(framed('loom', 3, 10), 6))).toEqual({ step: 'Row 7 of 10', short: '7/10', spoken: 'Row 7 of 10' })
  })

  it('counts passes on peyote with the rulers\' row after, which the announcer reads in the same words', () => {
    const count = rowProgressCount(words, atRow(framed('peyote', 6, 14), 2))
    expect(count).toEqual({ step: 'Pass 3 of 27', line: '· row 2', short: '3/27', spoken: 'Pass 3 of 27, row 2' })
  })

  it('says Pattern done once every pass is', () => {
    expect(rowProgressCount(words, atRow(framed('loom', 3, 10), 10))).toEqual({ step: 'Pattern done', short: 'Pattern done', spoken: 'Pattern done' })
  })
})
