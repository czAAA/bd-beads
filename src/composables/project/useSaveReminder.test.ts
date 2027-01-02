import { beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { STALE_FILE_MS, type SinceFile } from '../../domain/beadsSinceFile'
import { useSaveReminder } from './useSaveReminder'
import { fakeTimers } from '../../testUtils/fakeClock'

beforeEach(() => {
  fakeTimers()
  vi.setSystemTime(100 * STALE_FILE_MS)
})

async function setup(options: { since?: SinceFile; persisted?: boolean; createdAt?: number; ringless?: boolean } = {}) {
  const project = ref<{ id: string; createdAt: number } | undefined>({ id: 'a', createdAt: options.createdAt ?? Date.now() })
  const since = ref<SinceFile>(options.since ?? { beads: 0 })
  const busy = ref(false)
  const ringless = ref(options.ringless ?? false)
  const announce = vi.fn()
  const scope = effectScope()
  const ring = scope.run(() =>
    useSaveReminder({
      project: () => project.value,
      since: () => since.value,
      persistentStorage: { persisted: async () => options.persisted ?? false, persist: async () => {}, estimate: async () => undefined },
      busy: () => busy.value,
      announce,
      ringless: () => ringless.value,
    }),
  )!
  await vi.advanceTimersByTimeAsync(0)
  /** Beads land: the count becomes `beads`. */
  const land = async (beads: number) => {
    since.value = { ...since.value, beads }
    await nextTick()
  }
  return { ring, project, since, busy, announce, land, scope }
}

describe('useSaveReminder', () => {
  it('shows nothing below the threshold', async () => {
    const { ring, land } = await setup()
    await land(149)
    await vi.advanceTimersByTimeAsync(10_000)

    expect(ring.shown.value).toBe(false)
  })

  it('appears at 150 once nothing has landed for 3 s, with the label open for 4 s and said once', async () => {
    const { ring, land, announce } = await setup()
    await land(150)
    await vi.advanceTimersByTimeAsync(2999)
    expect(ring.shown.value).toBe(false)

    await vi.advanceTimersByTimeAsync(1)
    expect([ring.shown.value, ring.labelOpen.value]).toEqual([true, true])
    expect(announce).toHaveBeenCalledExactlyOnceWith(150)

    await vi.advanceTimersByTimeAsync(4000)
    expect([ring.shown.value, ring.labelOpen.value]).toEqual([true, false])
  })

  it('waits for 300 where the browser keeps storage', async () => {
    const { ring, land } = await setup({ persisted: true })
    await land(299)
    await vi.advanceTimersByTimeAsync(3000)
    expect(ring.shown.value).toBe(false)

    await land(300)
    await vi.advanceTimersByTimeAsync(3000)
    expect(ring.shown.value).toBe(true)
  })

  it('waits while more beads land, and while something is open', async () => {
    const { ring, land, busy } = await setup()
    await land(150)
    await vi.advanceTimersByTimeAsync(2000)
    await land(160)
    await vi.advanceTimersByTimeAsync(2000)
    expect(ring.shown.value).toBe(false)

    busy.value = true
    await vi.advanceTimersByTimeAsync(5000)
    expect(ring.shown.value).toBe(false)

    busy.value = false
    await nextTick()
    expect([ring.shown.value, ring.labelOpen.value]).toEqual([true, true])
  })

  it('opens the label again at every further 100 beads, not on its way back', async () => {
    const { ring, land, announce } = await setup()
    await land(150)
    await vi.advanceTimersByTimeAsync(7000)
    await land(249)
    await vi.advanceTimersByTimeAsync(7000)
    expect(announce).toHaveBeenCalledTimes(1)

    await land(250)
    await vi.advanceTimersByTimeAsync(3000)
    expect(ring.labelOpen.value).toBe(true)
    await vi.advanceTimersByTimeAsync(4000)
    await land(240)
    await land(250)
    await vi.advanceTimersByTimeAsync(7000)
    expect(announce).toHaveBeenCalledTimes(2)
  })

  it('hides once a Project file is saved', async () => {
    const { ring, land } = await setup()
    await land(150)
    await vi.advanceTimersByTimeAsync(3000)
    await land(0)

    expect([ring.shown.value, ring.labelOpen.value]).toEqual([false, false])
  })

  it('shows at once for a Project opening past the threshold, opening the label only when its last file is 7 days old', async () => {
    const recent = await setup({ since: { beads: 180, lastFileAt: Date.now() - 1000 } })
    expect([recent.ring.shown.value, recent.ring.labelOpen.value]).toEqual([true, false])

    const behind = await setup({ since: { beads: 180, lastFileAt: Date.now() - STALE_FILE_MS } })
    expect([behind.ring.shown.value, behind.ring.labelOpen.value]).toEqual([true, true])
  })

  it('keeps the label open while held, and closes it 1 s after', async () => {
    const { ring, land } = await setup()
    await land(150)
    await vi.advanceTimersByTimeAsync(3000)
    ring.hold(true)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(ring.labelOpen.value).toBe(true)

    ring.hold(false)
    await vi.advanceTimersByTimeAsync(999)
    expect(ring.labelOpen.value).toBe(true)
    await vi.advanceTimersByTimeAsync(1)
    expect(ring.labelOpen.value).toBe(false)
  })

  it('shows nothing with no Project open', async () => {
    const { ring, project } = await setup({ since: { beads: 180 } })
    project.value = undefined
    await nextTick()

    expect(ring.shown.value).toBe(false)
  })

  it('without a ring, on a tablet’s expanded sheet, says the count once as the dot comes and opens no label (ticket 1562)', async () => {
    const { ring, land, announce } = await setup({ ringless: true })
    await land(150)
    await vi.advanceTimersByTimeAsync(3000)
    expect([ring.shown.value, ring.labelOpen.value]).toEqual([true, false])
    expect(announce).toHaveBeenCalledExactlyOnceWith(150)

    await land(260)
    await vi.advanceTimersByTimeAsync(3000)
    expect(ring.labelOpen.value).toBe(false)
    expect(announce).toHaveBeenCalledTimes(1)

    await land(0)
    expect(ring.shown.value).toBe(false)
    await land(160)
    await vi.advanceTimersByTimeAsync(3000)
    expect(announce).toHaveBeenCalledTimes(2)
  })

  describe('docking (ticket 1192)', () => {
    it('stays on the canvas for 90 s, then docks into the Project panel', async () => {
      const { ring, land } = await setup()
      await land(150)
      await vi.advanceTimersByTimeAsync(3000)
      expect([ring.shown.value, ring.docked.value]).toEqual([true, false])

      await vi.advanceTimersByTimeAsync(89_999)
      expect(ring.docked.value).toBe(false)
      await vi.advanceTimersByTimeAsync(1)
      expect([ring.shown.value, ring.docked.value]).toEqual([true, true])
    })

    it('docks a ring that was already showing when the app opened a Project past the threshold', async () => {
      const { ring } = await setup({ since: { beads: 200 } })
      expect([ring.shown.value, ring.docked.value]).toEqual([true, false])

      await vi.advanceTimersByTimeAsync(90_000)
      expect([ring.shown.value, ring.docked.value]).toEqual([true, true])
    })

    it('docks again for a second Project opened while the ring was showing', async () => {
      const { ring, project, since, land } = await setup()
      await land(200)
      await vi.advanceTimersByTimeAsync(3000 + 90_000)
      expect(ring.docked.value).toBe(true)

      since.value = { beads: 200 }
      project.value = { id: 'b', createdAt: Date.now() }
      await nextTick()
      expect([ring.shown.value, ring.docked.value]).toEqual([true, false])

      await vi.advanceTimersByTimeAsync(90_000)
      expect([ring.shown.value, ring.docked.value]).toEqual([true, true])
    })

    it('saving (the count back to 0) clears the dock', async () => {
      const { ring, land } = await setup()
      await land(150)
      await vi.advanceTimersByTimeAsync(3000 + 90_000)
      await land(0)
      expect([ring.shown.value, ring.docked.value]).toEqual([false, false])
    })
  })
})
