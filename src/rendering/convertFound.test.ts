import { describe, expect, it } from 'vitest'
import { firstFrameId } from '../domain/layerRecord'
import { framedGrid } from '../domain/layerBeads'
import type { Technique } from '../domain/weave'
import { foundColors, freshColor, runBox } from './convertFound'
import { spaceOf } from './space'
import { surfaceView } from './surfaceView'

describe('the found background in the draft look (ticket 1355)', () => {
  it('gives the found beads of the Frame the board’s color and the fresh ones the tint, where the Frame lies in the lattice', () => {
    // A 2 × 1 Frame one column in, on a lattice 3 wide and 2 rows, its Frame on the second.
    const shown = foundColors(
      ['a', 'b', 'c', 'd', 'e', 'f'],
      { columns: 3, frameRow: 1, frameColumn: 1 },
      { found: Uint8Array.of(1, 1), fresh: Uint8Array.of(0, 1), columns: 2, rows: 1 },
      'board',
      'tint',
    )
    expect(shown).toEqual(['a', 'b', 'c', 'd', 'board', 'tint'])
  })

  it('mixes the tint from its ink over the board at its strength', () => {
    expect(freshColor('#000000', 0.75, '#c8c8c8')).toBe('#323232')
  })
})

describe('a run of beads over the preview (ticket 1356)', () => {
  const viewOf = (technique: Technique) => {
    const cells = Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => ({ color: '#000000' })))
    const project = framedGrid(cells, { technique })
    return surfaceView({ space: spaceOf(project, false, firstFrameId(project)), technique, rotation: 0, zoom: 1 })
  }

  it.each(['peyote', 'brick', 'loom'] as const)('is as big as its beads on %s, centred on them', (technique) => {
    const view = viewOf(technique)
    const down = technique === 'peyote'
    const box = runBox(view, { row: 1, column: 1, rows: down ? 2 : 1, columns: down ? 1 : 2 })
    const first = view.beadToPoint({ row: 1, column: 1 })
    const second = view.beadToPoint(down ? { row: 2, column: 1 } : { row: 1, column: 2 })
    expect(box.x + box.width / 2).toBeCloseTo((first.x + second.x) / 2)
    expect(box.y + box.height / 2).toBeCloseTo((first.y + second.y) / 2)
    const cell = runBox(view, { row: 1, column: 1, rows: 1, columns: 1 })
    expect([box.width, box.height]).toEqual(down ? [cell.width, cell.height * 2] : [cell.width * 2, cell.height])
  })

  it('follows the stagger: a shifted column’s bead lies half a bead down from its neighbour’s', () => {
    const view = viewOf('peyote')
    const cell = runBox(view, { row: 0, column: 0, rows: 1, columns: 1 })
    const next = runBox(view, { row: 0, column: 1, rows: 1, columns: 1 })
    expect(Math.abs(next.y - cell.y)).toBeCloseTo(cell.height / 2)
  })
})
