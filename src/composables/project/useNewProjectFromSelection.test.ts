import { describe, expect, it, vi } from 'vitest'
import { en } from '../../i18n/en'
import { createProject } from '../../domain/createProject'
import { beadsOfLayer, projectNameOf } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import type { Selection } from '../../domain/selection'
import { paintAt } from '../../testUtils/layers'
import { useNewProjectFromSelection } from './useNewProjectFromSelection'

const RED = '#e63746'
const BLUE = '#2a5bd7'

function setup(selection: Selection | null = { top: 20, left: 20, rows: 4, columns: 4 }) {
  const source = paintAt(paintAt(createProject({ name: 'Rose', technique: 'loom', beadId: 'toho-cube-1.5mm' }), [{ row: 21, column: 22 }], BLUE), [{ row: 20, column: 20 }], RED)
  const addProjects = vi.fn((projects: Project[]) => projects)
  const openProject = vi.fn()
  const showToast = vi.fn()
  const flow = useNewProjectFromSelection({ currentProject: () => source, selection: () => selection ?? undefined, addProjects, openProject, showToast, messages: () => en, locale: () => 'en' })
  return { source, flow, addProjects, openProject, showToast }
}

describe('useNewProjectFromSelection (ticket 1316)', () => {
  it('adds a Project of exactly the selected beads, says so, and opens it from the toast', () => {
    const { flow, addProjects, openProject, showToast } = setup()
    expect(flow.refusal()).toBeUndefined()
    flow.make()
    const [made] = addProjects.mock.calls[0]![0]
    expect(beadsOfLayer(made!, 'canvas')).toEqual({ 0: { 0: RED }, 1: { 2: BLUE } })
    expect(made!.palette).toHaveLength(2)
    expect(projectNameOf(made!)).toBe('Rose')
    const [id, text, tone, action] = showToast.mock.calls[0]!
    expect([id, text, tone]).toEqual(['new-project-from-selection', '“Rose” is a new Project with 2 beads.', 'success'])
    action.run()
    expect(openProject).toHaveBeenCalledWith(made!.id)
  })

  it('takes nothing of a Selection with no bead, or none at all', () => {
    for (const selection of [{ top: 0, left: 0, rows: 3, columns: 3 }, null]) {
      const { flow, addProjects, showToast } = setup(selection)
      expect(flow.refusal()).toBe('empty')
      flow.make()
      expect(addProjects).not.toHaveBeenCalled()
      expect(showToast).not.toHaveBeenCalled()
    }
  })
})
