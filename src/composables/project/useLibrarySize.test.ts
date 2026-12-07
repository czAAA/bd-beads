import { describe, expect, it } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { createProject } from '../../domain/createProject'
import type { DeletedItem } from '../../domain/recentlyDeleted'
import type { SealedProject } from '../../domain/sealedProject'
import type { Motif } from '../../domain/shelf'
import { storedJsonOf } from '../../services/libraryFormats'
import { useLibrarySize } from './useLibrarySize'

const moth = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Moth', size: { width: 4, height: 4, unit: 'beads' } })
const sealed = { id: 's', name: 'Big', stored: 'x'.repeat(500) } as SealedProject
const rose: Motif = { id: 'm1', name: 'Rose', technique: 'loom', gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [], codes: {}, addedAt: 1 }
const gone: DeletedItem = { kind: 'motif', deletedAt: 1, motif: rose }

function setup(storage: { persisted?: boolean; usage?: number; quota?: number } = {}, shown = true) {
  const active = ref(shown)
  const failed = ref(false)
  const deleted = ref<DeletedItem[]>([])
  const size = effectScope().run(() =>
    useLibrarySize({
      projects: () => [moth],
      sealed: () => [sealed],
      shelf: () => [rose],
      deleted: () => deleted.value,
      persistentStorage: { persisted: async () => storage.persisted, persist: async () => undefined, estimate: async () => ({ usage: storage.usage, quota: storage.quota }) },
      saveFailed: () => failed.value,
      active: () => active.value,
    }),
  )!
  return { size, active, failed, deleted }
}

const settle = () => new Promise((resolve) => setTimeout(resolve))

describe('useLibrarySize (ticket 1319)', () => {
  it('sizes a Project by its stored JSON, a sealed one by its own, and adds the Shelf and Recently deleted to the total', () => {
    const { size, deleted } = setup()
    expect(size.projectBytes.value.get(moth.id)).toBe(storedJsonOf(moth).length)
    expect(size.projectBytes.value.get('s')).toBe(500)
    const withoutDeleted = size.total.value
    expect(withoutDeleted).toBe(storedJsonOf(moth).length + 500 + JSON.stringify(rose).length)
    deleted.value = [gone]
    expect(size.total.value).toBe(withoutDeleted + JSON.stringify(rose).length)
    expect(size.deletedBytes.value).toBe(JSON.stringify(rose).length)
  })

  it('reads whether the browser keeps it', async () => {
    const { size } = setup({ persisted: true })
    await settle()
    expect(size.persisted.value).toBe(true)
  })

  it('is pressed over 80% of the quota, and not before', async () => {
    const calm = setup({ usage: 50, quota: 100 })
    await settle()
    expect(calm.size.pressed.value).toBe(false)
    const tight = setup({ usage: 90, quota: 100 })
    await settle()
    expect(tight.size.pressed.value).toBe(true)
  })

  it('is pressed by a failed save, and not once a later save works', async () => {
    const { size, failed } = setup({ usage: 10, quota: 100 })
    await settle()
    failed.value = true
    await nextTick()
    expect(size.pressed.value).toBe(true)
    failed.value = false
    expect(size.pressed.value).toBe(false)
  })

  it('does not ask the browser while the page is not showing', async () => {
    const { size, active } = setup({ persisted: true, usage: 90, quota: 100 }, false)
    await settle()
    expect(size.persisted.value).toBeUndefined()
    expect(size.pressed.value).toBe(false)
    active.value = true
    await settle()
    expect(size.pressed.value).toBe(true)
  })
})
