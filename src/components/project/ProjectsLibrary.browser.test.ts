import { afterEach, describe, expect, it } from 'vitest'
import { createProject } from '../../domain/createProject'
import type { Motif } from '../../domain/shelf'
import { mountAt, type Mounted } from '../../testUtils/browserFit'
import ProjectsLibrary from './ProjectsLibrary.vue'

// A tag's long name is cut with an ellipsis on one line and its pencil stays inside the tag (spec 1284, Shelf card), at
// the library's width on an iPad and on a phone.
const name = 'Grandmother’s cornflower bracelet for the summer fair, second try with a wider rim v2'
const project = createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name, size: { width: 24, height: 14, unit: 'beads' } })
const motif: Motif = { id: 'm', name: name.slice(0, 40), technique: 'loom', gridSettings: {}, beadId: 'toho-cube-1.5mm', cells: [{ row: 0, column: 0, color: '#e63746' }], codes: {}, addedAt: 0 }

let mounted: Mounted | undefined
afterEach(() => mounted?.unmount())

describe('ProjectsLibrary tags', () => {
  for (const width of [440, 320]) {
    it(`cuts a long name to one line and keeps each pencil inside its tag at ${width}px`, async () => {
      mounted = await mountAt(ProjectsLibrary, { projects: [project], shelf: [motif], activeProjectId: project.id }, { locale: 'en', width })
      const tags = [...mounted.root.querySelectorAll<HTMLElement>('.paper-tag')]
      expect(tags).toHaveLength(2)
      for (const tag of tags) {
        const shown = tag.querySelector<HTMLElement>('.editable-line__value')!
        const lineHeight = parseFloat(getComputedStyle(shown).lineHeight)
        expect(Math.round(shown.getBoundingClientRect().height / lineHeight)).toBe(1)
        expect(shown.scrollWidth).toBeGreaterThan(shown.clientWidth)
        const pencil = tag.querySelector<HTMLElement>('[data-testid$="-edit"]')!.getBoundingClientRect()
        expect(pencil.right).toBeLessThanOrEqual(tag.getBoundingClientRect().right)
      }
    })
  }
})
