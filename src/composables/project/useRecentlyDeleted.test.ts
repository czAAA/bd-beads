import { describe, expect, it, vi } from 'vitest'
import { createProject } from '../../domain/createProject'
import { projectNameOf } from '../../domain/layerRecord'
import { type DeletedItem } from '../../domain/recentlyDeleted'
import type { Motif } from '../../domain/shelf'
import { memoryDeletedStore } from '../../services/deletedStore'
import { useRecentlyDeleted } from './useRecentlyDeleted'

const DAY = 24 * 60 * 60 * 1000
const motif: Motif = { id: 'm1', name: 'Rose', technique: 'loom', gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [{ row: 0, column: 0, color: '#e63746' }], codes: {}, addedAt: 1 }
const moth = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Moth', size: { width: 4, height: 4, unit: 'beads' } })

function setup(start: DeletedItem[] = [], clock = { now: 1_000_000 }) {
  const store = memoryDeletedStore(start)
  const addProjects = vi.fn()
  const restoreMotif = vi.fn(async () => true)
  const holds = vi.fn(() => false)
  const flow = useRecentlyDeleted({ store, addProjects, restoreMotif, holds, now: () => clock.now })
  return { flow, store, addProjects, restoreMotif, holds, clock }
}

describe('useRecentlyDeleted (ticket 1318)', () => {
  it('keeps a deleted Project in its stored form and a Motif, the newest first', async () => {
    const { flow, clock } = setup()
    await flow.loaded
    await flow.keepProjects([moth])
    clock.now += 1000
    await flow.keepMotif(motif)
    expect(flow.items.value.map((item) => item.kind)).toEqual(['motif', 'project'])
    expect(flow.projectIds()).toEqual([moth.id])
  })

  it('purges what is past 7 days when it starts, and keeps the rest', async () => {
    const now = 100 * DAY
    const old: DeletedItem = { kind: 'motif', deletedAt: now - 7 * DAY, motif: { ...motif, id: 'old' } }
    const fresh: DeletedItem = { kind: 'motif', deletedAt: now - DAY, motif }
    const { flow, store } = setup([old, fresh], { now })
    await flow.loaded
    expect(flow.items.value).toEqual([fresh])
    expect(await store.read()).toEqual([fresh])
  })

  it('restores a Project to the library as it was and lets go of it', async () => {
    const { flow, addProjects } = setup()
    await flow.keepProjects([moth])
    expect(await flow.restore(moth.id)).toBe(true)
    expect(projectNameOf(addProjects.mock.calls[0]![0][0])).toBe('Moth')
    expect(addProjects.mock.calls[0]![0][0].id).toBe(moth.id)
    expect(flow.items.value).toEqual([])
  })

  it('gives a restored Project a new id when the library holds one by it again', async () => {
    const { flow, addProjects, holds } = setup()
    await flow.keepProjects([moth])
    holds.mockReturnValue(true)
    await flow.restore(moth.id)
    expect(addProjects.mock.calls[0]![0][0].id).not.toBe(moth.id)
  })

  it('leaves a Motif whose section is full where it is', async () => {
    const { flow, restoreMotif } = setup()
    await flow.keepMotif(motif)
    restoreMotif.mockResolvedValueOnce(false)
    expect(await flow.restore('m1')).toBe(false)
    expect(flow.items.value).toHaveLength(1)
    expect(await flow.restore('m1')).toBe(true)
    expect(flow.items.value).toEqual([])
  })

  it('deletes one for good, or everything', async () => {
    const { flow } = setup()
    await flow.keepProjects([moth])
    await flow.keepMotif(motif)
    await flow.drop('m1')
    expect(flow.items.value.map((item) => item.kind)).toEqual(['project'])
    await flow.empty()
    expect(flow.items.value).toEqual([])
  })
})
