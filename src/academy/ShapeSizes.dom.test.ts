import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { offeredBeads } from '../domain/beads'
import { loadLocale, useI18n } from '../i18n/useI18n'
import { SIZE_FIGURES } from './beadForms'
import ShapeSizes from './ShapeSizes.vue'

const drawing = (name: string) => mount(ShapeSizes, { props: { beads: SIZE_FIGURES[name]! } })
const textOf = (name: string) => drawing(name).findAll('text').map((line) => line.text())

describe('every size of one maker’s shape in one Drawing', () => {
  it('has every bead the app offers, once, and one maker a picture', () => {
    const figures = Object.values(SIZE_FIGURES)
    expect(figures.flat().map((bead) => bead.id).sort()).toEqual(offeredBeads().map((bead) => bead.id).sort())
    expect(figures.map((beads) => new Set(beads.map((bead) => bead.brand.id)).size)).toEqual(figures.map(() => 1))
  })

  it.each(Object.keys(SIZE_FIGURES))('draws each size of %s from its side and from its end', (name) => {
    expect(drawing(name).findAll('.drawn-bead')).toHaveLength(SIZE_FIGURES[name]!.length * 2)
  })

  it('says each size’s length, height and depth from the Bead data, the smallest first', () => {
    expect(textOf('delica-sizes')).toEqual([
      'mm', 'length', 'height', 'depth',
      'Delica', '15/0', '1.1', '1.3', '1.3', 'Delica', '11/0', '1.3', '1.6', '1.6',
      'Delica', '10/0', '1.7', '2.2', '2.2', 'Delica', '8/0', '2.7', '3.0', '3.0',
    ])
  })

  it('marks a length nobody publishes with ~', () => {
    expect(textOf('round-sizes-toho').filter((text) => text.startsWith('~'))).toEqual(['~1.6', '~1.8', '~2.4', '~2.7', '~3.7'])
  })

  // Polish has the longest words: they ran into the figures.
  it('gives longer words more room', async () => {
    const width = () => Number(drawing('delica-sizes').get('svg').attributes('width'))
    const english = width()
    await loadLocale('pl')
    useI18n().setLocale('pl')
    await vi.waitFor(() => expect(textOf('delica-sizes')).toContain('głębokość'))
    expect(width()).toBeGreaterThan(english)
  })
})
