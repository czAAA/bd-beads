import { frameIdIn, FRAME_ID } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { changeFrame } from './changeFrame'
import { frameLayoutOf } from './frameShape'
import { onLayer } from './layers'
import { createProject } from './createProject'
import { paintCells } from './drawing'
import type { FrameLayer, Project } from './project'
import type { Rotation } from './grid'
import type { Technique } from './weave'
import { rotateFrame } from './rotate'
import { wordChartOf } from './wordChart'
import { rowLabel } from './rowNumbers'
import { frameOf } from './layerRecord'
import { withFrameSheet } from './frameSheet'
import { type LayersChange, withLayers } from '../testUtils/layerFields'

const HEX: Record<string, string> = { A: '#111111', B: '#222222', C: '#333333', D: '#444444', E: '#555555', F: '#666666', G: '#777777', H: '#888888' }

/** A Frame of `rows` (a letter per bead, `.` for an empty cell), Letters on, each letter's hex kept as its own. */
function framed(technique: Technique, rows: string[], changes: LayersChange = {}): Project {
  const base = createProject({ technique, beadId: 'toho-cube-1.5mm', size: { width: rows[0].length, height: rows.length, unit: 'beads' } })
  const beads: Record<number, Record<number, string>> = {}
  // A row with no beads has no entry, as the app keeps a map.
  rows.forEach((row, r) => {
    ;[...row].forEach((letter, c) => {
      if (letter !== '.') (beads[r] ??= {})[c] = HEX[letter]
    })
  })
  return withLayers(base, { frame: { ...frameOf(base)!, beads }, rowProgress: 0, letters: true, paletteLetters: { [HEX.A]: 'A', [HEX.B]: 'B', [HEX.C]: 'C' }, ...changes })
}

const lines = (project: Project) => wordChartOf(project, frameIdIn(project))!.rows.map((row) => `${rowLabel({ first: row.number, last: row.last ?? row.number })}${row.marker ? `(${row.marker})` : ''}: ${row.runs.map((run) => `${run.count}${run.letter ?? '*'}`).join(',')}`)

/** The rows of a peyote Frame two lines long, each its side and its beads in the order picked up. */
function picked(line: string, sheet: Partial<FrameLayer>, orientation: Rotation = 0): string[] {
  const plain = framed('peyote', [line, line], { orientation })
  const project = withLayers(plain, { frame: { ...frameOf(plain)!, ...sheet }, paletteLetters: Object.fromEntries(Object.entries(HEX).map(([letter, hex]) => [hex, letter])) })
  return wordChartOf(project, frameIdIn(project))!.rows.map((row) => `${row.marker} ${row.runs.map((run) => run.letter).join('')}`)
}

