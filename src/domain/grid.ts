import type { Bead } from './beads'
import { describeWeave, type Technique } from './weave'

export type PhysicalUnit = 'mm' | 'cm'

/** A real-world length is converted to beads once (ADR 0026). */
export type SizeUnit = 'beads' | PhysicalUnit

// Clockwise degrees. View-only: the grid never turns, only how it is shown, printed and exported.
export type Rotation = 0 | 90 | 180 | 270

// True for a quarter turn either way. The rule every on-screen axis mapping shares.
export function rotationSwapsAxes(rotation: Rotation): boolean {
  return rotation === 90 || rotation === 270
}

export interface PhysicalSizeMm {
  widthMm: number
  heightMm: number
}

export interface GridDimensions {
  columns: number
  rows: number
}

export function toMillimeters(value: number, unit: PhysicalUnit): number {
  return unit === 'cm' ? value * 10 : value
}

/** Rounded up, so the piece is never smaller than asked; float noise on an exact multiple is not a bead. */
function beadsFor(lengthMm: number, beadMm: number): number {
  return Math.max(1, Math.ceil(lengthMm / beadMm - 1e-9))
}

/** Each bead laid on the Technique's thread. */
export function computeGridDimensions(size: PhysicalSizeMm, bead: Bead, technique: Technique): GridDimensions {
  const { widthMm, heightMm } = describeWeave({ technique }).beadMm(bead)
  return { columns: beadsFor(size.widthMm, widthMm), rows: beadsFor(size.heightMm, heightMm) }
}

declare const frameIdBrand: unique symbol

/** Read through layerRecord's `frameIdOf`, so no other string passes for one. */
export type FrameId = string & { readonly [frameIdBrand]: true }

export type FrameRef = FrameId

export type Layer = 'canvas' | FrameRef

export function isFrameLayer(layer: Layer | undefined): layer is FrameRef {
  return layer !== undefined && layer !== 'canvas'
}

export interface GridPosition {
  row: number
  column: number
  /** A Frame's position is that Frame's own row and column, so it always names the Frame: the same numbers on the
   * Canvas are another bead. Left out for the Canvas's. */
  layer?: Layer
}

// `color` overrides the single preview color, for a pasted block; without it the cell takes the preview's.
export interface PreviewCell extends GridPosition {
  color?: string
  /** The Eraser's preview: shown fading toward its empty position. */
  erases?: true
}

/** The same on every screen (ADR 0033). @internal Tests zoom to the floor. */
export const MIN_ZOOM = 0.1
/** The same on every screen. @internal Tests zoom to the ceiling. */
export const MAX_ZOOM = 4
const ZOOM_STEP = 0.1
/** What the level label and the buttons' disabled states compare against. */
export const MIN_ZOOM_PERCENT = Math.round(MIN_ZOOM * 100)
export const MAX_ZOOM_PERCENT = Math.round(MAX_ZOOM * 100)

// The next whole multiple of ZOOM_STEP (10%), so buttons walk 10, 20, 30 ... from wherever a fit, wheel or pinch left
// the level (43% goes to 50% in, 40% out).
export function stepZoom(zoom: number, direction: 1 | -1): number {
  const stepPercent = Math.round(ZOOM_STEP * 100)
  const percent = Math.round(zoom * 100)
  const nextPercent = direction === 1 ? (Math.floor(percent / stepPercent) + 1) * stepPercent : (Math.ceil(percent / stepPercent) - 1) * stepPercent
  return clampZoom(nextPercent / 100)
}

/** Not rounded, so a pinch or the wheel follows smoothly. Only the level label rounds to a whole percent; the
 * buttons and Fit pick whole percents. */
export function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value))
}
