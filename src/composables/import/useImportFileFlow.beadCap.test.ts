import { expect, it, vi } from 'vitest'
import { useImportFileFlow } from './useImportFileFlow'
import { createProject } from '../../domain/createProject'
import { projectNameOf } from '../../domain/layerRecord'
import { serializeProject } from '../../domain/projectFile'
import { en } from '../../i18n/en'
import { gzipJson } from '../../testUtils/gzipJson'
import { paintAt } from '../../testUtils/layers'

vi.mock('../../domain/openingLimits', async (original) => ({ ...(await original<typeof import('../../domain/openingLimits')>()), FILE_BEAD_CAP: 3 }))

it('holds the files together to the bead cap, and still takes a smaller one after the one that went past (ticket 1474)', async () => {
  const importProjects = vi.fn()
  const showToast = vi.fn()
  const flow = useImportFileFlow({
    importProjects,
    importShelf: () => Promise.resolve(0),
    importActivity: vi.fn(),
    importMotifFile: () => Promise.resolve(),
    openProject: vi.fn(),
    showToast,
    messages: () => en,
    locale: () => 'en',
  })
  const file = async (name: string, beads: number) => {
    const cells = Array.from({ length: beads }, (_each, column) => ({ row: 1, column }))
    return new File([await gzipJson(serializeProject(paintAt(createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name }), cells, '#e63746')))], `${name}.openbeads`)
  }

  await flow.onFiles([await file('Fox', 2), await file('Owl', 2), await file('Moth', 1)])

  expect(importProjects.mock.calls[0]![0].map(projectNameOf)).toEqual(['Fox', 'Moth'])
  expect(showToast.mock.calls[0]![1]).toContain('Owl.openbeads')
})