describe('Word chart (ticket 0574)', () => {
  it('has none with no Frame, and one with Letters off: its own switch asks for it (ticket 0916)', () => {
    expect(wordChartOf(withLayers(framed('loom', ['AB']), { frame: undefined }), frameIdIn(withLayers(framed('loom', ['AB']), { frame: undefined })))).toBeUndefined()
    expect(lines(framed('loom', ['AB'], { letters: false }))).toEqual(['1: 1A,1B'])
  })

  it('writes a loom row per line, left to right, without a marker', () => {
    const chart = wordChartOf(framed('loom', ['AABCC', 'B.CCC']), frameIdIn(framed('loom', ['AABCC', 'B.CCC'])))!
    expect(lines(framed('loom', ['AABCC', 'B.CCC']))).toEqual(['1: 2A,1B,2C', '2: 1B,1*,3C'])
    expect(chart.firstEdge).toBe('top')
    expect(chart.lastNumber).toBe(2)
    expect(chart.hasEmpty).toBe(true)
  })

  it('writes only the rows from the first bead to the last, each across the beads\' columns, numbered from 1 as the chart\'s ruler (tickets 1128, 1129)', () => {
    const project = framed('loom', ['.....', '.A.B.', '.....', '..C..', '.....'])
    expect(lines(project)).toEqual(['1: 1A,1*,1B', '2: 3*', '3: 1*,1C,1*'])
    expect(wordChartOf(project, frameIdIn(project))!.lastNumber).toBe(3)
    expect(lines(framed('loom', ['...', '...']))).toEqual(['1: 3*', '2: 3*'])
  })

  it('counts a peyote row by the trimmed width (ticket 1128)', () => {
    expect(wordChartOf(framed('peyote', ['.AAAAAA.', '.BBBBBB.']), frameIdIn(framed('peyote', ['.AAAAAA.', '.BBBBBB.'])))!.count).toBe('even')
  })

  it.each<[number, string, 'even' | 'odd']>([
    // A Drop, a row of the Frame, and its count in stitches (ticket 1287).
    [1, 'AAA', 'odd'],
    [2, 'AAAAAA', 'odd'],
    [2, 'AAAAAAAAAA', 'odd'],
    [2, 'AAAAAAAAAAAA', 'even'],
    [3, 'AAAAAAAAA', 'odd'],
    [3, 'AAAAAAAAAAAA', 'even'],
    // Trimmed, starting or ending part way through a block: each block touched counts.
    [2, '.AAAA.', 'odd'],
    [3, '..AAA...', 'even'],
    [3, '..AAAAA...', 'odd'],
  ])('counts a peyote row with a Drop of %i, %s, in stitches: %s (ticket 1287)', (drop, row, count) => {
    const plain = framed('peyote', [row])
    const project = withLayers(plain, { frame: { ...frameOf(plain)!, techniqueSettings: { peyoteDrop: drop } } })
    expect(wordChartOf(project, frameIdIn(project))!.count).toBe(count)
  })

  it.each([0, 90, 180, 270] as const)('numbers the rows from 1 in the order woven at %s°, an empty row uncounted (tickets 1508, 1506)', (rotation) => {
    const project = framed('loom', ['...', 'AAA', 'BBB', 'CCC'], { orientation: rotation })
    expect(wordChartOf(project, frameIdIn(project))!.rows.map((row) => row.number)).toEqual([1, 2, 3])
  })

  it('starts a trimmed brick chart with an (L) row', () => {
    expect(lines(framed('brick', ['...', 'AAB', 'ABB']))).toEqual(['1(L): 1A,2B', '2(R): 1B,2A'])
  })

  it('makes the first line kept peyote\'s Rows 1&2, woven in one pass, where the Frame\'s first line is trimmed away (ticket 1129)', () => {
    const project = framed('peyote', ['.......', 'AAAAAAA', 'BBBBBBB'])
    expect(lines(project)).toEqual(['1&2(L): 7A', '3(R): 4B', '4(L): 3B'])
  })

  it('alternates (L) and (R) on brick stitch and reads an (R) row from the right', () => {
    expect(lines(framed('brick', ['AAB', 'ABB', 'CCC']))).toEqual(['1(L): 3C', '2(R): 2B,1A', '3(L): 2A,1B'])
  })

  it('starts peyote with Rows 1&2 and one line per pass, an odd count 7, 4, 3 beads', () => {
    const project = framed('peyote', ['AAAAAAA', 'BBBBBBB'])
    const chart = wordChartOf(project, frameIdIn(project))!
    expect(chart.count).toBe('odd')
    // From the first line: from the last one row 3 would have 3 beads and no edge to start at (ticket 1488).
    expect(lines(project)).toEqual(['1&2(L): 7A', '3(R): 4B', '4(L): 3B'])
    expect(chart.firstEdge).toBe('right')
    expect(chart.lastNumber).toBe(4)
  })

  it('counts an even peyote width and splits a pass at every other bead', () => {
    const project = framed('peyote', ['ABAB', 'AABB'])
    const chart = wordChartOf(project, frameIdIn(project))!
    expect(chart.count).toBe('even')
    // Woven from the last line; pass 2 takes the lower beads (1 and 3) of the line above, pass 3 the others.
    expect(lines(project)).toEqual(['1&2(L): 2A,2B', '3(R): 2B', '4(L): 2A'])
  })

  // Woven from the last line; each column its own letter, A to H as the Frame counts them.
  it.each<[0 | 1, 0 | 90 | 180 | 270, string[]]>([
    [0, 0, ['L ABCDEFGH', 'R HFDB', 'L ACEG']],
    [0, 90, ['L ABCDEFGH', 'R HFDB', 'L ACEG']],
    [0, 180, ['R ABCDEFGH', 'L HFDB', 'R ACEG']],
    [0, 270, ['R ABCDEFGH', 'L HFDB', 'R ACEG']],
    [1, 0, ['R HGFEDCBA', 'L ACEG', 'R HFDB']],
    [1, 90, ['R HGFEDCBA', 'L ACEG', 'R HFDB']],
    [1, 180, ['L HGFEDCBA', 'R ACEG', 'L HFDB']],
    [1, 270, ['L HGFEDCBA', 'R ACEG', 'L HFDB']],
  ])('starts row 3 of an even peyote row over the last bead strung, its stagger starting at %i, seen at %i° (ticket 1487)', (staggerStart, turn, rows) => {
    expect(picked('ABCDEFGH', staggerStart ? { staggerStart } : {}, turn)).toEqual(rows)
  })

  it('does the same at a Drop of 2, and where the chart is trimmed to the drawing (ticket 1487)', () => {
    expect(picked('ABCDEFGH', { techniqueSettings: { peyoteDrop: 2 } })).toEqual(['L ABCDEFGH', 'R HGDC', 'L ABEF'])
    expect(picked('ABCDEFGH', { techniqueSettings: { peyoteDrop: 2 }, staggerStart: 2 })).toEqual(['R HGFEDCBA', 'L ABEF', 'R HGDC'])
    // Trimmed, the drawing's first column is the Frame's second, half a bead down.
    expect(picked('.ABCDEFGH.', {})).toEqual(['R HGFEDCBA', 'L ACEG', 'R HFDB'])
  })

  it('moves the first row round the picture with the rotation and reads on screen left to right', () => {
    const turned = framed('loom', ['AAB'], { orientation: 180 })
    expect(wordChartOf(turned, frameIdIn(turned))!.firstEdge).toBe('bottom')
    expect(lines(turned)).toEqual(['1: 1B,2A'])
  })

  it.each<[0 | 90 | 180 | 270, string, string]>([
    [0, 'top', '1A,1B'],
    [90, 'right', '1A,1B'],
    [180, 'bottom', '1B,1A'],
    [270, 'left', '1B,1A'],
  ])('at %s° puts a loom Frame\'s Row 1 at the %s and reads %s', (rotation, edge, runs) => {
    // The first row is A then B.
    const project = framed('loom', ['AB', 'CC'], { orientation: rotation })
    const chart = wordChartOf(project, frameIdIn(project))!
    expect(chart.firstEdge).toBe(edge)
    expect(chart.rows[0]!.runs.map((run) => `${run.count}${run.letter}`).join(',')).toBe(runs)
  })
})

