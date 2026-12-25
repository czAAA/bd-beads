import { describe, expect, it } from 'vitest'
import type { ColorCatalog } from '../domain/colorCatalog'
import { addedColorId } from '../domain/palette'
import { colorLabel, nameAlone } from './colorLabel'
import { en } from './en'
import { ru } from './ru'

const catalog: ColorCatalog = {
  id: 'toho',
  codes: [
    { code: '49', family: ['Black'], finish: 'opaque', wording: 'Opaque', sizes: ['11/0'] },
    { code: '2', family: ['Yellow', 'Brown'], finish: 'transparent', wording: 'Transparent', sizes: ['11/0'] },
  ],
}

describe('colorLabel (ticket 0760)', () => {
  it('names a catalog color by its code and the catalog\'s name for it, with the hex for the Tooltip', () => {
    expect(colorLabel(en, { id: addedColorId('#1a1a1a'), hex: '#1a1a1a', code: '49' }, catalog)).toEqual({ text: '49 Opaque Black', hex: '#1A1A1A', name: 'Opaque Black' })
  })

  it('names a code by its first color family', () => {
    expect(colorLabel(en, { hex: '#c8a000', code: '2' }, catalog).text).toBe('2 Transparent Yellow')
  })

  it('takes the family and Finish the place already knows, with no catalog', () => {
    expect(colorLabel(en, { hex: '#1a1a1a', code: '49', family: 'Black', finish: 'matte' }).text).toBe('49 Matte Black')
  })

  it('is the code alone while the catalog has not loaded, or does not list it', () => {
    expect(colorLabel(en, { hex: '#1a1a1a', code: '49' })).toEqual({ text: '49', hex: '#1A1A1A' })
    expect(colorLabel(en, { hex: '#1a1a1a', code: '999' }, catalog).text).toBe('999')
  })

  it('reads a code only in its own section\'s catalog: one of another is its code alone (ADR 0103)', () => {
    expect(colorLabel(en, { hex: '#1a1a1a', code: '49', catalog: 'toho' }, catalog).text).toBe('49 Opaque Black')
    expect(colorLabel(en, { hex: '#1a1a1a', code: '49', catalog: 'miyuki-round' }, catalog).text).toBe('49')
  })

  it('puts the name in the language\'s own order and words', () => {
    expect(colorLabel(ru, { hex: '#1a1a1a', code: '49' }, catalog).text).toBe(`49 ${ru.colorNames.black} · ${ru.palette.beadColors.finishes.opaque}`)
  })

  it('names a Palette color without a code by its Palette name, hex in the Tooltip', () => {
    expect(colorLabel(en, { id: 'red', hex: '#e63746' })).toEqual({ text: 'Red', hex: '#E63746' })
  })

  it('shows a Custom color, which has no name, as its hex and nothing for a Tooltip', () => {
    expect(colorLabel(en, { id: addedColorId('#123456'), hex: '#123456' })).toEqual({ text: '#123456' })
    expect(colorLabel(en, { hex: '#abcdef' })).toEqual({ text: '#ABCDEF' })
  })
})

describe('nameAlone (ticket 1494)', () => {
  const black = { id: addedColorId('#1a1a1a'), hex: '#1a1a1a', code: '49', catalog: 'toho' }

  it('names a color without its code', () => {
    expect(nameAlone(en, black, catalog)).toBe('Opaque Black')
    expect(nameAlone(en, { id: 'default:#e63746', hex: '#e63746', code: '45', catalog: 'toho', family: 'red' })).toBe('Red')
    expect(nameAlone(en, { id: 'red', hex: '#e63746' })).toBe('Red')
  })

  it('is none for a Custom color, one outside the Palette and a code with no catalog', () => {
    expect(nameAlone(en, { id: addedColorId('#123456'), hex: '#123456' })).toBeUndefined()
    expect(nameAlone(en, undefined)).toBeUndefined()
    expect(nameAlone(en, black)).toBeUndefined()
  })
})
