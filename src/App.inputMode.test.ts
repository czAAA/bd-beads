import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import App from './App.vue'
import { createProject } from './domain/createProject'
import { saveProjects } from './services/libraryStore'
import { beadColor, pressBead } from './testUtils/beads'
import { en } from './i18n/en'
import { choosePanelOption } from './testUtils/choosePanelOption'
import { closePanel, openPanel } from './testUtils/pill'

/** Pen mode and Mouse mode (tickets 325, 326, 443): which pointer draws and which one moves the canvas, and the Menu's Input row that picks, which shows once a pen is seen.
 * What a pen, a finger and a choice change is in usePenInputMode, who draws in each mode in ProjectSurface. */

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'en')
})

afterEach(() => {
  document.body.innerHTML = ''
})

/** A device a pen has touched before, whose person chose Mouse mode. */
function mouseModeDevice() {
  localStorage.setItem('openbeads:pen-seen', 'yes')
  localStorage.setItem('openbeads:input-mode', 'mouse')
}

async function mountOpen() {
  saveProjects([createProject({ technique: 'loom', beadId: 'toho-cube-1.5mm', name: 'Sketch', size: { width: 6, height: 6, unit: 'beads' } })])
  const wrapper = mount(App, { attachTo: document.body })
  await flushPromises()
  return wrapper
}

const bead = (row: number, column: number) => ({ row, column })

/** The Menu's Input row (ticket 443): Pen | Mouse, which opens Menu first. */
async function inputRow(wrapper: Awaited<ReturnType<typeof mountOpen>>) {
  await openPanel(wrapper, 'strip-menu')
  return wrapper.find('[data-testid="menu-input-mode"]')
}
/** The value the row's picker shows, from its button's name ("Input: Pen"). */
const chosen = (row: Awaited<ReturnType<typeof inputRow>>) => (row.get('button[aria-haspopup]').attributes('aria-label') ?? '').split(': ')[1]

describe('the Input row in Menu', () => {
  it('is in Mouse mode when the person chose it, and choosing Pen switches it', async () => {
    mouseModeDevice()
    const wrapper = await mountOpen()
    expect(wrapper.find('[data-testid="pill-input-mode"]').exists()).toBe(false)
    const row = await inputRow(wrapper)
    expect(row.text()).toContain(en.panels.menu.input)
    expect(chosen(row)).toBe(en.panels.menu.mouse)

    await choosePanelOption(wrapper, 'menu-input-mode', 'pen')
    expect(chosen(await inputRow(wrapper))).toBe(en.panels.menu.pen)
  })
})

describe('a pen appearing', () => {
  it('is shown the Input row, in Pen mode, by the first pen stroke, which still draws', async () => {
    const wrapper = await mountOpen()
    await pressBead(wrapper, bead(1, 1), { pointerType: 'pen' })
    expect(beadColor(wrapper, bead(1, 1))).not.toBeNull()
    expect(chosen(await inputRow(wrapper))).toBe(en.panels.menu.pen)
    await closePanel(wrapper)

    // A finger resting on the screen no longer paints.
    await pressBead(wrapper, bead(3, 3), { pointerType: 'touch' })
    expect(beadColor(wrapper, bead(3, 3))).toBeNull()
  })
})