describe('Word chart of a Custom frame (ticket 0594)', () => {
  /** An open Canvas with a Custom frame of a Frame shape and size, Letters on, its beads painted A where `paint` says. */
  function shaped(shape: 'triangle' | 'warpedSquare' | 'kite' | 'star' | 'kaleidocycle', size: number, paint: (position: { row: number; column: number }) => boolean, hex = HEX.A): Project {
    const open = withFrameSheet(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })) })
    const placed = changeFrame(open, { custom: { shape, size, centre: { row: 20, column: 20 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error('expected a Custom frame')
    const painted = onLayer(placed.project, FRAME_ID, (view) => paintCells(view, frameLayoutOf(frameOf(placed.project)!)!.positions.filter(paint), hex))
    return withLayers(painted, { letters: true, paletteLetters: { [HEX.A]: 'A', [HEX.B]: 'B' } })
  }
  const words = (project: Project) => wordChartOf(project, frameIdIn(project))!.rows.map((row) => `${row.number} ${JSON.stringify(row.step)}: ${row.runs.map((run) => `${run.count}${run.letter ?? '*'}`).join(',')}`)

  it('lists a Triangle round by round from the centre, each round round the shape', () => {
    const chart = wordChartOf(shaped('triangle', 3, ({ column }) => column % 3 === 0), frameIdIn(shaped('triangle', 3, ({ column }) => column % 3 === 0)))!
    expect(chart.start).toBe('centre')
    expect(chart.marked).toBe(false)
    expect(words(shaped('triangle', 3, ({ column }) => column % 3 === 0))).toEqual([
      '1 {"kind":"round","number":1}: 1*,1A,1*',
      '2 {"kind":"round","number":2}: 1*,1A,2*,1A,1*',
      '3 {"kind":"round","number":3}: 1*,1A,2*,1A,2*,1A,1*',
    ])
  })

  /** A round's sides as a beader reads them: `(pair)` and the singles' runs, sides apart. */
  const sided = (project: Project, number: number) => wordChartOf(project, frameIdIn(project))!.rows[number - 1]!.sides?.map(({ corner, singles }) => [`(${corner.map((run) => `${run.count}${run.letter ?? '*'}`).join(' ')})`, ...singles.map((run) => `${run.count}${run.letter ?? '*'}`)].join(','))

  it('writes a Warped Square in one color side by side from its corner pairs (ticket 0873)', () => {
    const square = shaped('warpedSquare', 5, () => true)
    // Round 1 is the ring, a run with no pairs.
    expect(wordChartOf(square, frameIdIn(square))!.rows[0]).toMatchObject({ runs: [{ count: 4, letter: 'A' }] })
    expect(sided(square, 1)).toBeUndefined()
    expect(sided(square, 2)).toEqual(['(2A)', '(2A)', '(2A)', '(2A)'])
    expect(sided(square, 3)).toEqual(['(2A),1A', '(2A),1A', '(2A),1A', '(2A),1A'])
    expect(sided(square, 5)).toEqual(['(2A),3A', '(2A),3A', '(2A),3A', '(2A),3A'])
  })

  it('writes a Triangle\'s round 4 as a pair and two singles, three times (ticket 0873)', () => {
    expect(sided(shaped('triangle', 4, () => true), 4)).toEqual(['(2A),2A', '(2A),2A', '(2A),2A'])
  })

  it('writes a pair of two colors with both, in the order they are picked up (ticket 0873)', () => {
    // Round 3 of a Triangle: the first side's beads are panel 0's, its pair's first bead the last panel's last.
    const triangle = shaped('triangle', 3, ({ row, column }) => row === 2 && column < 3, HEX.B)
    expect(sided(triangle, 3)).toEqual(['(1* 1B),1B', '(1B 1*),1*', '(2*),1*'])
  })

  it('writes a Kaleidocycle triangle\'s rounds side by side as a Triangle\'s (ticket 0873)', () => {
    const ring = shaped('kaleidocycle', 3, () => true)
    expect(wordChartOf(ring, frameIdIn(ring))!.rows[4]).toMatchObject({ step: { kind: 'round', number: 2, part: 2 } })
    expect(sided(ring, 5)).toEqual(['(2A)', '(2A)', '(2A)'])
    expect(sided(ring, 19)).toBeUndefined()
  })

  /** A Kite row as a beader reads it: its end, then its runs with the middle pair in brackets. */
  const across = (project: Project) =>
    wordChartOf(project, frameIdIn(project))!.rows.map(({ marker, spine }) => `(${marker}) ${[...spine!.before.map(run), `(${spine!.pair.map(run).join(' ')})`, ...spine!.after.map(run)].join(',')}`)
  const run = ({ count, letter }: { count: number; letter: string | undefined }) => `${count}${letter ?? '*'}`

  it('lists a Kite row by row from its point, back and forth, each row round its middle pair (ticket 0874)', () => {
    const chart = wordChartOf(shaped('kite', 5, () => true), frameIdIn(shaped('kite', 5, () => true)))!
    expect(chart.start).toBe('point')
    expect(chart.marked).toBe(true)
    expect(across(shaped('kite', 5, () => true))).toEqual(['(L) (2A)', '(R) (2A)', '(L) 1A,(2A),1A', '(R) 1A,(2A),1A', '(L) 2A,(2A),2A'])
    expect(chart.rows.map(({ runs }) => runs)).toEqual([2, 2, 4, 4, 6].map((count) => [{ count, letter: 'A' }]))
  })

  it('reads a Kite row from the wing it starts at: the left wing first on an odd row, the right on an even one (ticket 0874)', () => {
    // The right wing painted: an odd row ends on it, an even row starts on it, a pair of two colors read in that order.
    const kite = shaped('kite', 4, ({ column }) => column % 2 === 1, HEX.B)
    expect(across(kite)).toEqual(['(L) (1* 1B)', '(R) (1B 1*)', '(L) 1*,(1* 1B),1B', '(R) 1B,(1B 1*),1*'])
  })

  it('lists a Fringe earring\'s top from its base row up, then each strand from the top down (ticket 0597)', () => {
    const open = withFrameSheet(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: 4, height: 4, unit: 'beads' } })) })
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 3, topRows: 3, fringeStyle: 'v', fringeLength: 4 }, centre: { row: 20, column: 20 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error('expected a Custom frame')
    // The strands' last beads painted, a drop at each tip.
    const tips = frameLayoutOf(frameOf(placed.project)!)!.positions.filter(({ row, column }) => row === 1000 + (column === 1 ? 3 : 1))
    const project = withLayers(onLayer(placed.project, FRAME_ID, (view) => paintCells(view, tips, HEX.A)), { letters: true, paletteLetters: { [HEX.A]: 'A' } })
    expect(wordChartOf(project, frameIdIn(project))!.start).toBe('base')
    expect(words(project)).toEqual([
      '1 {"kind":"row","number":1}: 3*',
      '2 {"kind":"row","number":2}: 2*',
      '3 {"kind":"row","number":3}: 1*',
      '4 {"kind":"strand","number":1}: 1*,1A',
      '5 {"kind":"strand","number":2}: 3*,1A',
      '6 {"kind":"strand","number":3}: 1*,1A',
    ])
  })

  it('writes a brick stitch top\'s block of Drop rows as one line, stack by stack, numbered row by row (tickets 1438, 1508, 1509)', () => {
    const open = withFrameSheet(createProject({ technique: 'brick', beadId: 'miyuki/delica/11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: FRAME_ID })
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 3, topRows: 5, fringeStyle: 'straight', fringeLength: 4 }, centre: { row: 20, column: 20 }, weave: { technique: 'brick', techniqueSettings: { brickDrop: 2 } } } }, FRAME_ID)
    if (placed.kind !== 'changed') throw new Error('expected a Custom frame')
    // The second row of each block painted.
    const project = withLayers(onLayer(placed.project, FRAME_ID, (view) => paintCells(view, view.geometry.positions().filter(({ row }) => row === 1 || row === 3), HEX.A)), { letters: true, paletteLetters: { [HEX.A]: 'A' } })
    expect(words(project)).toEqual([
      '1 {"kind":"row","number":1,"last":2}: 1*,2A,2*,1A',
      '2 {"kind":"row","number":3,"last":4}: 1*,2A,1*',
      '3 {"kind":"row","number":5}: 1*',
      ...[1, 2, 3].map((number) => `${number + 3} {"kind":"strand","number":${number}}: 4*`),
    ])
  })

  it('lists a Looped fringe\'s loops after its top, the outermost first, each with the two base beads it joins (ticket 1436)', () => {
    const open = withFrameSheet(createProject({ technique: 'brick', beadId: 'miyuki/delica/11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: FRAME_ID })
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 5, topRows: 3, fringeStyle: 'looped' }, centre: { row: 20, column: 20 } } }, FRAME_ID)
    if (placed.kind !== 'changed') throw new Error('expected a Custom frame')
    // The left half of every loop painted: read first, from the left base bead down.
    const left = placed.project
    const project = withLayers(onLayer(left, FRAME_ID, (view) => paintCells(view, view.geometry.positions().filter(({ row, column }) => row >= 1000 && column < 2), HEX.A)), { letters: true, paletteLetters: { [HEX.A]: 'A' } })
    expect(wordChartOf(project, FRAME_ID)!.start).toBe('loops')
    expect(words(project).slice(3)).toEqual([
      '4 {"kind":"loop","number":1,"beads":[1,5]}: 3A,3*',
      '5 {"kind":"loop","number":2,"beads":[2,4]}: 1A,1*',
      '6 {"kind":"strand","number":3}: 1*',
    ])
  })

  it('lists a Star part by part and then its joins, each join a line with no runs', () => {
    const chart = wordChartOf(shaped('star', 2, () => false), frameIdIn(shaped('star', 2, () => false)))!
    expect(chart.start).toBe('parts')
    expect(chart.rows).toHaveLength(5 * 2 + 5)
    expect(chart.rows[2]).toMatchObject({ number: 3, step: { kind: 'round', number: 1, part: 2 }, runs: [{ count: 4, letter: undefined }] })
    expect(chart.rows[10]).toMatchObject({ number: 11, step: { kind: 'join', step: 'zip', parts: [1, 2] }, runs: [] })
    expect(chart.lastNumber).toBe(15)
  })

  it('writes a Star square\'s whole rounds, front and back: 4, 8, 12, 16 beads and a partial last round of 9 (ticket 0875)', () => {
    const chart = wordChartOf(shaped('star', 5, () => true), frameIdIn(shaped('star', 5, () => true)))!
    expect(chart.rows.slice(0, 5).map((row) => row.runs)).toEqual([4, 8, 12, 16, 9].map((count) => [{ count, letter: 'A' }]))
    const star = shaped('star', 5, () => true)
    expect(sided(star, 1)).toBeUndefined()
    expect(sided(star, 2)).toEqual(['(2A)', '(2A)', '(2A)', '(2A)'])
    expect(sided(star, 3)).toEqual(['(2A),1A', '(2A),1A', '(2A),1A', '(2A),1A'])
    expect(sided(star, 4)).toEqual(['(2A),2A', '(2A),2A', '(2A),2A', '(2A),2A'])
    // The last round's corners, at the centre front, the tip and the centre back, are single beads.
    expect(chart.rows[4]!.sides).toEqual([4, 4, 1].map((count) => ({ corner: [], singles: [{ count, letter: 'A' }] })))
  })

  it('writes the back\'s letters as the front\'s in mirror order (ticket 0875)', () => {
    // Square 1's round 4 with its second bead out from the centre B, and its ridge's second bead B.
    const star = shaped('star', 5, ({ row, column }) => !((row === 3 || row === 4) && column === 1))
    const marked = withLayers(onLayer(star, FRAME_ID, (view) => paintCells(view, [{ row: 3, column: 1 }, { row: 4, column: 1 }], HEX.B)), {})
    // Out along arm 1's half on the front, then back in on the back: B second out, then second from last in.
    expect(sided(marked, 4)).toEqual(['(2A),1B,1A', '(2A),1A,1B', '(2A),2A', '(2A),2A'])
    const last = wordChartOf(marked, frameIdIn(marked))!.rows[4]!.sides!.map(({ singles }) => singles.map((run) => `${run.count}${run.letter}`).join(','))
    expect(last).toEqual(['1A,1B,2A', '3A,1B', '1A'])
  })
})

