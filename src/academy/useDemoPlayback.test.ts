import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useDemoPlayback } from './useDemoPlayback'

const STEP = 100

function playback({ total = 3, onScreen = true, reducedMotion = false } = {}) {
  const state = { total: ref(total), onScreen: ref(onScreen), reducedMotion: ref(reducedMotion) }
  const scope = effectScope()
  const played = scope.run(() => useDemoPlayback({ total: () => state.total.value, stepMs: () => STEP, onScreen: () => state.onScreen.value, reducedMotion: () => state.reducedMotion.value }))!
  return { ...played, ...state, stop: () => scope.stop() }
}

/** Lets `steps` beads' time pass, the watchers caught up after each. */
async function wait(steps: number) {
  for (let step = 0; step < steps; step++) {
    vi.advanceTimersByTime(STEP)
    await nextTick()
  }
}

describe('a live demo’s playing (ticket 1397)', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('fills one bead a step, then stops at the end', async () => {
    const demo = playback()
    expect(demo.filled.value).toBe(0)
    await wait(1)
    expect(demo.filled.value).toBe(1)
    await wait(5)
    expect(demo.filled.value).toBe(3)
    expect(demo.ended.value).toBe(true)
    demo.stop()
  })

  it('plays only while on screen', async () => {
    const demo = playback({ onScreen: false })
    await wait(2)
    expect(demo.filled.value).toBe(0)
    demo.onScreen.value = true
    await nextTick()
    await wait(1)
    expect(demo.filled.value).toBe(1)
    demo.onScreen.value = false
    await nextTick()
    await wait(2)
    expect(demo.filled.value).toBe(1)
    demo.stop()
  })

  it('holds on Pause and goes on with Play; Play after the end starts again from no bead', async () => {
    const demo = playback()
    await wait(1)
    demo.toggle()
    await nextTick()
    expect(demo.paused.value).toBe(true)
    await wait(2)
    expect(demo.filled.value).toBe(1)
    demo.toggle()
    await nextTick()
    await wait(2)
    expect(demo.ended.value).toBe(true)
    demo.toggle()
    await nextTick()
    expect(demo.filled.value).toBe(0)
    await wait(1)
    expect(demo.filled.value).toBe(1)
    demo.stop()
  })

  it('shows its end at once with reduced motion, and never plays', async () => {
    const demo = playback({ reducedMotion: true })
    expect(demo.filled.value).toBe(3)
    expect(demo.ended.value).toBe(true)
    demo.stop()
  })

  it('waits for its Project: no beads, not ended, until it is read', async () => {
    const demo = playback({ total: 0 })
    await wait(2)
    expect(demo.ended.value).toBe(false)
    demo.total.value = 2
    await nextTick()
    await wait(2)
    expect(demo.filled.value).toBe(2)
    demo.stop()
  })
})
