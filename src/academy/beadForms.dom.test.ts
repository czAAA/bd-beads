import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { findBead } from '../domain/beads'
import { drawnBead, drawnSize, SIZED_BEADS } from './beadForms'
import BeadSizes from './BeadSizes.vue'

describe('the Drawings’ beads', () => {
  it.each(Object.values(SIZED_BEADS))('shows %s with the Bead data’s own sizes, to the scale of the Delica', (id) => {
    const bead = findBead(id)!
    const text = mount(BeadSizes, { props: { bead: id } }).findAll('text').map((line) => line.text())
    expect(text).toEqual([`${bead.heightMm} mm`, 'height', `${bead.widthMm} mm`, 'length', `${bead.heightMm} mm`, 'depth', expect.any(String), `${bead.brand.name} ${bead.size}`])
    expect(drawnSize(bead).length / bead.widthMm).toBeCloseTo(29, 0)
    expect(drawnSize(bead).height / bead.heightMm).toBeCloseTo(29, 0)
  })

  it('refuses a bead it has no hole size for', () => {
    expect(() => drawnBead('miyuki/round/8-0')).toThrow('no bead the Drawings know')
  })
})
