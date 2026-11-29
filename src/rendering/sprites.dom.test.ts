import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installFakeCanvas } from '../testUtils/fakeCanvas'
import { cachedSprite, MAX_SPRITES } from './sprites'

// The sprite cache lets go of one picture at a time, the one least recently asked for (ticket 1271, ADR 0018).

describe('cachedSprite', () => {
  beforeEach(() => {
    installFakeCanvas()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const draw = vi.fn()
  const ask = (key: string) => cachedSprite(key, 20, 20, draw)

  it('drops only the least recently used picture once full', () => {
    const made = Array.from({ length: MAX_SPRITES }, (_sprite, at) => ask(`kept ${at}`))
    // The first is asked for again, so the second is now the one unused longest.
    ask('kept 0')

    ask('one more')
    draw.mockClear()
    const again = made.map((_sprite, at) => (at === 1 ? undefined : ask(`kept ${at}`)))

    expect(draw).not.toHaveBeenCalled()
    expect(again.filter((sprite, at) => at !== 1 && sprite !== made[at])).toEqual([])
    expect(ask('kept 1')).not.toBe(made[1])
    expect(draw).toHaveBeenCalledTimes(1)
  })
})
