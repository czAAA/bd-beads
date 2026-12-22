import type { mount } from '@vue/test-utils'
import type { Locale } from '../domain/locale'
import type { Tool } from '../domain/tool'
import { chooseLanguage } from './chooseLanguage'

type Wrapper = ReturnType<typeof mount>

type Sheet = 'strip-project' | 'strip-menu' | 'strip-export'

/** The strip's button toggles, so an open panel is left alone. */
export async function openPanel(wrapper: Wrapper, dock: Sheet): Promise<void> {
  const button = wrapper.get(`[data-testid="${dock}"]`)
  const panelOpen = wrapper.find('[data-testid="panel-body"]').exists()
  if (!panelOpen || button.attributes('aria-expanded') !== 'true') {
    await button.trigger('click')
  }
  // With an empty library Menu opens on New Project; callers of this want its list.
  const back = wrapper.find('[data-testid="panel-back"]')
  if (back.exists() && dock === 'strip-menu') await back.trigger('click')
}

export async function closePanel(wrapper: Wrapper): Promise<void> {
  const lit = wrapper.find('[data-testid="strip-menu"][aria-expanded="true"], [data-testid="strip-project"][aria-expanded="true"]')
  if (lit.exists()) await lit.trigger('click')
}

export async function pickTool(wrapper: Wrapper, tool: Tool): Promise<void> {
  await wrapper.get(`[data-testid="pill-tool-${tool}"]`).trigger('click')
}

/** There is no Select all button. */
export async function selectAll(wrapper: Wrapper): Promise<void> {
  await pickTool(wrapper, 'select')
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true }))
  await wrapper.vm.$nextTick()
}

/** Unless it is already up. */
export async function openColorPopover(wrapper: Wrapper): Promise<void> {
  if (!wrapper.find('[data-testid="color-popover"]').exists()) {
    await wrapper.get('[data-testid="pill-color"]').trigger('click')
  }
}

/** Every Palette color is there, a recent one too. */
export async function pickColor(wrapper: Wrapper, colorId: string): Promise<void> {
  if (!wrapper.find(`[data-color-id="${colorId}"]`).exists()) await openColorPopover(wrapper)
  await wrapper.get(`[data-color-id="${colorId}"]`).trigger('click')
}

/** Via the project bar's button, or Menu's when a Project is open. */
export async function openNewProject(wrapper: Wrapper): Promise<void> {
  if (wrapper.find('[data-testid="bead-picker"]').exists()) {
    return
  }
  const row = wrapper.find('[data-testid="menu-new-project"]')
  if (row.exists()) {
    await row.trigger('click')
    return
  }
  const bar = wrapper.find('[data-testid="phone-bar-new-project"]')
  if (bar.exists()) {
    await bar.trigger('click')
    return
  }
  await openPanel(wrapper, 'strip-menu')
  await wrapper.get('[data-testid="menu-new-project"]').trigger('click')
}

/** The bar is disabled until then. */
export const armSelectionBar = () => new Promise((resolve) => setTimeout(resolve, 360))

export async function pressBar(wrapper: Wrapper, id: string): Promise<void> {
  await armSelectionBar()
  await wrapper.get(`[data-testid="context-bar-${id}"]`).trigger('click')
}

/** Clears the Selection and arms paste mode. */
export async function copySelection(wrapper: Wrapper): Promise<void> {
  await pressBar(wrapper, 'copy')
}

export async function rotate(wrapper: Wrapper): Promise<void> {
  await pressBar(wrapper, 'rotate')
}

/** The confirmation it raises is the caller's. */
export async function deleteAll(wrapper: Wrapper): Promise<void> {
  if (!wrapper.find('[data-testid="project-clear"]').exists()) await openPanel(wrapper, 'strip-project')
  await wrapper.get('[data-testid="project-clear"]').trigger('click')
}

export async function chooseAppLanguage(wrapper: Wrapper, locale: Locale): Promise<void> {
  await chooseLanguage(wrapper, locale)
}

/** Unless it is already up. */
export async function openSavedProjects(wrapper: Wrapper): Promise<void> {
  if (wrapper.find('[data-testid="library-page"]').exists()) {
    return
  }
  await openPanel(wrapper, 'strip-menu')
  await wrapper.get('[data-testid="menu-saved-projects"]').trigger('click')
}

export function toolState(wrapper: Wrapper, tool: Tool): { pressed: boolean; selected: boolean } {
  const tile = wrapper.get(`[data-testid="pill-tool-${tool}"]`)
  return { pressed: tile.attributes('aria-pressed') === 'true', selected: tile.classes().includes('icon-btn--selected') }
}

/** Closes the panel again, so the next canvas press isn't swallowed. */
export async function panelRead(wrapper: Wrapper, testId: string, opener: Sheet = 'strip-project'): Promise<{ exists: boolean; text: string }> {
  await openPanel(wrapper, opener)
  const element = wrapper.find(`[data-testid="${testId}"]`)
  const read = { exists: element.exists(), text: element.exists() ? element.text() : '' }
  await closePanel(wrapper)
  return read
}

/** Through Add another color's Custom color tab, or the Custom color picker where a host has that one. Enter takes
 * it. */
export async function chooseCustomColor(wrapper: Wrapper, hex: string): Promise<void> {
  if (!wrapper.find('[data-testid="custom-color-button"]').exists() && !wrapper.find('[data-testid="add-color-button"]').exists()) {
    await openColorPopover(wrapper)
  }
  if (wrapper.find('[data-testid="add-color-button"]').exists()) {
    if (!wrapper.find('[data-testid="add-color-popover"]').exists()) await wrapper.get('[data-testid="add-color-button"]').trigger('click')
    await wrapper.get('[data-testid="add-color-tabs"] [data-value="custom"]').trigger('click')
  } else await wrapper.get('[data-testid="custom-color-button"]').trigger('click')
  const field = wrapper.get<HTMLInputElement>('[data-testid="custom-color-hex"]')
  await field.setValue(hex)
  await field.trigger('keydown', { key: 'Enter' })
}
