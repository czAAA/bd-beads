import { describe, expect, it, vi } from 'vitest'
import type { CreateProjectInput } from '../../domain/createProject'
import type { Project } from '../../domain/project'
import { starterById } from '../../domain/starters'
import { useNewProjectFlow } from './useNewProjectFlow'
import { beadsOfLayer, frameOf } from '../../domain/layerRecord'
import { layersView } from '../../testUtils/layerFields'
import { en } from '../../i18n/en'

const draft: CreateProjectInput = {
  technique: 'loom',
  beadId: 'toho-cube-1.5mm',
  size: { width: 3, height: 2, unit: 'beads' },
}

function setup(names: string[] = []) {
  const deps = { addProject: vi.fn<(project: Project) => void>(), projectNames: () => names, messages: () => en }
  return { deps, flow: useNewProjectFlow(deps) }
}

describe('useNewProjectFlow', () => {
  it('creates a blank Project from the form', () => {
    const { deps, flow } = setup()
    flow.onCreateProject(draft)
    expect(deps.addProject).toHaveBeenCalledOnce()
    expect(layersView(deps.addProject.mock.calls[0][0])).toMatchObject({ frame: { columns: 3, rows: 2 } })
  })

  it("gives a Project made without the form this device's maker's name (ticket 1383)", () => {
    const { deps } = setup()
    const flow = useNewProjectFlow({ ...deps, makerName: () => 'Ada' })
    flow.onCreateFirstProject()
    flow.onCreateFromStarter(starterById('triangle'), { name: 'Sun', beadId: 'miyuki/delica/11-0', background: 0, sizes: { rounds: 10 } })
    expect(deps.addProject.mock.calls.map(([project]) => project.makerName)).toEqual(['Ada', 'Ada'])
  })

  it('creates a Project from a Starter, its design in the Frame (ticket 0596)', () => {
    const { deps, flow } = setup()
    flow.onCreateFromStarter(starterById('triangle'), { name: 'Sun', beadId: 'miyuki/delica/11-0', background: 0, sizes: { rounds: 10 } })
    const created = deps.addProject.mock.calls[0][0]
    expect(layersView(created)).toMatchObject({ name: 'Sun', frame: { shape: 'triangle', settings: { rounds: 10 } } })
    expect(Object.keys(frameOf(created)!.beads).length).toBeGreaterThan(0)
  })

  it('creates a Canvas, with no Frame, when the form states no size', () => {
    const { deps, flow } = setup()
    flow.onCreateProject({ technique: 'loom', beadId: 'toho-cube-1.5mm' })
    const created = deps.addProject.mock.calls[0][0]
    expect(frameOf(created)).toBeUndefined()
    expect(beadsOfLayer(created, 'canvas')).toEqual({})
  })

  it('names a Project left unnamed "Project 1", then the next free number, never the Bead (ticket 0866)', () => {
    const { deps, flow } = setup(['Project 1', 'Moth'])
    expect(flow.unnamedName()).toBe('Project 2')
    flow.onCreateProject({ ...draft, name: '  ' })
    flow.onCreateProject({ ...draft, name: 'Owl' })
    expect(deps.addProject.mock.calls.map(([created]) => layersView(created).name)).toEqual(['Project 2', 'Owl'])
  })

  it('makes the first Project in peyote on Delica 11/0, the piece the Homepage shows, through Create Project (tickets 0866, 0945)', () => {
    const { deps, flow } = setup()
    flow.onCreateFirstProject()
    const created = deps.addProject.mock.calls[0][0]
    expect(layersView(created)).toMatchObject({ name: 'Project 1', technique: 'peyote', beadId: 'miyuki/delica/11-0' })
    expect(frameOf(created)).toBeUndefined()
  })
})
