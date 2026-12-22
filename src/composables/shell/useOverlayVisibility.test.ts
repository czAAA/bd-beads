import { nextTick } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { FrameId } from '../../domain/grid'
import { useOverlayVisibility } from './useOverlayVisibility'

function setup() {
  const selectProject = vi.fn()
  return { selectProject, ...useOverlayVisibility({ selectProject }) }
}

describe('useOverlayVisibility', () => {
  it('starts with every overlay closed', () => {
    const overlays = setup()
    expect(overlays.openPanel.value).toBeNull()
    expect(overlays.menuOpensOnForm.value).toBe(false)
    expect(overlays.phoneSavedProjectsOpen.value).toBe(false)
  })

  it('holds the Project file only in the strip\'s Export panel, not from a margin sheet, the Selection bar or Export this Frame… (ticket 1343)', () => {
    const overlays = setup()
    overlays.onSelectPanel('export')
    expect(overlays.exportHoldsProject.value).toBe(true)
    overlays.onOpenExport('margin-export')
    expect(overlays.exportHoldsProject.value).toBe(false)
    overlays.onOpenSelectionExport()
    expect(overlays.exportHoldsProject.value).toBe(false)
    overlays.showFrameExport('second' as FrameId)
    expect(overlays.exportedFrame.value).toBe('second')
    expect(overlays.exportHoldsProject.value).toBe(false)
    overlays.openPanel.value = null
    overlays.showExport('strip-export')
    expect(overlays.exportHoldsProject.value).toBe(true)
  })

  it('opens a panel from its strip button, and closes it on the same button again', () => {
    const { openPanel, onSelectPanel } = setup()
    onSelectPanel('menu')
    expect(openPanel.value).toBe('menu')
    onSelectPanel('menu')
    expect(openPanel.value).toBeNull()
  })

  it('hangs the Export panel from the button that opened it, the strip\'s or the margin sheet\'s (ticket 0657)', () => {
    const { openPanel, exportOpener, onSelectPanel, onOpenExport } = setup()
    onOpenExport('margin-export')
    expect([openPanel.value, exportOpener.value]).toEqual(['export', 'margin-export'])
    onSelectPanel('export')
    expect([openPanel.value, exportOpener.value]).toEqual(['export', 'strip-export'])
    onSelectPanel('export')
    expect(openPanel.value).toBeNull()
    onOpenExport('margin-export')
    onOpenExport('margin-export')
    expect(openPanel.value).toBeNull()
  })

  it('exports the Frame whose sheet\'s Export opened the panel, and no Frame once it is gone or another button opens it (ticket 1220)', () => {
    const { openPanel, exportFrame, onOpenExport, onSelectPanel } = setup()
    onOpenExport('margin-export', 'second' as FrameId)
    expect([openPanel.value, exportFrame.value]).toEqual(['export', 'second'])
    onOpenExport('margin-export', 'third' as FrameId)
    expect([openPanel.value, exportFrame.value]).toEqual(['export', 'third'])
    onOpenExport('margin-export', 'third' as FrameId)
    expect([openPanel.value, exportFrame.value]).toEqual([null, undefined])
    onOpenExport('margin-export', 'second' as FrameId)
    onSelectPanel('export')
    expect([openPanel.value, exportFrame.value]).toEqual(['export', undefined])
  })

  it('hangs the Export panel from the Selection bar scoped to the Selection, and is the Frame\'s again from any other button or once closed (ticket 1210)', () => {
    const { openPanel, exportOpener, exportScope, onOpenExport, onOpenSelectionExport } = setup()
    onOpenSelectionExport()
    expect([openPanel.value, exportOpener.value, exportScope.value]).toEqual(['export', 'context-bar-export', 'selection'])
    onOpenExport('strip-export')
    expect([openPanel.value, exportOpener.value, exportScope.value]).toEqual(['export', 'strip-export', 'frame'])
    onOpenSelectionExport()
    onOpenSelectionExport()
    expect([openPanel.value, exportScope.value]).toEqual([null, 'frame'])
  })

  it('opens Export from the Project panel as the strip\'s button does, on no row (tickets 0843, 0956)', () => {
    const { openPanel, exportOpener, exportChoice, onSelectPanel, showExport } = setup()
    showExport('strip-export', 'png')
    openPanel.value = 'project'
    onSelectPanel('export')
    expect([openPanel.value, exportOpener.value, exportChoice.value]).toEqual(['export', 'strip-export', undefined])
  })

  it('shows Export from what leads to it with no Frame, never closing it (ticket 0847)', () => {
    const { openPanel, exportOpener, exportChoice, showExport } = setup()
    showExport('strip-export', 'png')
    showExport('strip-export', 'png')
    expect([openPanel.value, exportOpener.value, exportChoice.value]).toEqual(['export', 'strip-export', 'png'])
  })

  it('switches straight to another panel from a different strip button', () => {
    const { openPanel, onSelectPanel } = setup()
    onSelectPanel('project')
    onSelectPanel('menu')
    expect(openPanel.value).toBe('menu')
  })

  it('opens Menu on the form for the bar button, and forgets it once the panel is gone or swapped', async () => {
    const { openPanel, menuOpensOnForm, openMenuOnForm } = setup()
    openMenuOnForm()
    expect(openPanel.value).toBe('menu')
    expect(menuOpensOnForm.value).toBe(true)
    openPanel.value = null
    await nextTick()
    expect(menuOpensOnForm.value).toBe(false)
  })

  it('opens the picked Project and closes both the Saved Projects sheet and the Project panel', () => {
    const { selectProject, openPanel, phoneSavedProjectsOpen, onSelectProjectFromPhoneDrawer } = setup()
    openPanel.value = 'project'
    phoneSavedProjectsOpen.value = true

    onSelectProjectFromPhoneDrawer('abc')

    expect(selectProject).toHaveBeenCalledWith('abc', expect.any(Function))
    // The sheets stay until the selection lands (a confirmation may come first, ticket 232).
    expect(phoneSavedProjectsOpen.value).toBe(true)
    selectProject.mock.calls[0]![1]!()
    expect(phoneSavedProjectsOpen.value).toBe(false)
    expect(openPanel.value).toBeNull()
  })

  it('opens Menu on the Sign in Subpanel, or on its own list, until the panel is gone or swapped (ticket 0078)', async () => {
    const overlays = setup()
    overlays.openMenuOnSignIn()
    expect([overlays.openPanel.value, overlays.menuOpensOnForm.value, overlays.signInOpen.value]).toEqual(['menu', true, true])
    overlays.onSelectPanel('project')
    expect([overlays.menuOpensOnForm.value, overlays.signInOpen.value]).toEqual([false, false])

    overlays.openMenuOnAccount()
    expect([overlays.openPanel.value, overlays.menuOpensOnList.value, overlays.signInOpen.value]).toEqual(['menu', true, false])
    overlays.onSelectPanel('menu')
    expect([overlays.openPanel.value, overlays.menuOpensOnList.value]).toEqual([null, false])
  })

  it('opens Menu on the Keyboard shortcuts Subpanel, and `?` again closes it, until the panel is gone or swapped (ticket 1159)', () => {
    const overlays = setup()
    overlays.toggleMenuOnShortcuts()
    expect([overlays.openPanel.value, overlays.shortcutsOpen.value]).toEqual(['menu', true])
    overlays.toggleMenuOnShortcuts()
    expect([overlays.openPanel.value, overlays.shortcutsOpen.value]).toEqual([null, false])

    overlays.toggleMenuOnShortcuts()
    overlays.onSelectPanel('project')
    expect([overlays.openPanel.value, overlays.shortcutsOpen.value]).toEqual(['project', false])
  })
})