describe('Word chart of brick stitch with a Drop, stack by stack (ticket 1509)', () => {
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTU'
  const hexOf = (letter: string) => `#0000${(LETTERS.indexOf(letter) + 16).toString(16)}`

  /** A brick stitch Frame of `rows`, a letter per bead, `.` for an empty cell. */
  function dropped(drop: number, rows: string[], sheet: Partial<FrameLayer> = {}, orientation: Rotation = 0): Project {
    const beads: Record<number, Record<number, string>> = {}
    rows.forEach((row, r) => [...row].forEach((letter, c) => {
      if (letter !== '.') (beads[r] ??= {})[c] = hexOf(letter)
    }))
    const base = createProject({ technique: 'brick', beadId: 'toho-cube-1.5mm', size: { width: rows[0]!.length, height: rows.length, unit: 'beads' } })
    return withLayers(base, { frame: { ...frameOf(base)!, beads, techniqueSettings: { brickDrop: drop }, ...sheet }, rowProgress: 0, orientation, paletteLetters: Object.fromEntries([...LETTERS].map((letter) => [hexOf(letter), letter])) })
  }

  /** A stack in brackets, a bead a letter; a row of one bead row as its beads alone. */
  const written = (project: Project) => wordChartOf(project, frameIdIn(project))!.rows.map((row) => {
    const beads = (runs: typeof row.runs) => runs.flatMap((run) => Array<string>(run.count).fill(run.letter ?? '*')).join(' ')
    return row.stacks ? row.stacks.map((stack) => `(${beads(stack)})`).join(' ') : beads(row.runs)
  })

  const SWATCH = ['ABCDE', 'FGHIJ', 'KLMNO', 'PQRST']

  it('writes the swatch the owner picked up: a ladder, then a row from the right', () => {
    expect(written(dropped(2, SWATCH))).toEqual(['(P K) (L Q) (R M) (N S) (T O)', '(J E) (D I) (C H) (B G) (A F)'])
  })

  it('starts the ladder of an even number of stacks downward, so that its last stack goes up', () => {
    expect(written(dropped(2, ['ABCD', 'EFGH', 'IJKL', 'MNOP']))).toEqual(['(I M) (N J) (K O) (P L)', '(H D) (C G) (B F) (A E)'])
  })

  it('takes a Drop of 3, a top block of one bead row written without brackets', () => {
    expect(written(dropped(3, ['AB', 'CD', 'EF', 'GH', 'IJ', 'KL', 'MN']))).toEqual(['M N', '(L J H) (G I K)', '(E C A) (B D F)'])
  })

  it('counts the blocks from the stagger\'s own start', () => {
    expect(written(dropped(2, ['AB', 'CD', 'EF', 'GH']))).toEqual(['(E G) (H F)', '(D B) (A C)'])
    expect(written(dropped(2, ['AB', 'CD', 'EF', 'GH'], { staggerStart: 2 }))).toEqual(['(E G) (H F)', '(D B) (A C)'])
    expect(written(dropped(2, ['AB', 'CD', 'EF', 'GH'], { staggerStart: 1 }))).toEqual(['G H', '(F D) (C E)', 'A B'])
  })

  it.each([90, 180, 270] as const)('writes the same stacks at %s°', (rotation) => {
    expect(written(dropped(2, SWATCH, {}, rotation))).toEqual(written(dropped(2, SWATCH)))
  })

  it('writes a stack of one color as one run, and an empty position inside the drawing', () => {
    const rows = wordChartOf(dropped(2, ['AB', 'A.']), frameIdIn(dropped(2, ['AB', 'A.'])))!.rows
    expect(rows[0]!.stacks).toEqual([[{ count: 2, letter: 'A' }], [{ count: 1, letter: undefined }, { count: 1, letter: 'B' }]])
  })

  it('goes on from a widest row in the middle, the rows under it nearer bead first downward, an empty stack taking no turn', () => {
    expect(written(dropped(2, ['.AB.', '.CD.', 'EFGH', 'IJKL', '.MN.', '.OP.']))).toEqual(['(E I) (J F) (G K) (L H)', '(* *) (D B) (A C) (* *)', '(* *) (M O) (P N) (* *)'])
  })

  it('weaves downward from a widest row at the top, the ladder ending at the bottom', () => {
    expect(written(dropped(2, ['ABC', 'DEF', '.G.', '.H.']))).toEqual(['(A D) (E B) (C F)', '(* *) (G H) (* *)'])
  })

  it('brackets nothing on 1-drop brick stitch, loom or peyote', () => {
    for (const project of [dropped(1, SWATCH), framed('loom', ['AB', 'CD']), framed('peyote', ['AAAA', 'BBBB'])]) {
      expect(wordChartOf(project, frameIdIn(project))!.rows.every((row) => !row.stacks)).toBe(true)
    }
  })

  it.each([
    ['point', { topWidth: 3, topRows: 6 }],
    ['diamond', { topWidth: 3, topRows: 6, topShape: 'diamond' as const }],
  ])('writes an earring\'s %s top stack by stack, its first block a ladder and each later one, above or below, away from it', (_shape, settings) => {
    const open = withFrameSheet(createProject({ technique: 'brick', beadId: 'miyuki/delica/11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: FRAME_ID })
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { ...settings, fringeStyle: 'straight', fringeLength: 2 }, centre: { row: 20, column: 20 }, weave: { technique: 'brick', techniqueSettings: { brickDrop: 2 } } } }, FRAME_ID)
    if (placed.kind !== 'changed') throw new Error('expected a Custom frame')
    // The row of each block nearer the work A, the farther one B: nearer is the smaller row name.
    const project = withLayers(onLayer(placed.project, FRAME_ID, (view) => {
      const [near, far] = [0, 1].map((half) => view.geometry.positions().filter(({ row }) => Math.abs(row % 2) === half))
      return paintCells({ ...view, beads: paintCells(view, near!, HEX.A) }, far!, HEX.B)
    }), { paletteLetters: { [HEX.A]: 'A', [HEX.B]: 'B' } })
    const top = written(project).filter((_line, at) => wordChartOf(project, frameIdIn(project))!.rows[at]!.step!.kind === 'row')
    expect(top[0]).toBe('(A B) (B A) (A B)')
    expect(top.slice(1).every((line) => /^\(A B\)( \(B A\))*$/.test(line))).toBe(true)
    expect(top.length).toBeGreaterThan(2)
  })
})

