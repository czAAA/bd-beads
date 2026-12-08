import { describe, expect, it } from 'vitest'
import catalog from '../../data/colorCatalogs/miyuki-delica.json'
import { delicaColors, matchedColors, STARTER_DELICA_HEX } from './starterColors'

describe('the Starters\' palette (ticket 1336)', () => {
  it('holds each Delica code with the hex the Color catalog gives it', () => {
    const codes = catalog.codes as { code: string; hex?: string; sizes: string[] }[]
    for (const [code, hex] of Object.entries(STARTER_DELICA_HEX)) {
      const entry = codes.find((each) => each.code === code)
      expect(entry?.hex, code).toBe(hex)
      expect(entry?.sizes, code).toContain('11/0')
    }
  })

  it('lays a palette in Delica codes, each color with its catalog code', () => {
    expect(delicaColors({ ground: 'DB310', accent: 'DB741' })).toEqual({
      ground: { hex: '#232322', code: { catalog: 'miyuki-delica', code: 'DB310' } },
      accent: { hex: '#e0dfeb', code: { catalog: 'miyuki-delica', code: 'DB741' } },
    })
  })

  it('takes the nearest color of another catalog, with its code', () => {
    const targets = [
      { hex: '#202020', code: '49' },
      { hex: '#f0f0f8', code: '1' },
    ]
    expect(matchedColors({ ground: 'DB310', accent: 'DB741' }, targets, 'toho')).toEqual({
      ground: { hex: '#202020', code: { catalog: 'toho', code: '49' } },
      accent: { hex: '#f0f0f8', code: { catalog: 'toho', code: '1' } },
    })
  })
})
