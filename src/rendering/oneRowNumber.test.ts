import { frameIdIn } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { withLaidTurn } from '../domain/framePlacement'
import { placedFrame } from '../domain/layerWeave'
import { frameRowOrder, moveToRow } from '../domain/rowProgress'
import { joinedNumbers, rowLabel } from '../domain/rowNumbers'
import { wordChartOf } from '../domain/wordChart'
import { rowProgressCount } from '../i18n/rowProgressWords'
import { en } from '../i18n/en'
import { bareProject } from '../testUtils/layerFields'
import type { Technique } from '../domain/weave'
import { printedRows } from './printedRows'
import { rulerLayout, type RulerLabel } from './rulers'
import { OPEN_SPACE } from './space'
import { surfaceView } from './surfaceView'

const DARK = '#222222'

/** A Frame painted all over, `quarterTurns` round, `done` passes marked. */
function woven(technique: Technique, columns: number, rows: number, quarterTurns: 0 | 1 | 2 | 3, settings?: Record<string, number>) {
  const beads = Object.fromEntries(Array.from({ length: rows }, (_, row) => [row, Object.fromEntries(Array.from({ length: columns }, (_, column) => [column, DARK]))]))
  const frame = { row: 0, column: 0, rows, columns, technique, beads, angle: quarterTurns * 90, ...(quarterTurns % 2 ? { quarterTurns: 1 as const } : {}), ...(settings ? { techniqueSettings: settings } : {}) }
  return bareProject({ technique, frame })
}

function ruled(project: ReturnType<typeof woven>, zoom = 1) {
  const ref = frameIdIn(project)
  const surface = surfaceView({ space: OPEN_SPACE, technique: project.layers[0]!.technique, frame: placedFrame(project, ref)!, frameLayer: ref, frameDrawing: { rotation: 0, scroll: { x: -1000, y: -1000 } }, rotation: 0, zoom })
  return rulerLayout(project, surface, { fontPx: 11, numbers: true }, ref)
}

const overlaps = (a: RulerLabel, b: RulerLabel) => Math.abs(a.x - b.x) < (a.width + b.width) / 2 && Math.abs(a.y - b.y) < (a.height + b.height) / 2

const CASES = (['loom', 'peyote', 'brick'] as const).flatMap((technique) =>
  (technique === 'loom' ? [1] : [1, 2, 3]).flatMap((drop) => ([0, 1, 2, 3] as const).map((turn) => ({ technique, drop, turn }))))

describe('a row has one number everywhere (ticket 1508)', () => {
  it.each(CASES)('in the counter, on the ruler, on the printed chart and in the Word chart: $technique Drop $drop, turned $turn', ({ technique, drop, turn }) => {
    const settings: Record<string, number> | undefined = drop === 1 ? undefined : technique === 'brick' ? { brickDrop: drop } : { peyoteDrop: drop }
    const made = woven(technique, 6 * drop, 7, turn, settings)
    const ref = frameIdIn(made)
    const order = frameRowOrder(made, ref)
    const chart = wordChartOf(made, ref)!.rows.map((row) => rowLabel({ first: row.number, last: row.last ?? row.number }))
    const paper = printedRows(withLaidTurn(made, undefined, ref), ref)!
    const printed = new Set(Array.from({ length: 7 }, (_, index) => paper.at(index)).flat().flatMap(({ first, last }) => [first, last]))

    for (let pass = 0; pass < order.count; pass++) {
      const project = moveToRow(made, pass, ref)
      const counted = rowProgressCount(en.rowProgress, project, ref).short.split('/')[0]!
      // A brick Drop's block is several rows, each with its own number on the ruler: together they are the counter's.
      const onRuler = ruled(project).labels.filter((label) => label.pass === pass).flatMap((label) => label.text.split(/[&–]/).map(Number))
      expect(rowLabel(joinedNumbers(onRuler.map((number) => ({ first: number, last: number })))!), `pass ${pass}`).toBe(counted)
      expect(chart[pass], `pass ${pass}`).toBe(counted)
      for (const number of counted.split(/[&–]/)) expect(printed).toContain(Number(number))
    }
  })

  it.each([0, 1] as const)('draws peyote\'s two columns 8 wide and 200 rows, no two numbers touching, turned %i quarters', (turn) => {
    const made = woven('peyote', 8, 200, turn)
    for (const zoom of [0.6, 1, 2]) {
      // A row far from any the Ruler step reaches: its number is drawn all the same.
      const project = moveToRow(made, 72, frameIdIn(made))
      const rows = ruled(project, zoom).labels.filter((label) => label.axis === 'row')
      expect(rows.filter((label) => label.pass === 72).map((label) => label.text), `${zoom}`).toEqual(['74'])
      expect(rows.some((label) => label.text === '1&2'), `${zoom}`).toBe(true)
      expect(rows.flatMap((a, at) => rows.slice(at + 1).filter((b) => overlaps(a, b)).map((b) => `${a.text}/${b.text}`)), `${zoom}`).toEqual([])
      // Lying sideways, the current number may stand past the needle instead (ticket 1512).
      const columns = new Set(rows.filter((label) => !label.text.includes('&') && !(turn && label.pass === 72)).map((label) => Math.round(turn ? label.y : label.x)))
      expect(columns.size, `${zoom}`).toBe(2)
    }
  })

  it('numbers a brick Frame that starts in the middle from its widest row, both ways', () => {
    const beads = Object.fromEntries([[3], [2, 3, 4], [1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6], [2, 3, 4]].map((columns, row) => [row, Object.fromEntries(columns.map((column) => [column, DARK]))]))
    const project = bareProject({ technique: 'brick', frame: { row: 0, column: 0, rows: 5, columns: 7, technique: 'brick', beads } })
    const rows = ruled(project).labels.filter((label) => label.axis === 'row').sort((a, b) => a.y - b.y)

    expect(rows.map((label) => label.text)).toEqual(['4', '3', '2', '1', '5'])
  })

})
