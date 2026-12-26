// @vitest-environment node
import { frameIdIn, FRAME_ID } from '../testUtils/frameId'
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { findBead } from './beads'
import { bareProject } from '../testUtils/layerFields'
import { customFrameSize, followsWeave, FRAME_SHAPE_IDS, frameAllows, frameGeometry, frameLayoutOf, frameShapeOf, frameSizeMm, isFrameShape, mayHold, rowOrderOf, sizeSettingOf, techniqueChoicesOf, techniquesOf, type FrameSettings, type FrameShapeId } from './frameShape'
import { layoutNeighbors, type FrameLayout, type LayoutPosition } from './frameLayout'
import { beadCell, cellCenter, TECHNIQUES } from './weave'
import type { Weave } from './weave'

/** A bare Frame of `rows` by `columns` positions in a Weave, with no Frame shape stored. */
const sheet = (rows: number, columns: number, weave: Weave = { technique: 'loom' }) => ({ rows, columns, ...weave })

describe('the Frame shape (spec 0590, ticket 0591, ADR 0079)', () => {
  it('reads a Frame with no shape as a Frame, woven in any Technique', () => {
    expect(frameShapeOf({})).toBeUndefined()
    expect(techniquesOf({})).toEqual(TECHNIQUES)
    expect(techniquesOf(undefined)).toEqual(TECHNIQUES)
  })

  it('gives a Custom frame every Frame action but Remove row/column, woven in its shape\'s Techniques (ticket 0669)', () => {
    expect(techniquesOf({ shape: 'triangle' })).toEqual(['peyote'])
    expect(techniquesOf({ shape: 'fringeEarring' })).toEqual(['brick', 'loom'])
    const star = bareProject({ technique: 'peyote', frame: { row: 0, column: 0, rows: 9, columns: 9, technique: 'peyote', beads: {}, shape: 'star' } })
    for (const action of ['resize', 'from-selection', 'rotate', 'technique', 'select'] as const) expect(frameAllows(star, action, frameIdIn(star))).toBe(true)
    expect(frameAllows(star, 'remove-line', frameIdIn(star))).toBe(false)
    expect(frameAllows(undefined, 'remove-line', FRAME_ID)).toBe(true)
  })

  it('offers a Fringe earring no peyote, but keeps it on one saved in it until it is switched (ticket 1511)', () => {
    expect(techniqueChoicesOf({ shape: 'fringeEarring', technique: 'brick' })).toEqual(['loom', 'brick'])
    expect(techniqueChoicesOf({ shape: 'fringeEarring', technique: 'peyote' })).toEqual(TECHNIQUES)
    expect(mayHold({ shape: 'fringeEarring' }, 'peyote')).toBe(true)
    expect(mayHold({ shape: 'triangle' }, 'brick')).toBe(false)
  })

  it('leaves every other Frame\'s choice as it was (ticket 1511)', () => {
    for (const shape of [undefined, ...FRAME_SHAPE_IDS.filter((each) => each !== 'fringeEarring')]) expect(techniqueChoicesOf({ shape, technique: 'peyote' })).toEqual(TECHNIQUES)
  })

  it('knows no "rectangular" shape: a Frame without one is just a Frame (ticket 0668)', () => {
    expect(isFrameShape('rectangular')).toBe(false)
  })

  it('lays a round shape and a Kite by their size and Bead alone, the same at every Drop; a Fringe earring\'s top by its Drop (ticket 0872)', () => {
    const atDrop = (shape: (typeof FRAME_SHAPE_IDS)[number], drop: number) =>
      JSON.stringify(frameLayoutOf({ shape, technique: 'peyote', techniqueSettings: { peyoteDrop: drop } }))
    for (const shape of FRAME_SHAPE_IDS) {
      const same = [2, 3].every((drop) => atDrop(shape, drop) === atDrop(shape, 1))
      expect(same, shape).toBe(!followsWeave({ shape }))
    }
    expect(FRAME_SHAPE_IDS.filter((shape) => followsWeave({ shape }))).toEqual(['fringeEarring'])
    expect(followsWeave({})).toBe(true)
  })
})

