import type { DevicePreferences } from '../../services/devicePreferences'
import type { PersistentStorage } from '../../services/persistentStorage'
import type { FlowDeps } from '../shell/flowDeps'

export interface StorageAskFlowDeps extends Pick<FlowDeps, 'messages' | 'showToast'> {
  persistentStorage: PersistentStorage
  devicePreferences: DevicePreferences
}

// Never on open or on creating a Project: once, at the first file or export, with no question of the app's first. A yes
// is said in a toast; a no says nothing, as the Save reminder carries the advice. Nothing here can fail a save.
export function useStorageAskFlow(deps: StorageAskFlowDeps) {
  const asked = deps.devicePreferences.get('storageNoteSeen')
  /** Whether a check is under way or has found nothing to ask, so later files don't repeat it. */
  let settled = false

  function onFileReached() {
    if (settled || asked.value) return
    settled = true
    void deps.persistentStorage.persisted().then((persisted) => {
      if (persisted === false) void ask()
    })
  }

  async function ask() {
    asked.value = true
    const answer = await deps.persistentStorage.persist()
    if (answer === undefined) return
    if (answer) deps.showToast('storage-kept', deps.messages().storage.keptToast, 'success')
  }

  return { onFileReached }
}
