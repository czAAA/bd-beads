import { computed, ref, watch, type Ref } from 'vue'
import type { FrameId } from '../../domain/grid'
import type { ExportChoice, ExportOpener, ExportScope, OpenPanel } from './openPanel'

export function useOverlayVisibility(deps: { selectProject: (id: string, opened?: () => void) => void; openPanel?: Ref<OpenPanel | null> }) {
  const openPanel = deps.openPanel ?? ref<OpenPanel | null>(null)

  const exportOpener = ref<ExportOpener>('strip-export')
  /** None from a button or the Project panel's Export row. */
  const exportChoice = ref<ExportChoice>()
  /** The Frame's again as soon as the panel is gone. */
  const exportScope = ref<ExportScope>('frame')
  /** The one whose sheet's Export button opened the panel; none where nothing names a Frame, the Last edited Frame
   * then. */
  const exportFrame = ref<FrameId>()
  const exportPick = ref<FrameId>()
  /** The strip's panel about that Frame alone, with no Project file. */
  const exportAboutFrame = ref(false)
  /** Only the panel the strip's button opens also exports the whole Project as a Project file. */
  const exportHoldsProject = computed(() => exportOpener.value === 'strip-export' && exportScope.value === 'frame' && !exportFrame.value && !exportAboutFrame.value)
  /** None means the Last edited Frame. */
  const exportedFrame = computed(() => exportPick.value ?? exportFrame.value)
  watch(openPanel, (sheet) => {
    if (sheet !== 'export') {
      exportScope.value = 'frame'
      exportFrame.value = undefined
      exportPick.value = undefined
      exportAboutFrame.value = false
    }
  }, { flush: 'sync' })

  function onSelectPanel(sheet: OpenPanel) {
    if (sheet === 'export') return onOpenExport('strip-export')
    openPanel.value = openPanel.value === sheet ? null : sheet
  }

  /** Pressing the button the panel hangs from again closes it; the other one moves it there. */
  function onOpenExport(from: ExportOpener, frame?: FrameId) {
    if (openPanel.value === 'export' && exportOpener.value === from && exportFrame.value === frame) openPanel.value = null
    else showExport(from, undefined, frame)
  }

  /** Pressed again it closes. */
  function onOpenSelectionExport() {
    if (openPanel.value === 'export' && exportScope.value === 'selection') return void (openPanel.value = null)
    showExport('context-bar-export')
    exportScope.value = 'selection'
  }

  /** Opened, never closed, by what leads to it from no Frame. */
  function showExport(from: ExportOpener, choice?: ExportChoice, frame?: FrameId) {
    exportOpener.value = from
    exportFrame.value = frame
    exportPick.value = undefined
    exportAboutFrame.value = false
    exportChoice.value = choice
    exportScope.value = 'frame'
    openPanel.value = 'export'
  }

  function showFrameExport(frame: FrameId) {
    showExport('strip-export')
    exportPick.value = frame
    exportAboutFrame.value = true
  }

  /** Clears once the panel is gone or swapped. */
  const projectOpensOnStarters = ref(false)
  watch(openPanel, (sheet) => {
    if (sheet !== 'project') projectOpensOnStarters.value = false
  }, { flush: 'sync' })

  function openProjectOnStarters() {
    projectOpensOnStarters.value = true
    openPanel.value = 'project'
  }

  /** On New Project, or on Saved Projects when `phoneSavedProjectsOpen` is set with it. Clears once the panel is
   * gone or swapped. */
  const menuOpensOnForm = ref(false)
  watch(openPanel, (sheet) => {
    if (sheet !== 'menu') menuOpensOnForm.value = false
  }, { flush: 'sync' })

  function openMenuOnForm() {
    menuOpensOnForm.value = true
    openPanel.value = 'menu'
  }

  const phoneSavedProjectsOpen = ref(false)
  watch(openPanel, () => {
    phoneSavedProjectsOpen.value = false
  }, { flush: 'sync' })

  function openMenuOnSavedProjects() {
    menuOpensOnForm.value = true
    openPanel.value = 'menu'
    phoneSavedProjectsOpen.value = true
  }

  /** Whether Menu's subpanel is Sign in, and whether Menu opens on its own list whatever the library holds. Both
   * clear once the panel is gone or swapped. */
  const signInOpen = ref(false)
  const menuOpensOnList = ref(false)
  watch(openPanel, () => {
    signInOpen.value = false
    menuOpensOnList.value = false
  }, { flush: 'sync' })

  /** Back from Google refused. */
  function openMenuOnSignIn() {
    menuOpensOnForm.value = true
    openPanel.value = 'menu'
    signInOpen.value = true
  }

  /** Back from Google signed in: Account is the list's first section. */
  function openMenuOnAccount() {
    openPanel.value = 'menu'
    menuOpensOnList.value = true
  }

  const shortcutsOpen = ref(false)
  watch(openPanel, () => {
    shortcutsOpen.value = false
  }, { flush: 'sync' })

  /** Closes only the Menu it opened there. */
  function toggleMenuOnShortcuts() {
    if (openPanel.value === 'menu' && shortcutsOpen.value) return void (openPanel.value = null)
    openPanel.value = 'menu'
    shortcutsOpen.value = true
  }

  function onSelectProjectFromPhoneDrawer(id: string) {
    deps.selectProject(id, () => {
      phoneSavedProjectsOpen.value = false
      openPanel.value = null
    })
  }

  return {
    openPanel,
    onSelectPanel,
    exportOpener,
    onOpenExport,
    showExport,
    showFrameExport,
    exportChoice,
    exportScope,
    exportFrame,
    exportPick,
    exportedFrame,
    exportHoldsProject,
    projectOpensOnStarters,
    openProjectOnStarters,
    onOpenSelectionExport,
    menuOpensOnForm,
    openMenuOnForm,
    openMenuOnSavedProjects,
    phoneSavedProjectsOpen,
    onSelectProjectFromPhoneDrawer,
    signInOpen,
    menuOpensOnList,
    openMenuOnSignIn,
    openMenuOnAccount,
    shortcutsOpen,
    toggleMenuOnShortcuts,
  }
}
