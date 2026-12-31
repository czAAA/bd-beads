import { describe, expect, it } from 'vitest'
import { edgesSlidOff, isBackOnTheGlass, type SlidOff } from './offTheGlass'
import type { Selection } from './selection'

const box = { width: 400, height: 300 }
const selection: Selection = { top: 0, left: 0, rows: 1, columns: 1 }
const left: SlidOff = { pointerType: 'touch', edges: ['right'], at: 1000, selection }
const press = { pointerType: 'touch', point: { x: 360, y: 150 }, at: 1500, selection }

describe('edgesSlidOff', () => {
  it('names the edges a finger or a Pencil ended at', () => {
    expect(edgesSlidOff('touch', { x: 390, y: 10 }, box)).toEqual(['top', 'right'])
    expect(edgesSlidOff('pen', { x: 200, y: 150 }, box)).toEqual([])
  })

  it('names none for a mouse', () => {
    expect(edgesSlidOff('mouse', { x: 399, y: 150 }, box)).toEqual([])
  })
})

describe('isBackOnTheGlass', () => {
  it('resumes at the same edge with the same pointer kind in time', () => {
    expect(isBackOnTheGlass(left, press, box)).toBe(true)
  })

  it.each([
    ['too late', { at: 2001 }],
    ['at another edge', { point: { x: 40, y: 150 } }],
    ['with another pointer kind', { pointerType: 'pen' }],
    ['after the Selection changed', { selection: { ...selection } }],
  ])('does not resume %s', (_, change) => {
    expect(isBackOnTheGlass(left, { ...press, ...change }, box)).toBe(false)
  })
})
