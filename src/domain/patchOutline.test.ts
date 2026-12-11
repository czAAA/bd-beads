import { describe, expect, it } from 'vitest'
import { patchOutline, type OutlinePiece, type PatchBeads } from './patchOutline'

/** A Frame from a drawing, `#` a marked bead. */
function beads(drawing: string[], { down = false, shifts }: { down?: boolean; shifts?: number[] } = {}): PatchBeads {
  const columns = drawing[0]!.length
  const marked = Uint8Array.from(drawing.join(''), (cell) => (cell === '#' ? 1 : 0))
  return { marked, columns, rows: drawing.length, down, shifts: Uint8Array.from(shifts ?? Array(down ? columns : drawing.length).fill(0)) }
}
const read = (pieces: OutlinePiece[]) => pieces.map(({ cross, at, from, to }) => `${cross ? 'cross' : 'along'} ${at}: ${from}-${to}`).sort()

describe('patchOutline (Color by color\'s outer rim, ticket 1356)', () => {
  it('rims a lone bead on its four sides', () => {
    expect(read(patchOutline(beads(['...', '.#.', '...'])))).toEqual(['along 1: 2-4', 'along 2: 2-4', 'cross 2: 1-2', 'cross 4: 1-2'])
  })

  it('draws no line between two beads that share a side', () => {
    expect(read(patchOutline(beads(['##'])))).toEqual(['along 0: 0-4', 'along 1: 0-4', 'cross 0: 0-1', 'cross 4: 0-1'])
  })

  it('joins beads that touch only by a corner into one outline through that corner', () => {
    expect(read(patchOutline(beads(['#.', '.#'])))).toEqual([
      'along 0: 0-2',
      'along 1: 0-4',
      'along 2: 2-4',
      'cross 0: 0-1',
      'cross 2: 0-2',
      'cross 4: 1-2',
    ])
  })

  it('gives a hole in a patch its own line', () => {
    const pieces = read(patchOutline(beads(['###', '#.#', '###'])))
    expect(pieces).toContain('along 1: 2-4')
    expect(pieces).toContain('cross 2: 1-2')
    expect(pieces).toHaveLength(8)
  })

  it('follows a brick stitch row that stands half a bead along', () => {
    expect(read(patchOutline(beads(['#.', '#.'], { shifts: [0, 1] })))).toEqual([
      'along 0: 0-2',
      'along 1: 0-1',
      'along 1: 2-3',
      'along 2: 1-3',
      'cross 0: 0-1',
      'cross 1: 1-2',
      'cross 2: 0-1',
      'cross 3: 1-2',
    ])
  })

  it('follows peyote\'s columns that stand half a bead down', () => {
    // The same two beads side by side as the brick pair above, with lines the columns.
    expect(read(patchOutline(beads(['##', '..'], { down: true, shifts: [0, 1] })))).toEqual(read(patchOutline(beads(['#.', '#.'], { shifts: [0, 1] }))))
  })
})
