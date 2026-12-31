import { describe, expect, it } from 'vitest'
import { wheelDeltaPx } from './wheelDelta'

describe('wheelDeltaPx', () => {
  it.each([
    ['px', 0, 3],
    ['lines', 1, 48],
    ['pages', 2, 1800],
  ])('reads %s', (_, mode, px) => {
    expect(wheelDeltaPx(3, mode, 600)).toBe(px)
  })
})
