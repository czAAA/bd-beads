import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { offeredBeads } from '../domain/beads'
import { SIZE_ROWS } from './beadForms'
import BeadSizeRows from './BeadSizeRows.vue'

const textOf = (name: string) => mount(BeadSizeRows, { props: { rows: SIZE_ROWS[name]! } }).findAll('text').map((line) => line.text())

describe('every size of a shape in one Drawing', () => {
  it('has every bead the app offers, once', () => {
    const drawn = Object.values(SIZE_ROWS).flatMap((rows) => rows.flatMap(({ beads }) => beads.map((bead) => bead.id)))
    expect(drawn.sort()).toEqual(offeredBeads().map((bead) => bead.id).sort())
  })

  it('says each size, height and length from the Bead data, the smallest first', () => {
    expect(textOf('delica-sizes')).toEqual(['Miyuki', 'height, mm', 'length, mm', '15/0', '1.3', '1.1', '11/0', '1.6', '1.3', '10/0', '2.2', '1.7', '8/0', '3.0', '2.7', '11/0', '1.6'])
  })

  it('marks a length nobody publishes with ~', () => {
    expect(textOf('round-sizes').filter((text) => text.startsWith('~'))).toEqual(['~1.6', '~1.8', '~2.4', '~2.7', '~3.7'])
  })
})