describe('a round shape packed by its layer\'s Bead (ticket 0723)', () => {
  const delica = findBead('miyuki/delica/11-0')!
  const round = findBead('toho/round/11-0')!
  const settings = { rounds: 6 }

  it('draws each bead one width across and the Bead\'s depth deep, turned to its panel, its rectangle covering the layout a bead to a cell', () => {
    for (const bead of [delica, round]) {
      const cell = beadCell(bead, 'peyote')!
      const size = customFrameSize('warpedSquare', settings, undefined, { technique: 'peyote' }, cell)
      const geometry = frameGeometry({ shape: 'warpedSquare', settings, ...size, technique: 'peyote', cell })
      const place = geometry.place({ row: 5, column: 3 })!
      expect(place.box.width).toBeCloseTo(1, 9)
      expect(place.box.height).toBeCloseTo(bead.heightMm / (bead.widthMm + (bead.widthCorrectionMm ?? 0)), 9)
      expect(place.angle).toBeCloseTo(0, 9)
    }
  })

  it('packs by a Delica 11/0 where the Bead is unknown, and by a Cube\'s square cell in a Cube', () => {
    expect(frameLayoutOf({ shape: 'triangle', settings })!.beadDepth).toBe(1.6 / 1.3)
    expect(frameLayoutOf({ shape: 'triangle', settings, cell: { aspect: 1, roundness: 0 } })!.beadDepth).toBe(1)
  })

  it('takes a footprint that covers its layout in the Bead\'s cells, and an Estimated size that follows it: a deeper Bead stands taller', () => {
    const [squat, tall] = [delica, round].map((bead) => {
      const cell = beadCell(bead, 'peyote')!
      const layout = frameLayoutOf({ shape: 'warpedSquare', settings, cell })!
      const extent = frameGeometry({ shape: 'warpedSquare', settings, ...customFrameSize('warpedSquare', settings, undefined, { technique: 'peyote' }, cell), technique: 'peyote', cell }).extent()!
      expect(extent.width).toBeGreaterThanOrEqual(layout.width)
      expect(extent.height).toBeGreaterThanOrEqual(layout.height)
      // No more than a column, and a row of the Bead's cells, to spare.
      expect(extent.width - layout.width).toBeLessThan(1.5)
      expect(extent.height - layout.height).toBeLessThan(cell.aspect)
      return layout
    })
    expect(tall!.height).toBeGreaterThan(squat!.height)
    // In bead widths: a Round 11/0 is 1.65 mm along the thread and 2.2 across, a Delica 1.3 and 1.6.
    const widths = (bead: typeof delica) => frameSizeMm({ shape: 'warpedSquare', settings, rows: 1, columns: 1, technique: 'peyote' }, bead).heightMm / (bead.widthMm + (bead.widthCorrectionMm ?? 0))
    expect(widths(round)).toBeCloseTo(tall!.height, 9)
    expect(widths(delica)).toBeCloseTo(squat!.height, 9)
  })
})

