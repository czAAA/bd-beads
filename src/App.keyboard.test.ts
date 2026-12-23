import { createProject } from './domain/createProject'
import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import App from './App.vue'
import { saveProjects } from './services/libraryStore'

/** Landmarks and the Tab stops (ticket 159; `accessibility.md`). */

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'en')
})

async function openProject(columns = 6, rows = 4) {
  saveProjects([createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', size: { width: columns, height: rows, unit: 'beads' } })])
  return mount(App, { attachTo: document.body })
}

describe('Landmarks (tickets 159, 0856)', () => {
  it('has one main and one banner', async () => {
    const wrapper = await openProject()

    expect(wrapper.find('main').find('[data-testid="project-surface"]').exists()).toBe(true)
    // One main and one banner (ticket 0856): the Canvas strip is a header outside main, the footer inside it.
    expect(wrapper.findAll('main')).toHaveLength(1)
    expect(wrapper.find('main').find('[data-testid="canvas-footer"]').exists()).toBe(true)
    expect(wrapper.findAll('header').map((header) => header.attributes('data-testid'))).toEqual(['canvas-strip'])
    expect(wrapper.get('[data-testid="canvas-strip"]').element.closest('main')).toBeNull()
  })
})

describe('Tab visits the strip, the Tool pill, then the Frame\'s sheet (tickets 563, 1223, ADR 0075)', () => {
  it('reaches one stop per strip section, one in the Tool pill, then the Frame\'s sheet', async () => {
    const wrapper = await openProject()
    const stops = [...document.querySelectorAll<HTMLElement>('button, a[href]')].filter((el) => el.tabIndex === 0 && !el.closest('[aria-hidden="true"]'))
    const regions = stops.map((el) => el.closest('[data-testid="canvas-strip"], [data-testid="tool-pill"], [data-testid="margin-sheet"], [data-testid="context-bar"]')?.getAttribute('data-testid'))

    expect(regions.slice(0, 5)).toEqual(['canvas-strip', 'canvas-strip', 'canvas-strip', 'tool-pill', 'margin-sheet'])
    expect(stops[3]!.getAttribute('data-testid')).toBe('pill-tool-paint')
    wrapper.unmount()
  })
})