describe('Word chart of a Fringe earring, its brick stitch rows back and forth (ticket 1510)', () => {
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghij'
  const hexOf = (index: number) => `#${(index + 16).toString(16).padStart(6, '0')}`
  const PALETTE = Object.fromEntries([...LETTERS].map((letter, index) => [hexOf(index), letter]))
  type Top = Partial<{ topWidth: number; topRows: number; topShape: 'diamond' | 'arrowhead' | 'longDiamond'; lowerRows: number; bodyRows: number; fringeStyle: 'straight' | 'slanted'; pair: true }>

  /** An earring whose top has a letter a bead, from its first row's left on; each earring of a pair `lettered` from A,
   * the second from `secondFrom`. */
  function earring(settings: Top, technique: 'brick' | 'loom' = 'brick', secondFrom = 0): Project {
    const open = withFrameSheet(createProject({ technique, beadId: 'miyuki/delica/11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: FRAME_ID })
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 5, topRows: 4, fringeStyle: 'straight', fringeLength: 2, ...settings }, centre: { row: 30, column: 30 }, weave: { technique } } }, FRAME_ID)
    if (placed.kind !== 'changed') throw new Error('expected a Custom frame')
    const project = withLayers(onLayer(placed.project, FRAME_ID, (view) => {
      // By name: the body's rows, the point's, the lower ones'; the strands are left empty.
      const top = view.geometry.positions().filter(({ row }) => row < 1000).sort((a, b) => a.row - b.row || a.column - b.column)
      let beads = view.beads
      for (const second of [false, true]) {
        top.filter(({ column }) => column >= 1000 === second).forEach((position, index) => {
          beads = paintCells({ ...view, beads }, [position], hexOf(index + (second ? secondFrom : 0)))
        })
      }
      return beads
    }), { letters: true, paletteLetters: PALETTE })
    return project
  }
  const chartOf = (project: Project) => wordChartOf(project, frameIdIn(project))!
  const topRows = (project: Project) =>
    chartOf(project).rows.filter((row) => row.step!.kind === 'row').map((row) => `${row.marker ? `(${row.marker}) ` : ''}${row.runs.flatMap((run) => Array<string>(run.count).fill(run.letter ?? '*')).join(' ')}`)

  it('writes a 5 wide, 4 row top as the thread goes', () => {
    expect(topRows(earring({}))).toEqual(['(L) A B C D E', '(R) I H G F', '(L) J K L', '(R) N M'])
    expect(chartOf(earring({})).marked).toBe(true)
  })

  it.each<[string, Top, string[], number]>([
    // Its widest row, up to the point, then from under it down: A to E the widest, F to I, J to L, then M to P.
    ['Diamond', { topShape: 'diamond', topRows: 3 }, ['(L) A B C D E', '(R) I H G F', '(L) J K L', '(L) M N O P', '(R) S R Q', '(L) T U', '(R) V'], 4],
    ['Arrowhead', { topShape: 'arrowhead', topRows: 3, lowerRows: 2 }, ['(L) A B C D E', '(R) I H G F', '(L) J K L', '(L) M N O P', '(R) S R Q'], 4],
    ['Long diamond', { topShape: 'longDiamond', topRows: 2, bodyRows: 2 }, ['(L) A B C D E', '(R) I H G F', '(L) J K L M N', '(R) R Q P O', '(L) S T U', '(L) V W X Y', '(R) b a Z', '(L) c d', '(R) e'], 6],
  ])('starts each half of a %s top at the side the thread is at', (_shape, settings, rows, lower) => {
    const project = earring(settings)
    expect(topRows(project)).toEqual(rows)
    expect(chartOf(project).rows.flatMap(({ number, otherEnd }) => (otherEnd ? [[number, otherEnd]] : []))).toEqual([[lower, 1]])
  })

  it('starts each earring of a pair whose earrings differ on the left again', () => {
    const project = earring({ pair: true, topShape: 'diamond', topWidth: 3, topRows: 2 }, 'brick', 14)
    const chart = chartOf(project)
    expect(chart.earrings).toBe('two')
    expect(topRows(project)).toEqual(['(L) A B C', '(R) E D', '(L) F', '(L) G H', '(R) I', '(L) O P Q', '(R) S R', '(L) T', '(L) U V', '(R) W'])
    // The lower half of each is worked with that earring's own other end.
    const second = chart.rows.findIndex((row) => row.step!.kind === 'row' && row.step!.part === 2)
    expect(chart.rows.flatMap(({ number, otherEnd }) => (otherEnd ? [[number, otherEnd]] : []))).toEqual([[4, 1], [second + 4, second + 1]])
  })

  it('writes the mirrored earring of a Slanted fringe the same way round as the first', () => {
    const project = earring({ pair: true, fringeStyle: 'slanted' })
    expect(topRows(project)).toEqual(Array<string[]>(2).fill(['(L) A B C D E', '(R) I H G F', '(L) J K L', '(R) N M']).flat())
  })

  it('starts each row at the same bead however the Frame is turned, the letter following how it lies', () => {
    const turns: Project[] = [earring({})]
    for (let turn = 0; turn < 3; turn += 1) turns.push(rotateFrame(turns[turn]!, frameIdIn(turns[turn]!))!)
    expect(turns.map((project) => topRows(project).slice(0, 2))).toEqual([
      ['(L) A B C D E', '(R) I H G F'],
      ['(L) A B C D E', '(R) I H G F'],
      ['(R) A B C D E', '(L) I H G F'],
      ['(R) A B C D E', '(L) I H G F'],
    ])
    expect(turns.map((project) => !!chartOf(project).down)).toEqual([false, true, false, true])
  })

  it('takes a Drop\'s stacks from the right on an (R) row', () => {
    const open = withFrameSheet(createProject({ technique: 'brick', beadId: 'miyuki/delica/11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: FRAME_ID })
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 3, topRows: 6, fringeStyle: 'straight', fringeLength: 2 }, centre: { row: 20, column: 20 }, weave: { technique: 'brick', techniqueSettings: { brickDrop: 2 } } } }, FRAME_ID)
    if (placed.kind !== 'changed') throw new Error('expected a Custom frame')
    // A letter a column.
    const project = withLayers(onLayer(placed.project, FRAME_ID, (view) => view.geometry.positions().filter(({ row }) => row < 1000).reduce((beads, position) => paintCells({ ...view, beads }, [position], hexOf(position.column)), view.beads)), { letters: true, paletteLetters: PALETTE })
    const stacks = chartOf(project).rows.flatMap((row) => (row.step!.kind === 'row' ? [`(${row.marker}) ${row.stacks!.map((stack) => stack.map((run) => `${run.count}${run.letter}`).join(' ')).join(' | ')}`] : []))
    expect(stacks.slice(0, 2)).toEqual(['(L) 2A | 2B | 2C', '(R) 2B | 2A'])
  })

  it('leaves a loom top reading left to right', () => {
    const chart = chartOf(earring({}, 'loom'))
    expect(chart.marked).toBe(false)
    expect(topRows(earring({}, 'loom')).map((row) => row[0])).toEqual(['A', 'F', 'I'])
  })
})