describe('the Row order of a Frame without a shape', () => {
  it('weaves a brick stitch Drop of N as N rows a pass from the last row, the stagger\'s blocks whole', () => {
    const brick = sheet(5, 3, { technique: 'brick', techniqueSettings: { brickDrop: 2 } })
    // The lone last row first, then rows 3 and 2, then 1 and 0.
    const up = rowOrderOf(brick)
    expect(up.count).toBe(3)
    expect(up.positionsOf(0).map(({ row }) => row)).toEqual([4, 4, 4])
    // Picked up backwards, so the far row comes first in the list.
    expect(up.positionsOf(1).map(({ row }) => row)).toEqual([2, 2, 2, 3, 3, 3])
    expect(up.passAt({ row: 0, column: 0 })).toBe(2)
    expect(up.lineOf(1)).toBe(3)
  })

  it('weaves peyote on from the edge it starts at, never back: each pass lies past the one before, whatever the Drop (ticket 1154)', () => {
    for (const peyoteDrop of [1, 2, 3]) {
      const weave: Weave = { technique: 'peyote', techniqueSettings: { peyoteDrop } }
      const order = rowOrderOf(sheet(5, 7, weave))
      // How far down each bead of a pass sits, in beads: the shifted columns' half a bead lower.
      const levels = (pass: number) => [...new Set(order.positionsOf(pass).map((position) => cellCenter(weave, position, 2, 2).y / 2))]
      const passes = Array.from({ length: order.count }, (_pass, pass) => levels(pass))
      // The first pass strings the two levels of the first line; every later one adds one level of beads.
      expect(passes.map((pass) => pass.length), `drop ${peyoteDrop}`).toEqual([2, ...Array.from({ length: order.count - 1 }, () => 1)])
      // 7 wide is woven from the last row at a Drop of 2, from the first at 1 and 3 (ticket 1488).
      const on = passes.slice(1).map(([level]) => level!)
      const start = peyoteDrop === 2 ? Math.min(...passes[0]!) : Math.max(...passes[0]!)
      expect([start, ...on], `drop ${peyoteDrop}`).toEqual([start, ...on].sort((a, b) => (peyoteDrop === 2 ? b - a : a - b)))
      expect(new Set(on).size).toBe(on.length)
    }
  })

  // Row 3 has the extra stitch, so it starts over an edge bead of the first string (ticket 1488).
  it.each<[number, number, number, boolean, number[], number[]]>([
    [7, 1, 0, false, [0, 2, 4, 6], [1, 3, 5]],
    [7, 1, 1, true, [0, 2, 4, 6], [1, 3, 5]],
    [8, 1, 0, true, [1, 3, 5, 7], [0, 2, 4, 6]],
    [8, 1, 1, true, [0, 2, 4, 6], [1, 3, 5, 7]],
    [6, 2, 0, false, [0, 1, 4, 5], [2, 3]],
    [6, 2, 2, true, [0, 1, 4, 5], [2, 3]],
  ])('weaves peyote %i wide at a Drop of %i, its stagger starting at %i, from the last row: %s', (columns, peyoteDrop, staggerStart, fromLast, third, fourth) => {
    const order = rowOrderOf(sheet(39, columns, { technique: 'peyote', techniqueSettings: { peyoteDrop }, staggerStart }))
    const [first, next] = fromLast ? [38, 37] : [0, 1]
    expect(order.count).toBe(77)
    // Listed as picked up: each pass back the other way, the first from the Frame's last column where only that lets row 3
    // start over its end.
    const backward = third.includes(0) && !third.includes(columns - 1)
    const picked = (row: number, along: number[], back: boolean) => (back ? [...along].reverse() : along).map((column) => ({ row, column }))
    expect(order.positionsOf(0)).toEqual(picked(first, Array.from({ length: columns }, (_, column) => column), backward))
    expect(order.positionsOf(1)).toEqual(picked(next, third, !backward))
    expect(order.positionsOf(2)).toEqual(picked(next, fourth, backward))
  })

  it('has no pass past the last or before the first', () => {
    const order = rowOrderOf(sheet(3, 2))
    expect(order.positionsOf(3)).toEqual([])
    expect(order.positionsOf(-1)).toEqual([])
  })
})

/** A Custom frame of a Frame shape and size as Row progress reads it: its rectangle does not matter to its Row order. */
const custom = (shape: 'triangle' | 'warpedSquare' | 'kite' | 'star' | 'kaleidocycle', size: number) => {
  const name = shape === 'kite' ? 'rows' : shape === 'triangle' || shape === 'warpedSquare' ? 'rounds' : 'partSize'
  return { shape, settings: { [name]: size }, rows: 1, columns: 1, technique: 'peyote' as const }
}

