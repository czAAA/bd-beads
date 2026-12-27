import { describe, expect, it } from 'vitest'
import { shallowRef } from 'vue'
import { createProject } from '../../domain/createProject'
import { frameOf, withRowMarks } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { moveToRow } from '../../domain/rowProgress'
import { withFrameGrid, frameGrid } from '../../testUtils/frameGrid'
import { FRAME_ID, frameIdIn } from '../../testUtils/frameId'
import { withLayers } from '../../testUtils/layerFields'
import { useRowThread } from './useRowThread'

const base = createProject({ technique: 'peyote', beadId: 'toho-cube-1.5mm', size: { width: 6, height: 5, unit: 'beads' } })
/** Every bead red but the ones named. */
const painted = (other: Record<string, string | null> = {}): Project =>
  withFrameGrid(base, frameGrid(base).map((cells, row) => cells.map((_, column) => ({ color: `${row}:${column}` in other ? other[`${row}:${column}`]! : '#e63746' }))))
const at = (row: number, project = painted()) => moveToRow(project, row, frameIdIn(project))

function shownAt(row = 2) {
  const project = shallowRef<Project | undefined>(at(row))
  const thread = useRowThread({ currentProject: () => project.value })
  thread.toggle(FRAME_ID)
  expect(thread.shown.value?.frame).toBe(FRAME_ID)
  return { project, thread }
}

describe('the thread shown through the current row (ticket 1519)', () => {
  it('is put away by the button in the needle\'s place, and by Escape, which then has nothing left to do', () => {
    const { thread } = shownAt()
    thread.toggle(FRAME_ID)
    expect(thread.shown.value).toBeUndefined()
    expect(thread.clear()).toBe(false)

    thread.toggle(FRAME_ID)
    expect(thread.clear()).toBe(true)
    expect(thread.shown.value).toBeUndefined()
  })

  it.each<[string, () => Project | undefined]>([
    ['Row done', () => at(3)],
    ['Back a row', () => at(1)],
    ['the row marks hidden', () => withRowMarks(at(2), FRAME_ID, false)],
    ['another color in the row', () => at(2, painted({ '3:0': '#2f6fed', '3:1': '#2f6fed' }))],
    ['a bead taken out of the row', () => at(2, painted({ '3:0': null, '3:1': null }))],
    ['another Drop', () => withLayers(at(2), { frame: { ...frameOf(at(2))!, techniqueSettings: { peyoteDrop: 2 } } })],
    ['another Project', () => ({ ...at(2), id: 'another' })],
    ['no Project', () => undefined],
  ])('goes with %s, and does not come back with the row', (_name, changed) => {
    const { project, thread } = shownAt()
    const was = project.value
    project.value = changed()
    expect(thread.shown.value).toBeUndefined()
    project.value = was
    expect(thread.shown.value).toBeUndefined()
  })

  it('stays while anything but that row changes', () => {
    const { project, thread } = shownAt()
    project.value = { ...at(2, painted({ '0:0': '#2f6fed' })), name: 'Renamed' } as Project
    expect(thread.shown.value).toBeDefined()
  })

  it('shows nothing where no needle stands', () => {
    // Two passes a line but the first: every row done.
    const thread = useRowThread({ currentProject: () => at(9) })
    thread.toggle(FRAME_ID)
    expect(thread.shown.value).toBeUndefined()
  })
})
