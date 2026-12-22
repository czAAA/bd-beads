import { LOCALES } from './locale'

// The Worker and the app both read the names and the values here, so they agree (ADR 0014).

/** `device` is the theme's Match device, which travels as itself: each device still follows its own light or dark. */
const KEPT_SETTING_VALUES = {
  language: LOCALES,
  theme: ['device', 'light', 'dark', 'contrast'],
} as const

/** A device that still sends one is not refused for it, and its value is dropped. */
const RETIRED_SETTING_NAMES: readonly string[] = ['liftedPieces']

export type KeptSettingName = keyof typeof KEPT_SETTING_VALUES
export type KeptValue<N extends KeptSettingName> = (typeof KEPT_SETTING_VALUES)[N][number]

/** In the order they are listed. */
export const KEPT_SETTING_NAMES = Object.keys(KEPT_SETTING_VALUES) as KeptSettingName[]

/** `changedAt` is in epoch milliseconds. */
interface KeptSetting<N extends KeptSettingName> {
  value: KeptValue<N>
  changedAt: number
}

/** What a device sends, any of them. */
export type KeptSettings = { [N in KeptSettingName]?: KeptSetting<N> }

/** `unknown`: a value this build doesn't know (a newer build's on another device), held, but not for this device to
 * apply or replace. */
export type AccountSettings = { [N in KeptSettingName]?: KeptSetting<N> | 'unknown' }

export type DeviceSettings = { [N in KeptSettingName]: KeptValue<N> }

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** Undefined when its value is not one the setting takes or its time is not a time. */
function settingOf<N extends KeptSettingName>(name: N, sent: unknown): KeptSetting<N> | undefined {
  if (!isRecord(sent)) return undefined
  const { value, changedAt } = sent
  const known = (KEPT_SETTING_VALUES[name] as readonly KeptValue<N>[]).find((one) => one === value)
  if (known === undefined || typeof changedAt !== 'number' || !Number.isSafeInteger(changedAt) || changedAt < 0) return undefined
  return { value: known, changedAt }
}

/** False when it is not shaped as a setting. */
function readInto<N extends KeptSettingName>(into: KeptSettings, name: N, sent: unknown): boolean {
  const setting = settingOf(name, sent)
  if (setting) (into as { [K in N]?: KeptSetting<K> })[name] = setting
  return setting !== undefined
}

/** `{ settings: { <name>: { value, changedAt } } }`; undefined when the body is shaped otherwise, or names an
 * unknown setting or value. */
export function parseSettingsChanges(body: unknown): KeptSettings | undefined {
  if (!isRecord(body) || !isRecord(body.settings)) return undefined
  const changes: KeptSettings = {}
  for (const [name, sent] of Object.entries(body.settings)) {
    if (RETIRED_SETTING_NAMES.includes(name)) continue
    const known = KEPT_SETTING_NAMES.find((one) => one === name)
    if (!known || !readInto(changes, known, sent)) return undefined
  }
  return changes
}

/** Undefined when the answer holds none (the `settings` switch is off). A setting this build doesn't know is left
 * out, a value it doesn't know is `unknown`. */
export function parseAccountSettings(sent: unknown): AccountSettings | undefined {
  if (!isRecord(sent)) return undefined
  const settings: AccountSettings = {}
  for (const name of KEPT_SETTING_NAMES) {
    if (Object.hasOwn(sent, name) && !readInto(settings as KeptSettings, name, sent[name])) settings[name] = 'unknown'
  }
  return settings
}

/** Changed again, at another time, since `sent` left. */
export function changedSince(waiting: KeptSettings, sent: KeptSettings): KeptSettings {
  const left: KeptSettings = { ...waiting }
  for (const name of KEPT_SETTING_NAMES) {
    if (left[name]?.changedAt === sent[name]?.changedAt && left[name]?.value === sent[name]?.value) delete left[name]
  }
  return left
}

export interface SettingsStep {
  /** Every one that differs from the device's and is not waiting to be sent from here. */
  take: Partial<DeviceSettings>
  /** As of now, for the settings the account doesn't hold yet. */
  upload: KeptSettings
}

/** The account wins, except over a change made here and not yet sent (`waiting`), which the backend decides by its
 * time; a setting the account lacks is taken from the device, so a first sign-in uploads the device's own. */
export function settingsStep(account: AccountSettings, waiting: KeptSettings, device: DeviceSettings, now: number): SettingsStep {
  const step: SettingsStep = { take: {}, upload: {} }
  const settle = <N extends KeptSettingName>(name: N) => {
    const held = account[name] as KeptSetting<N> | 'unknown' | undefined
    if (waiting[name] || held === 'unknown') return
    if (held === undefined) (step.upload as { [K in N]?: KeptSetting<K> })[name] = { value: device[name], changedAt: now }
    else if (held.value !== device[name]) (step.take as { [K in N]?: KeptValue<K> })[name] = held.value
  }
  KEPT_SETTING_NAMES.forEach(settle)
  return step
}
