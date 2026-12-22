import { computed, type ComputedRef } from 'vue'
import { useDevicePreferences } from '../../services/devicePreferences'

/** Kept on this device by `panel:section` id. A section that starts `folded` is folded until it is opened, any other
 * open until it is closed. */
export function usePanelSection(id: () => string, folded: () => boolean = () => false): { open: ComputedRef<boolean>; toggle: () => void } {
  const preferences = useDevicePreferences()
  const closed = preferences.get('panelSectionsClosed')
  const opened = preferences.get('panelSectionsOpened')
  /** The ids of the sections the other way from how they start. */
  const unlikeStart = () => (folded() ? opened : closed)
  const open = computed(() => unlikeStart().value.includes(id()) === folded())
  function toggle() {
    const list = unlikeStart()
    list.value = list.value.includes(id()) ? list.value.filter((each) => each !== id()) : [...list.value, id()]
  }
  return { open, toggle }
}
