import type { Bead } from './beads'
import type { Technique } from './weave'
import { sizeOf, type FrameSheet } from './canvas'
import { frameSizeMm } from './frameShape'
import { computeGridDimensions, rotationSwapsAxes, toMillimeters, type GridDimensions, type SizeUnit, type FrameRef } from './grid'
import { decimalSign } from './formatNumber'
import type { Locale } from './locale'
import { laidTurnOf } from './framePlacement'
import { NO_FRAME, type Layered, frameById } from './layerRecord'
import { frameWeave } from './layerWeave'

/** In beads across and down, or mm/cm. */
export interface StatedSize {
  width: number
  height: number
  unit: SizeUnit
}

/** mm/cm go through the Bead's footprint, laid on the Technique's thread, once and are forgotten (ADR 0026). */
export function gridFromSize(size: StatedSize, bead: Bead, technique: Technique): GridDimensions {
  if (size.unit === 'beads') {
    return { columns: Math.max(1, Math.round(size.width)), rows: Math.max(1, Math.round(size.height)) }
  }

  return computeGridDimensions(
    { widthMm: toMillimeters(size.width, size.unit), heightMm: toMillimeters(size.height, size.unit) },
    bead,
    technique,
  )
}

/** At most one decimal, no trailing ".0": "10.5" / "10,5". */
export function formatMm(mm: number, locale: Locale = 'en'): string {
  return trimmedOneDecimal(mm, decimalSign(locale))
}

type Shaped = Partial<Pick<FrameSheet, 'shape' | 'settings' | 'quarterTurns'>>

/** Width first, as seen on screen. */
export interface EstimatedSizeMm {
  widthMm: number
  heightMm: number
}

// The Bead laid on its Technique's thread times beads across and down, the exact inverse of gridFromSize's mm
// conversion. No stagger, tension or Drop, hence only an estimate. Width and height follow the rotated view. A bare
// grid or Selection says its Technique.
export function estimatedSizeMm(project: Layered, bead: Bead, technique: undefined, ref: FrameRef): EstimatedSizeMm
export function estimatedSizeMm(project: GridDimensions & Shaped, bead: Bead, technique: Technique): EstimatedSizeMm
export function estimatedSizeMm(project: (GridDimensions & Shaped) | Layered, bead: Bead, technique: Technique | undefined, ref?: FrameRef): EstimatedSizeMm {
  const { columns, rows } = sizeOf(project, ref ?? NO_FRAME)
  const whole = 'layers' in project
  // A Custom frame's shape is what is measured.
  const woven: Shaped = whole ? (frameById(project, ref!) ?? {}) : project
  const sheet = { shape: woven.shape, settings: woven.settings, quarterTurns: woven.quarterTurns, columns, rows, technique: whole ? frameWeave(project, ref!).technique : technique! }
  const { widthMm, heightMm } = frameSizeMm(sheet, bead)
  return whole && rotationSwapsAxes(laidTurnOf(project, ref!)) ? { widthMm: heightMm, heightMm: widthMm } : { widthMm, heightMm }
}

export interface SizeUnitLabels {
  mm: string
  cm: string
}

/** No trailing ".0". */
function trimmedOneDecimal(value: number, decimal: string): string {
  return String(Math.round(value * 10) / 10).replace('.', decimal)
}

/** A tenth of a centimetre is a whole millimetre, so rounding the mm first rounds half up, where dividing first
 * would leave 1.65 to float representation. */
function inCentimetres(mm: number, decimal: string): string {
  return (Math.round(mm) / 10).toFixed(1).replace('.', decimal)
}

// Cm with one decimal, or mm when a side is under 10mm; both sides share the unit. A side that only rounds up to 10mm
// counts as 10mm.
export function formatSizeMm({ widthMm, heightMm }: EstimatedSizeMm, labels: SizeUnitLabels, locale: Locale = 'en'): string {
  const decimal = decimalSign(locale)
  const smallest = Math.round(Math.min(widthMm, heightMm) * 10) / 10
  if (smallest < 10) {
    return formatSizeInMm({ widthMm, heightMm }, labels.mm, locale)
  }
  return `${inCentimetres(widthMm, decimal)} × ${inCentimetres(heightMm, decimal)} ${labels.cm}`
}

/** Never switching to cm, where sizes are set side by side (the Frame panel and Replace Bead). */
export function formatSizeInMm({ widthMm, heightMm }: EstimatedSizeMm, mm: string, locale: Locale = 'en'): string {
  return `${formatMm(widthMm, locale)} × ${formatMm(heightMm, locale)} ${mm}`
}
