import type { SettingSpec } from '../../domain/settingSpec'

/** In kebab case: `brickDrop` is `x-brick-drop`. */
export function settingTestid(prefix: string, setting: Pick<SettingSpec, 'id'>): string {
  return `${prefix}-${setting.id.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`
}
