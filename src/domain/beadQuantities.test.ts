import { frameIdIn } from '../testUtils/frameId'
import { addedColorId, createPalette, defaultPaletteIds } from './palette'
import { en } from '../i18n/en'
import { listedColorName } from '../i18n/colorName'
// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { BEAD_CATALOG } from './beads'
import { computeColorQuantities, estimatedGrams, formatGrams, hasEmptyPositions } from './beadQuantities'
import { createProject } from './createProject'
import type { Project } from './project'
import { paintAt } from '../testUtils/layers'
import { frameOf } from './layerRecord'
import { frameGeometryOf } from './layers'
import { withLayers } from '../testUtils/layerFields'

const palette = createPalette(defaultPaletteIds())

const cubeBead = BEAD_CATALOG.find((bead) => bead.id === 'toho/cube/1.5mm')!

const RED = '#e63746'
const BLUE = '#2f6fed'

function blankProject(): Project {
  return createProject({
    technique: 'loom',
    beadId: cubeBead.id,
    size: { width: 15, height: 15, unit: 'mm' },
  })
}

function painted(cells: [row: number, column: number, color: string][]): Project {
  return cells.reduce(
    (project, [row, column, color]) => paintAt(project, [{ row: row, column: column }], color),
    blankProject(),
  )
}

describe('computeColorQuantities', () => {
  it('finds nothing to buy for an unpainted Project', () => {
    expect(computeColorQuantities(blankProject(), palette, frameIdIn(blankProject()))).toEqual([])
  })

  it('counts how many beads each painted color needs', () => {
    const drawn = painted([
        [0, 0, RED],
        [0, 1, RED],
        [1, 0, BLUE],
      ])
    const quantities = computeColorQuantities(drawn, palette, frameIdIn(drawn))

    expect(quantities).toEqual([
      { colorId: 'red', hex: RED, count: 2 },
      { colorId: 'blue', hex: BLUE, count: 1 },
    ])
  })

  it('leaves the Frame\'s Folded beads out, as they are not woven (ticket 0638)', () => {
    const project = painted([[0, 0, RED]])
    const folded = withLayers(project, { frame: { ...frameOf(project)!, folded: { 0: { [-1]: BLUE } } } })

    expect(computeColorQuantities(folded, palette, frameIdIn(folded))).toEqual([{ colorId: 'red', hex: RED, count: 1 }])
  })

  it('lists the most-needed color first', () => {
    const drawn = painted([
        [0, 0, BLUE],
        [1, 0, RED],
        [1, 1, RED],
      ])
    const quantities = computeColorQuantities(drawn, palette, frameIdIn(drawn))

    expect(quantities.map((quantity) => quantity.colorId)).toEqual(['red', 'blue'])
  })

  it('still counts a color that is not in the Palette, flagging that it has no palette identity', () => {
    const quantities = computeColorQuantities(painted([[0, 0, '#123456']]), palette, frameIdIn(painted([[0, 0, '#123456']])))

    expect(quantities).toEqual([{ colorId: null, hex: '#123456', count: 1 }])
  })
})

describe('hasEmptyPositions (ticket 0963)', () => {
  it('finds an empty position in a Frame painted only in part', () => {
    expect(hasEmptyPositions(blankProject(), frameIdIn(blankProject()))).toBe(true)
    expect(hasEmptyPositions(painted([[0, 0, RED], [2, 2, BLUE]]), frameIdIn(painted([[0, 0, RED], [2, 2, BLUE]])))).toBe(true)
  })

  it('looks only between the beads, where the printed chart is trimmed to (ticket 1128)', () => {
    expect(hasEmptyPositions(painted([[0, 0, RED]]), frameIdIn(painted([[0, 0, RED]])))).toBe(false)
    expect(hasEmptyPositions(painted([[3, 3, RED], [3, 4, BLUE]]), frameIdIn(painted([[3, 3, RED], [3, 4, BLUE]])))).toBe(false)
  })

  it('finds none once every position of the Frame holds a bead', () => {
    const project = blankProject()
    expect(hasEmptyPositions(paintAt(project, [...frameGeometryOf(project, frameIdIn(project)).positions()], RED), frameIdIn(paintAt(project, [...frameGeometryOf(project, frameIdIn(project)).positions()], RED)))).toBe(false)
  })
})

describe('estimatedGrams', () => {
  it.each([
    ['toho/cube/1.5mm', 100, 1.08],
    ['toho/round/11-0', 100, 0.95],
    ['miyuki/delica/11-0', 100, 0.5],
  ])('multiplies the count by the average weight of a %s bead', (id, count, expected) => {
    expect(estimatedGrams(count, BEAD_CATALOG.find((bead) => bead.id === id))).toBeCloseTo(expected, 10)
  })

  it('is undefined for a Bead with no weight, or no Bead at all', () => {
    expect(estimatedGrams(100, { beadsPerKg: undefined })).toBeUndefined()
    expect(estimatedGrams(100, undefined)).toBeUndefined()
  })
})

describe('formatGrams', () => {
  it('shows one decimal, rounded up to 0.1 g (BeadsNeeded card)', () => {
    expect(formatGrams(0.41, 'g')).toBe('0.5 g')
    expect(formatGrams(3.23, 'g')).toBe('3.3 g')
    expect(formatGrams(9.99, 'g')).toBe('10.0 g')
    expect(formatGrams(12.34, 'g')).toBe('12.4 g')
  })

  it('keeps a weight already on a tenth as it is, float noise and all', () => {
    expect(formatGrams(0.1 + 0.2, 'g')).toBe('0.3 g')
    expect(formatGrams(10, 'g')).toBe('10.0 g')
  })

  it('shows a color too small to weigh as 0.1 g, never as nothing', () => {
    expect(formatGrams(0.0049, 'g')).toBe('0.1 g')
  })

  it('takes the unit label from the caller', () => {
    expect(formatGrams(2, 'г')).toBe('2.0 г')
  })

  it('uses the Russian decimal comma (writing.md, Numbers) when locale is ru', () => {
    expect(formatGrams(2, 'г', 'ru')).toBe('2,0 г')
    expect(formatGrams(1200.5, 'g')).toBe('1\u00a0200.5 g')
    expect(formatGrams(12.34, 'г', 'ru')).toBe('12,4 г')
  })
})

describe('a coded swatch in the shopping list (ticket 0538)', () => {
  it('lists the maker code beside the color', () => {
    const hex = '#123456'
    const ids = [...defaultPaletteIds(), addedColorId(hex)]
    const coded = createPalette(ids, { [hex]: { catalog: 'miyuki-delica', code: 'DB1' } })
    expect(listedColorName(en, coded.byHex(hex), hex)).toBe('#123456 · DB1')
    expect(listedColorName(en, createPalette(ids).byHex(hex), hex)).toBe('#123456')
  })
})
