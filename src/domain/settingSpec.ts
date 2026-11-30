import { clamp } from './clamp'

// The one shape of a setting a registry entry describes (ADR 0078, ticket 0624): a Technique's (Drop) and a
// Frame shape's (Rounds, Part size, ...) alike, so one generic control edits any of them and a new one is an entry, not wiring.

/** One numbered setting of a Technique or a Frame shape: values only, never an expression (ADR 0078). */
export interface SettingSpec<Id extends string = string> {
  id: Id
  /** Its words' key: in the `weaveSettings` translations for a Technique's, in `frame.sizeSettings` for a Frame shape's. */
  labelKey: string
  min: number
  max: number
  /** How far one press moves it; the values it takes are its minimum and every step up from it. */
  step: number
  default: number
  /** The sizes offered at one press, where it offers any. */
  presets?: readonly number[]
  /** Whether a change of it can drop painted beads, so the weaver is asked first (a smaller Custom frame). */
  lossOnChange?: boolean
  /** Whether it changes where beads lie, so a Motif pastes only onto a layer with the same value (spec 1284). */
  shapesGrid?: boolean
}

/** The setting's value as it is kept: a whole number within its range on one of its steps, a value between two steps
 * the one below it; its default where there is none or it is no number. */
export function settingValue(setting: SettingSpec, value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) {
    return setting.default
  }
  const within = clamp(Math.round(value), setting.min, setting.max)
  return setting.min + Math.floor((within - setting.min) / setting.step) * setting.step
}