describe('the Row order of a Custom frame (ticket 0594)', () => {
  it('steps a Triangle round by round from the centre, each round round the shape', () => {
    const order = rowOrderOf(custom('triangle', 4))
    expect(order.count).toBe(4)
    // From the corner pair: the last side's last bead, then round the shape from the first side's first.
    expect(order.positionsOf(1)).toEqual([5, 0, 1, 2, 3, 4].map((column) => ({ row: 1, column })))
    expect(order.passAt({ row: 2, column: 5 })).toBe(2)
    expect(order.lineOf(0)).toBeUndefined()
    expect(order.stepOf?.(3)).toEqual({ kind: 'round', number: 4 })
  })

  it('steps a Kite row by row from its point, back and forth across its spine pair (ticket 0874)', () => {
    const order = rowOrderOf(custom('kite', 21))
    expect(order.count).toBe(21)
    // The left wing's places are even and run in to the spine, the right wing's odd and run out; row 6 runs back.
    expect(order.positionsOf(4).map(({ column }) => column)).toEqual([4, 2, 0, 1, 3, 5])
    expect(order.positionsOf(5).map(({ column }) => column)).toEqual([5, 3, 1, 0, 2, 4])
    expect(order.stepOf?.(4)).toEqual({ kind: 'row', number: 5 })
    expect([0, 1, 4, 5].map((pass) => order.spineOf?.(pass))).toEqual([
      { from: 'left', pair: 0 },
      { from: 'right', pair: 0 },
      { from: 'left', pair: 2 },
      { from: 'right', pair: 2 },
    ])
    expect(order.passAt({ row: 20, column: 21 })).toBe(20)
  })

  it('steps a Star square by square, rounds 1 to R, then zips them 1–2, 2–3, 3–4, 4–5 and closes 5–1 (ticket 0875)', () => {
    const order = rowOrderOf(custom('star', 3))
    expect(order.count).toBe(5 * 3 + 5)
    expect(order.stepOf?.(7)).toEqual({ kind: 'round', number: 2, part: 3 })
    // Square 3's round 2 on the face: two beads in arm 3's half out from the centre, two in arm 4's back in.
    expect(order.positionsOf(7)).toEqual([8, 9, 10, 11].map((column) => ({ row: 1, column })))
    expect(order.passAt({ row: 1, column: 8 })).toBe(7)
    // Its whole round, front and back: each face bead read on both, from the corner pair at the centre front.
    expect(order.wordsOf?.(7)).toEqual([11, 8, 9, 9, 8, 11, 10, 10].map((column) => ({ row: 1, column })))
    // Its partial last round: arm 3's ridge out on the front and in on the back, the tip bead once.
    expect(order.wordsOf?.(8)).toEqual([12, 13, 14, 13, 12].map((column) => ({ row: 2, column })))
    expect([15, 16, 17, 18, 19].map((pass) => order.stepOf?.(pass))).toEqual([
      ...[[1, 2], [2, 3], [3, 4], [4, 5]].map((parts) => ({ kind: 'join', step: 'zip', parts })),
      { kind: 'join', step: 'close', parts: [5, 1] },
    ])
    // Squares 1 and 2 are zipped along arm 2's ridge: square 2's ridge row and square 1's round beside it.
    expect(order.positionsOf(15)).toEqual([...[6, 7, 8].map((column) => ({ row: 2, column })), ...[2, 3].map((column) => ({ row: 1, column }))])
    expect(order.wordsOf?.(15)).toBeUndefined()
  })

  it('ends a Kaleidocycle with the Kali Primer\'s joins: each triangle\'s Strip and Tetra, the Mirror pairs, then the ring (ticket 0877)', () => {
    const order = rowOrderOf(custom('kaleidocycle', 3))
    // As many joins as before (ticket 0876), so a saved place stays on the same step.
    expect(order.count).toBe(6 * 3 + 6 + 3 + 3)
    expect(Array.from({ length: 12 }, (_unused, join) => order.stepOf?.(18 + join))).toEqual([
      ...[1, 2, 3, 4, 5, 6].map((part) => ({ kind: 'join', step: 'tetra', parts: [part] })),
      ...[[1, 2], [3, 4], [5, 6]].map((parts) => ({ kind: 'join', step: 'pair', parts })),
      // The ring is joined on Hinges of triangles not on this face: each join names the two Mirror pairs it joins.
      ...[[1, 2, 3, 4], [3, 4, 5, 6], [5, 6, 1, 2]].map((parts) => ({ kind: 'join', step: 'ring', parts })),
    ])
    // A triangle's Strip and Tetra, and the ring, are made on triangles off this face: they show no edge here.
    for (const join of [18, 23, 27, 28, 29]) expect(order.positionsOf(join)).toEqual([])
    // A Mirror pair is laced on the gap between its two triangles: both their edges there.
    expect(order.positionsOf(24).length).toBeGreaterThan(0)
  })

  describe('a round starts with its corner pair and reads side by side (ticket 0873)', () => {
    /** Each round's beads as the layout names them, in Row progress's order. */
    const roundsOf = (shape: 'triangle' | 'warpedSquare' | 'star' | 'kaleidocycle', size: number, rounds: number) => {
      const sheet = custom(shape, size)
      const layout = frameLayoutOf(sheet)!
      const order = rowOrderOf(sheet)
      const named = (position: { row: number; column: number }) => layout.positions.find(({ row, column }) => row === position.row && column === position.column)!
      return { layout, order, rounds: Array.from({ length: rounds }, (_unused, pass) => order.positionsOf(pass).map(named)) }
    }
    const touch = (layout: FrameLayout, a: LayoutPosition, b: LayoutPosition) => layoutNeighbors(layout, a).some(({ row, column }) => row === b.row && column === b.column)

    for (const [shape, corners] of [['warpedSquare', 4], ['triangle', 3]] as const) {
      it(`steps a ${shape} of 3 rounds as ${corners}, ${2 * corners} and ${3 * corners} beads, rounds 2 and 3 led by one corner pair across a Seam`, () => {
        const { layout, rounds } = roundsOf(shape, 3, 3)
        expect(rounds.map((round) => round.length)).toEqual([corners, 2 * corners, 3 * corners])
        for (const round of rounds.slice(1)) {
          const [first, second] = round
          expect(first!.panel).not.toBe(second!.panel)
          expect(touch(layout, first!, second!)).toBe(true)
        }
      })
    }

    it('starts every round at the same corner, the Seam into the first side', () => {
      const { rounds } = roundsOf('warpedSquare', 5, 5)
      // Each round's first bead is its last side's, the next its first side's.
      expect(rounds.map(([first, second]) => [first!.panel, second?.panel])).toEqual([[3, 0], [3, 0], [3, 0], [3, 0], [3, 0]])
    })

    it('ends a round on the last single of the last side, or the second bead of the last pair in round 2, never half its first pair', () => {
      const { rounds } = roundsOf('warpedSquare', 4, 4)
      const last = (round: LayoutPosition[]) => round[round.length - 1]!
      // Round 2's last bead is the last side's first: the second of the pair it shares with the side before.
      expect([last(rounds[1]!).panel, last(rounds[1]!).column]).toEqual([3, 6])
      // Round 4's is the last side's third bead of four: its last single, its fourth the first of the round's first pair.
      expect([last(rounds[3]!).panel, last(rounds[3]!).column]).toEqual([3, 14])
      expect(rounds[3]![0]!.column).toBe(15)
    })

    it('gives a round its sides, each a corner pair and its singles, and a ring none', () => {
      const { order } = roundsOf('triangle', 4, 4)
      expect(order.sidesOf?.(0)).toBeUndefined()
      expect(order.sidesOf?.(1)).toEqual([0, 1, 2].map(() => ({ corner: 2, singles: 0 })))
      expect(order.sidesOf?.(3)).toEqual([0, 1, 2].map(() => ({ corner: 2, singles: 2 })))
    })

    it('reads each Kaleidocycle triangle and Star square the same way, a Kite\'s rows and its joins with no sides', () => {
      const kaleidocycle = roundsOf('kaleidocycle', 3, 6)
      // The second triangle's third round: led by its own corner pair, three sides of a pair and a single.
      expect(kaleidocycle.order.stepOf?.(5)).toEqual({ kind: 'round', number: 3, part: 2 })
      expect(kaleidocycle.order.sidesOf?.(5)).toEqual([0, 1, 2].map(() => ({ corner: 2, singles: 1 })))
      const [first, second] = kaleidocycle.rounds[5]!
      expect(first!.panel).not.toBe(second!.panel)
      expect(touch(kaleidocycle.layout, first!, second!)).toBe(true)
      const star = rowOrderOf(custom('star', 4))
      // A Star square's round goes round its front and back; its partial last round has a single bead at each corner.
      expect(star.sidesOf?.(0)).toBeUndefined()
      expect(star.sidesOf?.(2)).toEqual([0, 1, 2, 3].map(() => ({ corner: 2, singles: 1 })))
      expect(star.sidesOf?.(3)).toEqual([{ corner: 1, singles: 2 }, { corner: 1, singles: 2 }, { corner: 1, singles: 0 }])
      expect(kaleidocycle.order.sidesOf?.(18)).toBeUndefined()
      const kite = rowOrderOf(custom('kite', 21))
      expect(kite.sidesOf?.(4)).toBeUndefined()
    })
  })

  it('steps a Fringe earring through its top from the base row up, then strand by strand from the first (ticket 0597)', () => {
    const earring = { shape: 'fringeEarring' as const, settings: { topWidth: 4, topRows: 3, fringeStyle: 'straight' as const, fringeLength: 5 }, rows: 1, columns: 1, technique: 'brick' as const }
    const order = rowOrderOf(earring)
    expect(order.count).toBe(3 + 4)
    expect(order.stepOf?.(0)).toEqual({ kind: 'row', number: 1 })
    expect(order.positionsOf(0)).toEqual([0, 1, 2, 3].map((column) => ({ row: 0, column })))
    expect(order.positionsOf(2)).toEqual([0, 1].map((column) => ({ row: 2, column })))
    expect(order.stepOf?.(3)).toEqual({ kind: 'strand', number: 1 })
    // A strand is strung from the top down.
    expect(order.positionsOf(4)).toEqual([0, 1, 2, 3, 4].map((bead) => ({ row: 1000 + bead, column: 1 })))
    expect(order.passAt({ row: 1003, column: 3 })).toBe(6)
    // Turned upside down by Rotate Frame, a strand is still strung from the top.
    expect(rowOrderOf({ ...earring, quarterTurns: 2 }).positionsOf(4)).toEqual([0, 1, 2, 3, 4].map((bead) => ({ row: 1000 + bead, column: 1 })))
  })

  it('steps a Fringe earring\'s point from its base row up (ticket 0814)', () => {
    const earring = { shape: 'fringeEarring' as const, settings: { topWidth: 3, topRows: 3 + 2, fringeStyle: 'straight' as const, fringeLength: 2 }, rows: 1, columns: 1, technique: 'brick' as const }
    const order = rowOrderOf(earring)
    // Top rows past the point of 3 rows are cut to it: no body is stepped before it.
    expect(order.count).toBe(3 + 3)
    expect([0, 1].map((pass) => order.stepOf?.(pass))).toEqual([1, 2].map((number) => ({ kind: 'row', number })))
    expect([0, 1].map((pass) => order.positionsOf(pass).length)).toEqual([3, 2])
    expect(order.positionsOf(0)).toEqual([0, 1, 2].map((column) => ({ row: 0, column })))
  })

  it('weaves a Fringe earring\'s peyote top as a peyote Frame: its first line in one pass, each later one in two, its higher columns then its lower (ticket 0814)', () => {
    const earring = { shape: 'fringeEarring' as const, settings: { topWidth: 5, topRows: 3, fringeStyle: 'straight' as const, fringeLength: 1 }, rows: 1, columns: 1, technique: 'peyote' as const }
    const order = rowOrderOf(earring)
    // The point's three lines, the first in one pass, each later one in two, then five strands: no body line comes before it.
    expect(order.count).toBe(4 + 5)
    expect(order.positionsOf(0)).toEqual([0, 1, 2, 3, 4].map((column) => ({ row: 0, column })))
    // The middle column sits higher than the two beside it, so its bead is the first pass of a line.
    expect(order.positionsOf(1)).toEqual([{ row: 1, column: 2 }])
    expect(order.positionsOf(2)).toEqual([1, 3].map((column) => ({ row: 1, column })))
    expect(order.positionsOf(3)).toEqual([{ row: 2, column: 2 }])
    expect([0, 1, 2, 3].map((pass) => order.stepOf?.(pass))).toEqual([1, 2, 3, 4].map((number) => ({ kind: 'row', number })))
  })

  it('weaves a brick stitch top\'s block of Drop rows in one pass, the last block short where the rows run out (ticket 1438)', () => {
    const top = (brickDrop: number, settings: FrameSettings) => {
      const order = rowOrderOf({ shape: 'fringeEarring', settings: { topWidth: 5, fringeStyle: 'straight', fringeLength: 4, ...settings }, rows: 1, columns: 1, technique: 'brick', techniqueSettings: { brickDrop } })
      const passes = Array.from({ length: order.count }, (_unused, pass) => ({ step: order.stepOf!(pass)!, beads: order.positionsOf(pass) }))
      // Every pass finds its own beads again, and no bead is woven twice.
      expect(passes.every(({ beads }, pass) => beads.every((bead) => order.passAt(bead) === pass))).toBe(true)
      expect(new Set(passes.flatMap(({ beads }) => beads.map(({ row, column }) => `${row}:${column}`))).size).toBe(passes.flatMap(({ beads }) => beads).length)
      const rows = passes.filter(({ step }) => step.kind === 'row')
      // Numbered row by row, a block naming the rows it weaves together (ticket 1508).
      let before = 0
      expect(rows.map(({ step }) => step)).toEqual(rows.map(({ beads }) => {
        const held = new Set(beads.map(({ row }) => row)).size
        const number = before + 1
        before += held
        return { kind: 'row', number, ...(held > 1 ? { last: before } : {}) }
      }))
      // A strand is one pass still, whatever its length.
      expect(passes.slice(rows.length).every(({ step, beads }) => step.kind === 'strand' && new Set(beads.map(({ column }) => column)).size === 1)).toBe(true)
      return rows.map(({ beads }) => [...new Set(beads.map(({ row }) => row))])
    }
    expect(top(2, { topRows: 7 })).toEqual([[0, 1], [2, 3], [4, 5], [6]])
    expect(top(3, { topRows: 11 })).toEqual([[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10]])
    expect(top(1, { topRows: 3 })).toEqual([[0], [1], [2]])
    // Up to the point first, then down from the widest row: neither half's block runs into the other's.
    expect(top(2, { topRows: 5, topShape: 'arrowhead', lowerRows: 3 })).toEqual([[0, 1], [2, 3], [4], [500, 501], [502]])
    expect(top(3, { topRows: 4, topShape: 'diamond', topWidth: 3 })).toEqual([[0, 1, 2], [3], [500, 501, 502], [503, 504, 505]])
    expect(top(2, { topRows: 3, topShape: 'longDiamond', topWidth: 3, bodyRows: 4 })).toEqual([[-1000, -999], [-998, -997], [0, 1], [2], [500, 501], [502, 503]])
  })

  it('finishes no position it does not have', () => {
    expect(rowOrderOf(custom('triangle', 2)).passAt({ row: 5, column: 0 })).toBe(Number.POSITIVE_INFINITY)
  })
})

