import { reactive } from 'vue'
import type { DeviceSettings, KeptSettingName, KeptValue } from '../domain/keptSettings'
import type { DeviceSettingControls } from '../composables/shell/useKeptSettings'

/** A test changes `shown` as the Menu would; the account flow reads and sets through `controls`; `sets` lists every
 * value set through them, oldest first. */
export function memoryDeviceSettings(start: Partial<DeviceSettings> = {}): { shown: DeviceSettings; sets: Partial<DeviceSettings>[]; controls: DeviceSettingControls } {
  const shown = reactive<DeviceSettings>({ language: 'en', theme: 'device', ...start })
  const sets: Partial<DeviceSettings>[] = []
  const control = <N extends KeptSettingName>(name: N) => ({
    value: () => shown[name] as KeptValue<N>,
    set: (value: KeptValue<N>) => {
      sets.push({ [name]: value })
      ;(shown as { [K in N]: KeptValue<K> })[name] = value
    },
  })
  return { shown, sets, controls: { language: control('language'), theme: control('theme') } }
}
