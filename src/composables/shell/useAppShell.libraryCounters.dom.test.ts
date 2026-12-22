import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { dayKey, type ActivityLog } from '../../domain/activityLog'
import { saveProjects } from '../../services/libraryStore'
import { mountShellPartsOn } from '../../testUtils/shellHost'
import { seedProject } from '../../testUtils/seedProject'

/** What the app shell feeds the library page's counters (tickets 1319, 1321, 1333): the library's sizes from every Project
 * it holds, and each Edit and Undo of the open Project counted on the Activity log beside the Save reminder's count. */

function memoryActivityLog() {
  let kept: ActivityLog = {}
  return { read: () => kept, write: (log: ActivityLog) => void (kept = log) }
}

const mounted: { wrapper: { unmount: () => void } }[] = []
function mountShell() {
  const shell = mountShellPartsOn({
    activityLog: memoryActivityLog(),
    persistentStorage: { persisted: async () => true, persist: async () => undefined, estimate: async () => ({ usage: 1, quota: 100 }) },
  })
  mounted.push(shell)
  return shell
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  for (const shell of mounted.splice(0)) shell.wrapper.unmount()
})

describe('the app shell feeds the library counters (ticket 1333)', () => {
  it("sizes every Project of the library, and asks the browser whether it keeps them only once the library page shows", async () => {
    const [moth, rose] = [seedProject(6, 6), seedProject(8, 8)]
    saveProjects([moth, rose])
    const { canvas, library } = mountShell()
    await flushPromises()
    const { librarySize } = library
    expect([...librarySize.projectBytes.value.keys()].sort()).toEqual([moth.id, rose.id].sort())
    expect(librarySize.total.value).toBe([...librarySize.projectBytes.value.values()].reduce((sum, bytes) => sum + bytes, 0))
    expect(librarySize.persisted.value).toBeUndefined()

    canvas.onOpenLibrary()
    await flushPromises()
    expect(librarySize.persisted.value).toBe(true)
  })

  it('counts a bead painted, and its Undo, on the Activity log under the open Project, as on the Save reminder', async () => {
    saveProjects([seedProject(6, 6)])
    const { canvas, library, shell } = mountShell()
    await flushPromises()
    const id = canvas.activeProject.value!.id
    const today = () => library.activity.log.value[dayKey(Date.now())]?.[id] ?? 0

    canvas.onCellPrimaryDown(1, 1)
    shell.endStroke()
    await flushPromises()
    expect(today()).toBe(1)
    expect(canvas.saveRing.value.beads).toBe(1)

    canvas.onUndo()
    await flushPromises()
    expect(today()).toBe(0)
    expect(canvas.saveRing.value.beads).toBe(0)
  })
})