/** A Frame shape's golden layouts (ADR 0078, ticket 0632): settings, the Bead depth a round shape packs by (ticket
 * 0723: a Delica 11/0's), and each position as round, place, panel, centre x and y and angle, written once from the
 * layout builder and never regenerated by it. */
interface Golden {
  layouts: { settings: FrameSettings; depth?: number; weave?: Weave; positions: [number, number, number, number, number, number][] }[]
}

/** Where a shape's golden layouts are kept, read from disk on each run (a module cache would keep a removed one). */
const goldenFile = (shape: string) => new URL(`./fixtures/layouts/${shape}.json`, import.meta.url)

/** How far a bead may lie from its golden place, in bead widths, as the files keep six decimals: none moves. */
const UNMOVED = 1e-5

describe('every Frame shape\'s golden layout (ADR 0078, ticket 0632)', () => {
  it('has a golden layout for every Frame shape: a Project saves its beads by layout position', () => {
    expect(FRAME_SHAPE_IDS.filter((shape) => !existsSync(goldenFile(shape)))).toEqual([])
  })

  it.each(FRAME_SHAPE_IDS)('builds %s where its golden layout has every position', (shape) => {
    const close = (a: number, b: number) => Math.abs(a - b) < UNMOVED
    const golden = JSON.parse(readFileSync(goldenFile(shape), 'utf8')) as Golden
    for (const { settings, depth = 1, weave, positions } of golden.layouts) {
      const built = frameShapeOf({ shape })!.layout(settings, depth, weave ?? { technique: frameShapeOf({ shape })!.techniques[0] }).positions
      const moved = positions.flatMap(([row, column, panel, x, y, angle], index) => {
        const bead = built[index]
        const same = bead && bead.row === row && bead.column === column && bead.panel === panel && close(bead.x, x) && close(bead.y, y) && close(bead.angle, angle)
        return same ? [] : [`${JSON.stringify(settings)} ${row}.${column}`]
      })
      expect(moved).toEqual([])
      expect(built).toHaveLength(positions.length)
    }
  })
})

