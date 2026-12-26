import { frameIdIn, FRAME_ID } from '../testUtils/frameId'
import { describe, expect, it } from 'vitest'
import { createProject } from '../domain/createProject'
import { defaultPalette } from '../domain/palette'
import { withLetters } from '../domain/layerRecord'
import { changeFrame } from '../domain/changeFrame'
import { frameLayoutOf } from '../domain/frameShape'
import { paintAt } from '../testUtils/layers'
import { en } from '../i18n/en'
import { ru } from '../i18n/ru'
import { headerMaker, printText, RUN_NOTE_BEAD, type PrintedRunUnit } from './printText'
import { fillBlanks } from '../domain/fillBlanks'
import { frameOf, withCanvas, withLayer } from '../domain/layerRecord'
import { withFrameSheet } from '../domain/frameSheet'
import { rotateFrame } from '../domain/rotate'
import { withLayers } from '../testUtils/layerFields'

const at = new Date(2026, 8, 26, 14, 32)

/** A row's runs read as one line: a run `2C` (`2×` for an empty position), a unit's parts together, units a space apart. */
const asLine = (units: PrintedRunUnit[]) =>
  units.map((unit) => unit.map((part) => ('text' in part ? part.text : `${part.count}${part.letter ?? '×'}`)).join(' ').replace(/\( /g, '(').replace(/ \)/g, ')')).join(' ')
/** The key line on runs, its bead drawn where the blank is (ticket 1096). */
const runNote = fillBlanks(en.print.wordChart.runNote, { bead: RUN_NOTE_BEAD })
/** Delica 11/0's default color of the red family (ticket 1070). */
const red = defaultPalette('miyuki-delica-11-0').find((color) => color.family === 'red')!

function delicaProject(painted: number) {
  const base = createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', name: 'Logo panel', size: { width: 80, height: 60, unit: 'beads' } })
  const cells = Array.from({ length: painted }, (_, index) => ({ row: Math.floor(index / 80), column: index % 80 }))
  return paintAt(base, cells, red.hex)
}

