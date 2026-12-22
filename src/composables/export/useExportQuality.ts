import type { Ref } from 'vue'
import type { ExportQuality } from '../../domain/exportQuality'
import { useDevicePreferences } from '../../services/devicePreferences'

export function useExportQuality(): Ref<ExportQuality> {
  return useDevicePreferences().get('exportQuality')
}
