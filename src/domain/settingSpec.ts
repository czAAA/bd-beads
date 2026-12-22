import { clamp } from './clamp'

// One shape for a Technique's setting and a Frame shape's, so one generic control edits any of them and a new one is an
// entry, not wiring (ADR 0078).

/** Values only, never an expression. */
export interface SettingSpec<Id extends string = string> {
  id: Id
  /** In the `weaveSettings` translations for a Technique's, in `frame.sizeSettings` for a Frame shape's. */
  labelKey: string
  min: number
  max: number
  /** The values it takes are its minimum and every step up from it. */
  step: number
  default: number
  /** A change of it can drop painted beads, so the weaver is asked first (a smaller Custom frame). */
  lossOnChange?: boolean
  /** It changes where beads lie, so a Motif pastes only onto a layer with the same value. */
  shapesGrid?: boolean
}

/** A value between two steps is the one below it; the default where there is none or it is no number. */
export function settingValue(setting: SettingSpec, value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) {
    return setting.default
  }
  const within = clamp(Math.round(value), setting.min, setting.max)
  return setting.min + Math.floor((within - setting.min) / setting.step) * setting.step
}