describe('printText (tickets 162, 164)', () => {
  it('says what the pages print about the Project: technique word, size, bead, estimate, date and time', () => {
    const text = printText(delicaProject(10), en, 'en', at, undefined, frameIdIn(delicaProject(10)))

    expect(text.techniqueWord).toBe('Loom')
    expect(text.metaLine).toMatch(/^10×1 · Miyuki Delica 11\/0 · ≈ .+ mm$/)
    expect(text.exportedAt).toBe('Sep 26, 2026 · 14:32')
    expect(text.maker).toBe('')
  })

  it('gives the trimmed size, the box round the beads, and its estimate; a Schema with no beads its Frame\'s (ticket 1128)', () => {
    const frame = createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', size: { width: 30, height: 39, unit: 'beads' } })
    const cells = Array.from({ length: 30 }, (_, row) => [{ row: row + 4, column: 8 }, { row: row + 4, column: 20 }]).flat()
    const piece = createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', size: { width: 13, height: 30, unit: 'beads' } })
    const whole = paintAt(piece, Array.from({ length: 30 }, (_, row) => [{ row, column: 0 }, { row, column: 12 }]).flat(), red.hex)

    expect(printText(paintAt(frame, cells, red.hex), en, 'en', at, undefined, frameIdIn(frame)).metaLine).toBe(printText(whole, en, 'en', at, undefined, frameIdIn(whole)).metaLine)
    expect(printText(whole, en, 'en', at, undefined, frameIdIn(whole)).metaLine).toMatch(/^13×30 · /)
    expect(printText(paintAt(withLayers(frame, { orientation: 90 }), cells, red.hex), en, 'en', at, undefined, frameIdIn(paintAt(withLayers(frame, { orientation: 90 }), cells, red.hex))).metaLine).toMatch(/^30×13 · /)
    expect(printText(frame, en, 'en', at, undefined, frameIdIn(frame)).metaLine).toMatch(/^30×39 · /)
  })

  it('writes Beads needed in beads and grams, the Total from the total count, with the note', () => {
    const text = printText(delicaProject(4800), en, 'en', at, undefined, frameIdIn(delicaProject(4800)))

    expect(text.colors).toEqual([{ hex: red.hex, name: `Red · ${red.code}`, nameAlone: 'Red', code: red.code, beads: '4 800', grams: '24.0 g', letter: 'C' }])
    expect(text.totalBeads).toBe('4 800 beads')
    expect(text.totalGrams).toBe('24.0 g')
    expect(text.gramsNote).toBe('≈ 200 Delica 11/0 a gram, rounded up. Buy about 10% more for spares.')
  })

  it('names the chart cross "empty" for the key of page 1 only when the Schema has empty positions and Empty grid is on (tickets 0963, 1140)', () => {
    expect(printText(delicaProject(4799), en, 'en', at, { emptyGrid: true }, frameIdIn(delicaProject(4799))).empty).toBe('empty')
    expect(printText(delicaProject(4800), en, 'en', at, { emptyGrid: true }, frameIdIn(delicaProject(4800))).empty).toBeUndefined()
    expect(printText(delicaProject(4799), en, 'en', at, undefined, frameIdIn(delicaProject(4799))).empty).toBeUndefined()
    expect(printText(delicaProject(4799), en, 'en', at, { emptyGrid: false }, frameIdIn(delicaProject(4799))).empty).toBeUndefined()
  })

  it('names the Bead for Beads needed\'s heading, and none for an unknown Bead (ticket 1096)', () => {
    expect(printText(delicaProject(10), en, 'en', at, undefined, frameIdIn(delicaProject(10))).beadName).toBe('Miyuki Delica 11/0')
    expect(printText(withLayers(delicaProject(10), { beadId: 'a-bead-this-device-never-had', bead: undefined }), en, 'en', at, undefined, frameIdIn(withLayers(delicaProject(10), { beadId: 'a-bead-this-device-never-had', bead: undefined }))).beadName).toBeUndefined()
  })

  it('words the facts and the color count page 1 prints (ticket 580)', () => {
    const text = printText(delicaProject(10), en, 'en', at, undefined, frameIdIn(delicaProject(10)))

    expect(text).not.toHaveProperty('shape')
    expect(text.colorsCount).toBe('1 color')
  })

  it('shows no grams and no note for a Bead with no weight', () => {
    const text = printText(withLayers(delicaProject(10), { beadId: 'a-bead-this-device-never-had', bead: undefined }), en, 'en', at, undefined, frameIdIn(withLayers(delicaProject(10), { beadId: 'a-bead-this-device-never-had', bead: undefined })))

    expect(text.colors[0]!.grams).toBeUndefined()
    expect(text.totalGrams).toBeUndefined()
    expect(text.gramsNote).toBeUndefined()
    expect(text.metaLine).toBe('10×1 · Unknown bead')
  })

  it('speaks Russian: the date, the plural, the decimal comma', () => {
    const text = printText(delicaProject(761), ru, 'ru', at, undefined, frameIdIn(delicaProject(761)))

    expect(text.exportedAt).toBe('26 сент. 2026 г. · 14:32')
    expect(text.totalBeads).toBe('761 бисеринка')
    expect(text.totalGrams).toBe('3,9 г')
    expect(text.techniqueWord).toBe(ru.techniques.loom)
  })

  it('cuts a long maker name in the header, never a short one', () => {
    expect(headerMaker('Maria')).toBe('Maria')
    expect(headerMaker('x'.repeat(40))).toHaveLength(32)
    expect(headerMaker('x'.repeat(40)).endsWith('…')).toBe(true)
  })

  it("prints the Project's own maker's name (ADR 0060)", () => {
    const project = { ...delicaProject(10), makerName: 'Bead Master' }
    const text = printText(project, en, 'en', at, undefined, frameIdIn(project))

    expect(text.maker).toBe('Bead Master')
  })

  it("titles the export with the Frame's name, else the Project's (ticket 0720)", () => {
    const framed = withLayer(delicaProject(10), FRAME_ID, { name: 'Rose' })

    expect(printText(framed, en, 'en', at, undefined, frameIdIn(framed)).name).toBe('Rose')
    expect(printText(delicaProject(10), en, 'en', at, undefined, frameIdIn(delicaProject(10))).name).toBe('Logo panel')
    expect(printText(withLayer(delicaProject(10), FRAME_ID, { name: '  ' }), en, 'en', at, undefined, frameIdIn(withLayer(delicaProject(10), FRAME_ID, { name: '  ' }))).name).toBe('Logo panel')
  })

  it('prints no name when the Project has none (ADR 0060)', () => {
    const text = printText(delicaProject(10), en, 'en', at, undefined, frameIdIn(delicaProject(10)))

    expect(text.maker).toBe('')
  })
})