describe('how big a Custom frame goes (ticket 1347)', () => {
  const beads = (shape: FrameShapeId, size: number) => frameLayoutOf({ shape, settings: { [sizeSettingOf({ shape })!.id]: size } })!.positions.length

  it.each(['triangle', 'warpedSquare', 'star', 'kaleidocycle', 'kite'] as const)('sizes a %s up to the most that keeps within 30,000 beads', (shape) => {
    const { max } = sizeSettingOf({ shape })!
    expect(beads(shape, max)).toBeGreaterThan(29_000)
    expect(beads(shape, max)).toBeLessThanOrEqual(30_000)
  })
})


describe('a Fringe earring\'s Estimated size (ticket 1371)', () => {
  it('leaves out the space drawn for the strand ruler, turned or not', () => {
    const bead = findBead('toho/round/11-0')!
    const earring = { shape: 'fringeEarring' as const, technique: 'brick' as const, settings: { topWidth: 6, topRows: 6, fringeLength: 9, fringeStyle: 'straight' as const }, rows: 17, columns: 7 }
    const layout = frameLayoutOf(earring)!
    const upright = frameSizeMm(earring, bead)
    const turned = frameSizeMm({ ...earring, quarterTurns: 1 }, bead)
    // 6 rows of top and 9 beads of strand, and no drawn bead between them.
    expect(upright.heightMm / upright.widthMm).toBeLessThan(layout.height / layout.width)
    expect(turned.widthMm).toBeCloseTo(upright.heightMm)
    expect(turned.heightMm).toBeCloseTo(upright.widthMm)
  })

  it.each(['brick', 'loom'] as const)('is a %s Long diamond\'s two points, its Body rows and its middle strand down (ticket 1435)', (technique) => {
    const bead = findBead('miyuki/delica/11-0')!
    const settings = { topWidth: 9, topRows: technique === 'brick' ? 9 : 5, bodyRows: 6, topShape: 'longDiamond', fringeStyle: 'tail', fringeLength: 57, tailLength: 10 } as const
    const { heightMm } = frameSizeMm({ shape: 'fringeEarring', technique, settings, rows: 1, columns: 1 }, bead)
    const beads = 2 * settings.topRows - 1 + settings.bodyRows + settings.fringeLength
    expect(Math.abs(heightMm - beads * (technique === 'brick' ? bead.widthMm : bead.heightMm))).toBeLessThan(bead.widthMm)
  })

  it.each(['brick', 'loom'] as const)('is a %s Arrowhead top\'s widest row across, and its rows and longest strand down (ticket 1434)', (technique) => {
    const bead = findBead('miyuki/delica/11-0')!
    const settings = { topWidth: 9, topRows: 5, lowerRows: 2, topShape: 'arrowhead', fringeStyle: 'v', fringeLength: 30, fringeStep: 2 } as const
    const { widthMm, heightMm } = frameSizeMm({ shape: 'fringeEarring', technique, settings, rows: 1, columns: 1 }, bead)
    const [across, down] = technique === 'brick' ? [bead.heightMm, bead.widthMm] : [bead.widthMm, bead.heightMm]
    expect(Math.abs(widthMm - 9 * across)).toBeLessThan(across)
    expect(Math.abs(heightMm - (5 + 2 + 30) * down)).toBeLessThan(2 * down)
  })

  it.each(['brick', 'loom'] as const)('is a %s Diamond top\'s beads as they hang when beaded, the space down its notch left out (ticket 1433)', (technique) => {
    const bead = findBead('miyuki/delica/11-0')!
    const settings = { topWidth: 9, topRows: technique === 'brick' ? 9 : 5, topShape: 'diamond', fringeStyle: 'v', fringeLength: 57, fringeStep: 2 } as const
    const { heightMm } = frameSizeMm({ shape: 'fringeEarring', technique, settings, rows: 1, columns: 1 }, bead)
    // Its middle column: the upper rows, the lower ones and the middle strand, each bead as tall as it lies.
    const beads = 2 * settings.topRows - 1 + settings.fringeLength
    expect(Math.abs(heightMm - beads * (technique === 'brick' ? bead.widthMm : bead.heightMm))).toBeLessThan(bead.widthMm)
  })
})
