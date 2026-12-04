import { describe, expect, it } from 'vitest'
import { marginForm, marginScale } from './marginForm'

describe('the margin sheet\'s scale by its band (tickets 0698, 1300)', () => {
  it('is the band over the drafting sheet\'s 80px, held between 0.3 and 1.5', () => {
    expect([80, 100, 120, 200, 40, 24, 20, 8].map((band) => marginScale(band))).toEqual([1, 1.25, 1.5, 1.5, 0.5, 0.3, 0.3, 0.3])
  })
})

describe('the margin sheet\'s form by its band (MarginSheet card, Zoom forms, tickets 0658, 1300)', () => {
  it('is full at every band from the floor up, so the sheet only scales as the zoom changes', () => {
    expect([200, 120, 80, 56, 24].map((band) => marginForm(band))).toEqual(['full', 'full', 'full', 'full', 'full'])
  })

  it('is bare under the floor, the one switch left', () => {
    expect([23.9, 20, 8].map((band) => marginForm(band))).toEqual(['bare', 'bare', 'bare'])
  })
})