describe('printText with Letters (ticket 0573)', () => {
  it('gives each color of Beads needed its Swatch letter, Letters on or off: every printed chart is lettered (ticket 0916)', () => {
    const project = delicaProject(10)
    const letter = [project.paletteLetters![red.hex]]
    expect(printText(withLetters(project, FRAME_ID, false), en, 'en', at, undefined, frameIdIn(project)).colors.map((color) => color.letter)).toEqual(letter)
    expect(printText(withLetters(project, FRAME_ID, true), en, 'en', at, undefined, frameIdIn(project)).colors.map((color) => color.letter)).toEqual(letter)
  })
})

const WORD_CHART = { wordChart: true }

describe('printText Word chart (ticket 0574)', () => {
  const letters = (project: ReturnType<typeof delicaProject>) => withLetters({ ...project, paletteLetters: { [red.hex]: 'C' } }, FRAME_ID, true)

  it('writes the rows as words with the range, the notes and the runs', () => {
    const base = createProject({ technique: 'brick', beadId: 'miyuki-delica-11-0', size: { width: 3, height: 2, unit: 'beads' } })
    const painted = paintAt(withLayers(base, { rowProgress: 0 }), [{ row: 0, column: 0 }, { row: 1, column: 2 }], red.hex)
    const chart = printText(letters(painted), en, 'en', at, WORD_CHART, frameIdIn(painted)).wordChart!

    expect(chart.title).toBe('Word chart')
    expect(chart.notes).toEqual(['Row 1 is at the bottom of the picture.', en.print.wordChart.sides, runNote])
    expect(chart.rows).toEqual([
      { label: '1', first: 1, last: 1, marker: 'L', runs: [[{ count: 2 }], [{ count: 1, letter: 'C' }]] },
      { label: '2', first: 2, last: 2, marker: 'R', runs: [[{ count: 2 }], [{ count: 1, letter: 'C' }]] },
    ])
  })

  it('says to start in the middle where brick stitch\'s widest row is there, and when to take the other end of the thread (ticket 1507)', () => {
    const base = createProject({ technique: 'brick', beadId: 'miyuki-delica-11-0', size: { width: 3, height: 3, unit: 'beads' } })
    const painted = paintAt(base, [{ row: 0, column: 1 }, { row: 1, column: 0 }, { row: 1, column: 2 }, { row: 2, column: 1 }], red.hex)
    const chart = printText(letters(painted), en, 'en', at, WORD_CHART, frameIdIn(painted)).wordChart!

    expect(chart.notes[0]).toBe('Start at row 1 and work to the top of the picture. Then go on from row 3 with the other end of the thread.')
    expect(chart.rows.map(({ label, marker, otherEndNote }) => ({ label, marker, otherEndNote }))).toEqual([
      { label: '1', marker: 'L' },
      { label: '2', marker: 'R' },
      { label: '3', marker: 'L', otherEndNote: 'Go on with the other end of the thread, at the first bead of row 1.' },
    ])
  })

  it('says where the first row is by the number it carries: the ruler\'s, 1 at the bottom of a 2-row Frame as brick stitch is woven (tickets 1129, 1508)', () => {
    const base = createProject({ technique: 'brick', beadId: 'miyuki-delica-11-0', size: { width: 2, height: 2, unit: 'beads' } })
    const upward = paintAt(base, [{ row: 0, column: 0 }, { row: 1, column: 1 }], red.hex)
    const chart = printText(letters(upward), en, 'en', at, WORD_CHART, frameIdIn(upward)).wordChart!

    expect(chart.notes[0]).toBe('Row 1 is at the bottom of the picture.')
    expect(chart.rows.map((row) => row.label)).toEqual(['1', '2'])
  })

  it.each([
    ['peyote', 0, 'sides'], ['peyote', 90, 'sidesDown'], ['peyote', 180, 'sides'], ['peyote', 270, 'sidesDown'],
    ['brick', 0, 'sides'], ['brick', 90, 'sidesDown'], ['brick', 270, 'sidesDown'],
    ['loom', 0, 'loomRead'], ['loom', 90, 'loomReadDown'], ['loom', 180, 'loomRead'], ['loom', 270, 'loomReadDown'],
  ] as const)('says which end a %s row starts at with the Frame at %i°, top or bottom where it lies sideways (ticket 1503)', (technique, orientation, key) => {
    const base = createProject({ technique, beadId: 'miyuki-delica-11-0', size: { width: 4, height: 2, unit: 'beads' } })
    const painted = paintAt(withLayers(base, { orientation }), [{ row: 0, column: 0 }, { row: 1, column: 3 }], red.hex)
    const { notes } = printText(letters(painted), en, 'en', at, WORD_CHART, frameIdIn(painted)).wordChart!
    const words = en.print.wordChart
    expect(notes.filter((note) => [words.sides, words.sidesDown, words.loomRead, words.loomReadDown].includes(note))).toEqual([words[key]])
  })

  it('says Rows 1&2 and the count for peyote, and translates the words but not the letters', () => {
    const base = createProject({ technique: 'peyote', beadId: 'miyuki-delica-11-0', size: { width: 4, height: 2, unit: 'beads' } })
    const chart = printText(letters(paintAt(withLayers(base, { rowProgress: 0 }), [{ row: 0, column: 0 }, { row: 0, column: 3 }], red.hex)), ru, 'ru', at, WORD_CHART, frameIdIn(letters(paintAt(withLayers(base, { rowProgress: 0 }), [{ row: 0, column: 0 }, { row: 0, column: 3 }], red.hex)))).wordChart!

    expect({ ...chart.rows[0], runs: asLine(chart.rows[0]!.runs) }).toEqual({ label: '1&2', first: 1, last: 2, marker: 'L', runs: '1C 2× 1C' })
    expect(chart.notes).toContain(ru.print.wordChart.evenCount)
    expect(chart.empty).toBe(ru.print.wordChart.empty)
  })

  it('names a Custom frame\'s round or join before its runs, and says where it starts (ticket 0594)', () => {
    const open = withFrameSheet(createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', size: { width: 4, height: 4, unit: 'beads' } })) })
    const placed = changeFrame(open, { custom: { shape: 'star', size: 2, centre: { row: 20, column: 20 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error('expected a Star')
    const painted = paintAt(placed.project, [{ row: 0, column: 0, layer: FRAME_ID }], red.hex)
    const chart = printText(letters(painted), en, 'en', at, WORD_CHART, frameIdIn(painted)).wordChart!

    expect(chart.notes).toEqual([en.print.wordChart.partsThenJoins, runNote, en.print.wordChart.pairNote])
    expect(asLine(chart.rows[0]!.runs)).toBe('Part 1, round 1: 1× 2C 1×')
    expect(chart.rows[10]).toEqual({ label: '11', first: 11, last: 11, runs: [[{ text: 'Zip 1–2' }]] })
  })

  it('writes a round side by side, each from its corner pair in brackets, a pair of two colors with both (ticket 0873)', () => {
    const open = withFrameSheet(createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', size: { width: 4, height: 4, unit: 'beads' } })) })
    const placed = changeFrame(open, { custom: { shape: 'warpedSquare', size: 3, centre: { row: 20, column: 20 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error('expected a Warped Square')
    const layout = frameLayoutOf(frameOf(placed.project)!)!
    // Round 3's first side's beads, its first pair's second bead among them.
    const cells = layout.positions.filter((position) => position.row === 2 && position.panel === 0).map((position) => ({ row: position.row, column: position.column, layer: FRAME_ID }))
    expect(cells.length).toBe(3)
    const chart = printText(letters(paintAt(placed.project, cells, red.hex)), en, 'en', at, WORD_CHART, frameIdIn(letters(paintAt(placed.project, cells, red.hex)))).wordChart!
    expect(chart.notes).toEqual([en.print.wordChart.firstCentre, runNote, en.print.wordChart.pairNote])
    expect(asLine(chart.rows[0]!.runs)).toBe('Round 1: 4×')
    expect(asLine(chart.rows[1]!.runs)).toBe('Round 2: (2×) | (2×) | (2×) | (2×)')
    // A side's mark keeps to the side it ends; a pair of two colors is never split between lines.
    expect(asLine(chart.rows[2]!.runs)).toBe('Round 3: (1× 1C) 1C | (1C 1×) 1× | (2×) 1× | (2×) 1×')
    // A pair stays in its brackets, and a side's bar with the run it ends: a row wraps only between them.
    expect(chart.rows[2]!.runs.slice(1, 3)).toEqual([[{ text: '(' }, { count: 1 }, { count: 1, letter: 'C' }, { text: ')' }], [{ count: 1, letter: 'C' }, { text: '|' }]])
  })

  it('starts a Fringe earring\'s Word chart at its top\'s base row and names each strand (ticket 0597)', () => {
    const open = withFrameSheet(createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', size: { width: 4, height: 4, unit: 'beads' } })) })
    const settings = { topWidth: 3, topRows: 3, fringeStyle: 'straight', fringeLength: 4 } as const
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings, centre: { row: 20, column: 20 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error('expected a Fringe earring')
    const chart = printText(letters(placed.project), en, 'en', at, WORD_CHART, frameIdIn(letters(placed.project))).wordChart!

    expect(chart.notes).toEqual([en.print.wordChart.markedBase, en.print.wordChart.sides, runNote])
    expect(asLine(chart.rows[3]!.runs)).toBe('Strand 1: 4×')
  })

  it('says a Long diamond\'s rows go up from the lowest of its widest and then down (ticket 1435)', () => {
    const open = withFrameSheet(createProject({ technique: 'brick', beadId: 'miyuki/delica/11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: FRAME_ID })
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 3, topRows: 3, bodyRows: 2, topShape: 'longDiamond', fringeStyle: 'tail', fringeLength: 4, tailLength: 1 }, centre: { row: 20, column: 20 } } }, FRAME_ID)
    if (placed.kind !== 'changed') throw new Error('expected a Fringe earring')
    const chart = printText(letters(placed.project), en, 'en', at, WORD_CHART, FRAME_ID).wordChart!
    expect(chart.notes).toEqual([en.print.wordChart.markedLowestWidest, en.print.wordChart.sides, runNote])
    expect(chart.rows.map(({ runs }) => asLine(runs))).toEqual(['Row 1: 3×', 'Row 2: 2×', 'Row 3: 3×', 'Row 4: 2×', 'Row 5: 1×', 'Row 6: 2×', 'Row 7: 1×', 'Strand 1: 5×', 'Strand 2: 4×', 'Strand 3: 5×'])
  })

  it('says a Diamond top\'s rows go up from its widest and then down (ticket 1433)', () => {
    const open = withFrameSheet(createProject({ technique: 'brick', beadId: 'miyuki/delica/11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: FRAME_ID })
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 3, topRows: 3, topShape: 'diamond', fringeStyle: 'v', fringeLength: 4 }, centre: { row: 20, column: 20 } } }, FRAME_ID)
    if (placed.kind !== 'changed') throw new Error('expected a Fringe earring')
    const chart = printText(letters(placed.project), en, 'en', at, WORD_CHART, FRAME_ID).wordChart!
    expect(chart.notes).toEqual([en.print.wordChart.markedWidest, en.print.wordChart.sides, runNote])
    expect(chart.rows.map(({ runs }) => asLine(runs))).toEqual(['Row 1: 3×', 'Row 2: 2×', 'Row 3: 1×', 'Row 4: 2×', 'Row 5: 1×', 'Strand 1: 4×', 'Strand 2: 4×', 'Strand 3: 4×'])
    expect(chart.rows.map(({ marker }) => marker)).toEqual(['L', 'R', 'L', 'L', 'R', undefined, undefined, undefined])
    expect(chart.rows.flatMap(({ label, otherEndNote }) => (otherEndNote ? [[label, otherEndNote]] : []))).toEqual([['4', 'Go on with the other end of the thread, at the first bead of row 1.']])
  })

  it('keeps a loom earring\'s notes and rows without a side, and writes a turned one\'s sides top and bottom (ticket 1510)', () => {
    const earring = (technique: 'brick' | 'loom') => {
      const open = withFrameSheet(createProject({ technique, beadId: 'miyuki/delica/11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: FRAME_ID })
      const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 3, topRows: 3, fringeStyle: 'v', fringeLength: 4 }, centre: { row: 20, column: 20 }, weave: { technique } } }, FRAME_ID)
      if (placed.kind !== 'changed') throw new Error('expected a Fringe earring')
      return placed.project
    }
    const chart = (project: Parameters<typeof letters>[0]) => printText(letters(project), en, 'en', at, WORD_CHART, FRAME_ID).wordChart!

    expect(chart(earring('loom')).notes).toEqual([en.print.wordChart.firstBase, runNote])
    expect(chart(earring('loom')).rows.some(({ marker }) => marker)).toBe(false)
    expect(chart(rotateFrame(earring('brick'), FRAME_ID)!).notes).toEqual([en.print.wordChart.markedBase, en.print.wordChart.sidesDown, runNote])
  })

  it('names a Looped fringe\'s loops by the base beads they join, and says how they are read (ticket 1436)', () => {
    const open = withFrameSheet(createProject({ technique: 'brick', beadId: 'miyuki/delica/11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: FRAME_ID })
    const placed = changeFrame(open, { custom: { shape: 'fringeEarring', settings: { topWidth: 4, topRows: 3, fringeStyle: 'looped' }, centre: { row: 20, column: 20 } } }, FRAME_ID)
    if (placed.kind !== 'changed') throw new Error('expected a Fringe earring')
    const chart = printText(letters(placed.project), en, 'en', at, WORD_CHART, FRAME_ID).wordChart!
    expect(chart.notes).toEqual([en.print.wordChart.markedBaseLoops, en.print.wordChart.sides, runNote])
    expect(asLine(chart.rows[3]!.runs)).toMatch(/^Loop 1, base beads 1 and 4: \d×$/)
  })

  it('writes a Kite\'s rows back and forth, each marked with its end, its middle pair in brackets (ticket 0874)', () => {
    const open = withFrameSheet(createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', size: { width: 4, height: 4, unit: 'beads' } })) })
    const placed = changeFrame(open, { custom: { shape: 'kite', size: 5, centre: { row: 20, column: 20 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error('expected a Kite')
    // The right wing's beads of row 3.
    const cells = frameLayoutOf(frameOf(placed.project)!)!.positions.filter((position) => position.row === 2 && position.panel === 1).map((position) => ({ row: position.row, column: position.column, layer: FRAME_ID }))
    const chart = printText(letters(paintAt(placed.project, cells, red.hex)), en, 'en', at, WORD_CHART, frameIdIn(letters(paintAt(placed.project, cells, red.hex)))).wordChart!

    expect(chart.notes).toEqual([en.print.wordChart.firstPoint, en.print.wordChart.sides, runNote, en.print.wordChart.middlePairNote])
    expect(chart.rows.map(({ marker, runs }) => `(${marker}) ${asLine(runs)}`)).toEqual([
      '(L) Row 1: (2×)',
      '(R) Row 2: (2×)',
      '(L) Row 3: 1× (1× 1C) 1C',
      '(R) Row 4: 1× (2×) 1×',
      '(L) Row 5: 2× (2×) 2×',
    ])
  })

  it('says a Kaleidocycle\'s Word chart is one face of its 24 triangles, each other face a Frame of its own (ticket 0876)', () => {
    const open = withFrameSheet(createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', size: { width: 4, height: 4, unit: 'beads' } })) })
    const placed = changeFrame(open, { custom: { shape: 'kaleidocycle', size: 3, centre: { row: 20, column: 20 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error('expected a Kaleidocycle')
    const chart = printText(letters(placed.project), en, 'en', at, WORD_CHART, frameIdIn(letters(placed.project))).wordChart!

    const face = "This chart is one face: 6 of the Kaleidocycle's 24 triangles. Make a Frame for each other face to chart its design."
    expect(chart.notes).toEqual([en.print.wordChart.partsThenJoins, face, runNote, en.print.wordChart.pairNote])
  })

  it('names a Kaleidocycle\'s joins as the Kali Primer does, the PDF\'s words too: Strip and Tetra, Mirror pair, the ring (ticket 0877)', () => {
    const open = withFrameSheet(createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', size: { width: 4, height: 4, unit: 'beads' } }), undefined, { frame: frameIdIn(createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', size: { width: 4, height: 4, unit: 'beads' } })) })
    const placed = changeFrame(open, { custom: { shape: 'kaleidocycle', size: 3, centre: { row: 20, column: 20 } } }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error('expected a Kaleidocycle')
    const chart = printText(letters(placed.project), en, 'en', at, WORD_CHART, frameIdIn(letters(placed.project))).wordChart!

    expect(chart.rows.slice(18).map(({ runs }) => asLine(runs))).toEqual([
      ...[1, 2, 3, 4, 5, 6].map((part) => `Strip and Tetra ${part}`),
      'Mirror pair 1–2, Hinge Pins',
      'Mirror pair 3–4, Hinge Pins',
      'Mirror pair 5–6, Hinge Pins',
      'Ring: pairs 1–2 and 3–4',
      'Ring: pairs 3–4 and 5–6',
      'Ring: pairs 5–6 and 1–2',
    ])
  })

  it('follows its own switch, whatever Letters says (ticket 0916)', () => {
    for (const on of [false, true]) {
      const project = withLetters(delicaProject(3), FRAME_ID, on)
      expect(printText(project, en, 'en', at, undefined, frameIdIn(project)).wordChart).toBeUndefined()
      expect(printText(project, en, 'en', at, WORD_CHART, frameIdIn(project)).wordChart).toBeDefined()
    }
  })

  it('carries the Cover page for the PDF to open on (ticket 1096)', () => {
    expect(printText(delicaProject(3), en, 'en', at, undefined, frameIdIn(delicaProject(3))).cover).toBeUndefined()
    expect(printText(delicaProject(3), en, 'en', at, { cover: true }, frameIdIn(delicaProject(3))).cover).toBe(true)
  })

  it('carries Large beads for the layout to plan with, only where it makes the beads bigger (ticket 1125)', () => {
    const big = createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', name: 'Wall hanging', size: { width: 120, height: 120, unit: 'beads' } })
    expect(printText(big, en, 'en', at, undefined, frameIdIn(big)).largeBeads).toBeUndefined()
    expect(printText(big, en, 'en', at, { largeBeads: true }, frameIdIn(big)).largeBeads).toBe(true)
    const small = createProject({ technique: 'loom', beadId: 'miyuki-delica-11-0', name: 'Charm', size: { width: 20, height: 20, unit: 'beads' } })
    expect(printText(small, en, 'en', at, { largeBeads: true }, frameIdIn(small)).largeBeads).toBeUndefined()
  })
})

describe('the words follow the Frame alone, never the Canvas\'s turn (spec 1182, ticket 1186)', () => {
  it('names the size, estimate and Rows run of a Frame the same over a Canvas turned under it alone', () => {
    const painted = paintAt(delicaProject(0), Array.from({ length: 12 }, (_, row) => ({ row, column: row % 5 })), red.hex)
    for (const project of [painted, rotateFrame(painted, frameIdIn(painted))!]) {
      const words = printText(project, en, 'en', at, { wordChart: true }, frameIdIn(project))
      for (const turn of [90, 180, 270, 37.5]) expect(printText(withCanvas(project, { orientation: turn }), en, 'en', at, { wordChart: true }, frameIdIn(project))).toEqual(words)
    }
    expect(printText(rotateFrame(painted, frameIdIn(painted))!, en, 'en', at, undefined, frameIdIn(painted)).metaLine).toMatch(/^12×5 · /)
  })

  it('writes a brick stitch Drop\'s line stack by stack in brackets, a stack of one color too, with what a bracket is under the key (ticket 1509)', () => {
    const open = createProject({ technique: 'brick', beadId: 'miyuki-delica-11-0', size: { width: 3, height: 4, unit: 'beads' } })
    const beads = Object.fromEntries([0, 1, 2, 3].map((row) => [row, { 0: red.hex, 1: red.hex, 2: red.hex }]))
    const project = withLayers(open, { frame: { ...frameOf(open)!, beads, techniqueSettings: { brickDrop: 2 } } })
    const chart = printText(project, en, 'en', at, { wordChart: true }, frameIdIn(project)).wordChart!

    expect(chart.rows.map(({ runs }) => asLine(runs))).toEqual(['(2C) (2C) (2C)', '(2C) (2C) (2C)'])
    expect(chart.rows[0]!.runs).toHaveLength(3)
    expect(chart.notes).toContain(en.print.wordChart.stackNote)
    const plain = paintAt(open, [{ row: 0, column: 0 }], red.hex)
    expect(printText(plain, en, 'en', at, { wordChart: true }, frameIdIn(plain)).wordChart!.notes).not.toContain(en.print.wordChart.stackNote)
  })
})
