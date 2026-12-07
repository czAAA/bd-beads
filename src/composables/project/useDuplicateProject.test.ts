import { describe, expect, it, vi } from 'vitest'
import { createProject } from '../../domain/createProject'
import { projectNameOf } from '../../domain/layerRecord'
import { withProjectName } from '../../domain/projectName'
import { en } from '../../i18n/en'
import { useDuplicateProject } from './useDuplicateProject'

const original = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Moth', size: { width: 4, height: 4, unit: 'beads' } })

function setup(project = original) {
  const added = vi.fn((projects) => projects.map((each: typeof original) => withProjectName(each, 'Moth 2')))
  const openProject = vi.fn()
  const showToast = vi.fn()
  const keepPicture = vi.fn(async () => undefined)
  const flow = useDuplicateProject({
    find: (id) => (id === project.id ? project : undefined),
    addProjects: added,
    pictureOf: async () => new Blob(['x']),
    keepPicture,
    openProject,
    showToast,
    messages: () => en,
    locale: () => 'en',
  })
  return { flow, added, openProject, showToast, keepPicture }
}

describe('useDuplicateProject (ticket 1315)', () => {
  it('adds a copy under a new id, opens nothing, and says so in a toast that can open it', async () => {
    const { flow, added, openProject, showToast } = setup()
    await flow.duplicate(original.id)
    const [copy] = added.mock.calls[0]![0]
    expect(copy.id).not.toBe(original.id)
    expect(projectNameOf(copy)).toBe('Moth')
    expect(openProject).not.toHaveBeenCalled()
    expect(showToast.mock.calls[0]![1]).toBe('Duplicated as “Moth 2”')
    showToast.mock.calls[0]![3].run()
    expect(openProject).toHaveBeenCalledWith(copy.id)
  })

  it('keeps the reference image picture under the copy', async () => {
    const withPicture = { ...original, referenceImage: {} } as typeof original
    const { flow, keepPicture } = setup(withPicture)
    await flow.duplicate(original.id)
    expect(keepPicture).toHaveBeenCalledTimes(1)
  })

  it('does nothing for a Project it does not hold', async () => {
    const { flow, added } = setup()
    await flow.duplicate('nope')
    expect(added).not.toHaveBeenCalled()
  })
})
