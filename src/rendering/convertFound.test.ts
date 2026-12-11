import { describe, expect, it } from 'vitest'
import { foundColors, freshColor } from './convertFound'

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
