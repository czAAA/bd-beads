import { ref } from 'vue'
import { fillBlanks } from '../../domain/fillBlanks'
import type { FlowDeps } from '../shell/flowDeps'

export interface LibraryEntry {
  id: string
  name: string
  /** Set when the Project is over the size gate: picking it warns first. */
  gatedBeads?: number
}

export interface SavedProjectConfirmsDeps extends Pick<FlowDeps, 'currentProject' | 'messages' | 'showToast' | 'dialogs'> {
  findProject: (id: string) => LibraryEntry | undefined
  openProject: (id: string) => void
  /** Only a refused last write makes a switch ask first. */
  saveFailed: () => boolean
  /** False when the device refused it. */
  saveNow: () => Promise<boolean>
  /** Under 1024px the strip shows no Project name: an open then says the name in a toast. */
  nameHidden: () => boolean
}

/** A pick opens at once, and asks "Switch Project?" only when the last save failed, as nothing else can be lost.
 * Deps are lazy. */
export function useSavedProjectConfirms(deps: SavedProjectConfirmsDeps) {
  const dialogs = deps.dialogs

  /** Picked while the last save failed, until the person answers. */
  const pendingSwitch = dialogs.question<LibraryEntry>('switch-project')

  /** Over the size gate, until the person opens it anyway or not. */
  const pendingLargeOpen = dialogs.question<LibraryEntry>('open-large-project')

  /** Runs once a confirmed switch has opened its Project (the phone drawer puts its sheets away). */
  let afterSwitch: (() => void) | undefined

  function open(entry: LibraryEntry) {
    deps.openProject(entry.id)
    if (deps.nameHidden()) deps.showToast('opened', fillBlanks(deps.messages().panels.project.openedToast, { name: entry.name }), 'info')
  }

  /** Whether Save first was tried and the device refused it too. */
  const switchSaveRefused = ref(false)

  /** A Project over the size gate asks whether to open it anyway in place of "Switch Project?". `opened` runs once
   * the Project is showing (or already was). */
  function onRequestSwitch(id: string, opened?: () => void) {
    const current = deps.currentProject()
    if (current?.id === id) {
      opened?.()
      return
    }
    const entry = deps.findProject(id)
    if (entry?.gatedBeads !== undefined) {
      afterSwitch = opened
      pendingLargeOpen.value = entry
      return
    }
    if (!entry) {
      if (current) return
      deps.openProject(id)
      opened?.()
      return
    }
    if (!current || !deps.saveFailed()) {
      open(entry)
      opened?.()
      return
    }
    switchSaveRefused.value = false
    afterSwitch = opened
    pendingSwitch.value = entry
  }

  function onCancelSwitch() {
    pendingSwitch.value = undefined
    afterSwitch = undefined
  }

  function onConfirmSwitch() {
    const picked = pendingSwitch.value
    const opened = afterSwitch
    pendingSwitch.value = undefined
    afterSwitch = undefined
    if (picked) {
      open(picked)
      opened?.()
    }
  }

  function onCancelLargeOpen() {
    pendingLargeOpen.value = undefined
    afterSwitch = undefined
  }

  function onConfirmLargeOpen() {
    const picked = pendingLargeOpen.value
    const opened = afterSwitch
    pendingLargeOpen.value = undefined
    afterSwitch = undefined
    if (picked) {
      open(picked)
      opened?.()
    }
  }

  /** The switch goes ahead only once the save gets through; otherwise the question says it didn't. */
  async function onSaveBeforeSwitch() {
    switchSaveRefused.value = !(await deps.saveNow())
    if (!switchSaveRefused.value) onConfirmSwitch()
  }

  return {
    pendingSwitch,
    pendingLargeOpen,
    switchSaveRefused,
    onRequestSwitch,
    onCancelSwitch,
    onConfirmSwitch,
    onSaveBeforeSwitch,
    onCancelLargeOpen,
    onConfirmLargeOpen,
  }
}
