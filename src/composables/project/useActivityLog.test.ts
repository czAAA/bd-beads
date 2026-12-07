import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { withColors } from '../../domain/canvas'
import type { ActivityLog } from '../../domain/activityLog'
import type { Project } from '../../domain/project'
import type { ActivityLogStore } from '../../services/activityLogStore'
import { bareProject, withLayers } from '../../testUtils/layerFields'
import { useActivityLog } from './useActivityLog'

const painted = (count: number) => withColors({}, Array.from({ length: count }, (_, column) => ({ row: 0, column, color: '#e63746' })))

function setup(stored: ActivityLog = {}, open: Project | null = bareProject({}), clock = new Date(2026, 11, 7, 10).getTime()) {
  let kept = stored
  const store: ActivityLogStore = { read: () => kept, write: (next) => void (kept = next) }
  let now = clock
  const activity = useActivityLog({ currentProject: () => open ?? undefined, store, now: () => now })
  return { activity, kept: () => kept, at: (time: number) => void (now = time) }
}

describe('useActivityLog (ticket 1321)', () => {
  const empty = bareProject({})
  const five = withLayers(empty, { beads: painted(5) })

  it('counts an Edit and Redo on today, takes off Undo, and keeps it on the device', () => {
    const { activity, kept } = setup()
    activity.count(empty, five, 1)
    activity.count(five, empty, -1)
    activity.count(empty, five, 1)
    activity.count(five, withLayers(five, { beads: painted(7) }), 1)
    expect(kept()).toEqual({ '2026-12-07': { test: 7 } })
    expect(activity.log.value).toEqual(kept())
  })

  it('counts a later day on its own', () => {
    const { activity, kept, at } = setup()
    activity.count(empty, five, 1)
    at(new Date(2026, 11, 8, 9).getTime())
    activity.count(five, withLayers(five, { beads: painted(7) }), 1)
    expect(kept()).toEqual({ '2026-12-07': { test: 5 }, '2026-12-08': { test: 2 } })
  })

  it('counts nothing with no open Project or no changed bead', () => {
    const none = setup({}, null)
    none.activity.count(empty, five, 1)
    expect(none.kept()).toEqual({})
    const same = setup()
    same.activity.count(five, five, 1)
    expect(same.kept()).toEqual({})
  })

  it('reads what a reload kept and merges an imported log', () => {
    const { activity, kept } = setup({ '2026-12-06': { test: 4 } })
    expect(activity.log.value).toEqual({ '2026-12-06': { test: 4 } })
    activity.imported({ '2026-12-06': { test: 9 }, '2026-12-05': { other: 1 } })
    expect(kept()).toEqual({ '2026-12-06': { test: 9 }, '2026-12-05': { other: 1 } })
  })

  it('keeps the first-open day once, the day it first runs, so "Last year" starts its month (ticket 1327)', () => {
    const since = ref<string | null>(null)
    const store: ActivityLogStore = { read: () => ({}), write: () => {} }
    const first = useActivityLog({ currentProject: () => undefined, store, since, now: () => new Date(2026, 11, 7, 10).getTime() })
    expect(since.value).toBe('2026-12-07')
    expect(first.since.value).toBe('2026-12-07')
    useActivityLog({ currentProject: () => undefined, store, since, now: () => new Date(2027, 2, 1, 10).getTime() })
    expect(since.value).toBe('2026-12-07')
  })
})
