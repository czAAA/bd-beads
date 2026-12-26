import { computed, type ComputedRef, type Ref } from 'vue'
import type { PrintChoices } from '../../rendering/printText'
import { useDevicePreferences } from '../../services/devicePreferences'

export function usePrintChoices(): { cover: Ref<boolean>; blackAndWhite: Ref<boolean>; emptyGrid: Ref<boolean>; largeBeads: Ref<boolean>; wordChart: Ref<boolean>; choices: ComputedRef<PrintChoices> } {
  const preferences = useDevicePreferences()
  const cover = preferences.get('printCover')
  const blackAndWhite = preferences.get('printBlackAndWhite')
  const emptyGrid = preferences.get('printEmptyGrid')
  const largeBeads = preferences.get('printLargeBeads')
  const wordChart = preferences.get('printWordChart')
  const choices = computed(() => ({ cover: cover.value, blackAndWhite: blackAndWhite.value, emptyGrid: emptyGrid.value, largeBeads: largeBeads.value, wordChart: wordChart.value }))
  return { cover, blackAndWhite, emptyGrid, largeBeads, wordChart, choices }
}
