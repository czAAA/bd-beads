import { describe, expect, it } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { useLinkedFileNames } from './useLinkedFileNames'

const store = { get: async (id: string) => (id === 'a' ? ({ name: 'a.openbeads' } as never) : undefined) }

describe('useLinkedFileNames (ticket 1315)', () => {
  it('reads the names of the Projects that have a file, only while active', async () => {
    const active = ref(false)
    const names = effectScope().run(() => useLinkedFileNames(store, () => ['a', 'b'], () => active.value))!
    await nextTick()
    expect(names.value.size).toBe(0)
    active.value = true
    await new Promise((resolve) => setTimeout(resolve))
    expect([...names.value]).toEqual([['a', 'a.openbeads']])
  })

  it('has no names without a store', async () => {
    const names = effectScope().run(() => useLinkedFileNames(undefined, () => ['a'], () => true))!
    await nextTick()
    expect(names.value.size).toBe(0)
  })
})
