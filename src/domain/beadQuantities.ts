import type { FrameRef } from './grid'
import { gramsPerBead, type Bead } from './beads'
import { decimalSign, groupThousands } from './formatNumber'
import type { Locale } from './locale'
import type { Palette } from './palette'
import type { Project } from './project'
import { frameGeometryOf } from './layers'
import { beadsOfLayer, frameById } from './layerRecord'
import { backBeadsAt } from './pieceFaces'
import { colorAt } from './canvas'
import { inBox, paintedFrameBox } from './projectExtent'

export interface ColorQuantity {
  /** Null for a hex the Palette doesn't hold. */
  colorId: string | null
  hex: string
  count: number
}

// Most-needed first. Only the Frame's beads count (ADR 0026): with no Frame there is nothing to count.
export function computeColorQuantities(project: Project, palette: Palette, ref: FrameRef): ColorQuantity[] {
  const counts = new Map<string, number>()
  const beads = beadsOfLayer(project, ref)
  if (!beads) {
    return []
  }

  // A Custom frame's bead counts twice where its back mirrors it, but its tips (a Star's). In no order: a count needs
  // none and it is redone after every edit.
  const geometry = frameGeometryOf(project, ref)
  const back = backBeadsAt(frameById(project, ref)!)
  for (const rowKey of Object.keys(beads)) {
    const row = Number(rowKey)
    const cells = beads[row]!
    for (const columnKey of Object.keys(cells)) {
      const column = Number(columnKey)
      if (geometry.hasPosition({ row, column })) {
        const color = cells[column]!
        counts.set(color, (counts.get(color) ?? 0) + (back ? back({ row, column }) : 1))
      }
    }
  }

  return [...counts.entries()]
    .map(([hex, count]) => ({ colorId: palette.byHex(hex)?.id ?? null, hex, count }))
    .sort((a, b) => b.count - a.count || a.hex.localeCompare(b.hex))
}

/** What the chart draws under its small cross and its key names "empty". Only inside the box round the beads, which
 * the chart is trimmed to; a Custom frame's whole shape. */
export function hasEmptyPositions(project: Project, ref: FrameRef): boolean {
  const beads = beadsOfLayer(project, ref)
  if (!beads) return false
  const box = paintedFrameBox(project, ref)
  return frameGeometryOf(project, ref).positions().some((position) => inBox(box, position) && colorAt(beads, position.row, position.column) === null)
}

// Undefined when the Bead has no weight, so a caller hides weights rather than showing zero.
export function estimatedGrams(count: number, bead: Pick<Bead, 'beadsPerKg'> | undefined): number | undefined {
  const grams = gramsPerBead(bead)
  return grams === undefined ? undefined : count * grams
}

/** Keeps a float like 0.30000000000000004 g from rounding up a whole tenth. */
const FLOAT_NOISE_TENTHS = 1e-9

/** Rounded up to 0.1 g, so a color never reads lighter than it weighs and the grams look no more exact than an
 * average weight is. */
export function formatGrams(grams: number, unit: string, locale: Locale = 'en'): string {
  const tenths = Math.ceil(grams * 10 - FLOAT_NOISE_TENTHS) / 10
  const whole = Math.trunc(tenths)
  return `${groupThousands(whole, locale)}${decimalSign(locale)}${Math.round((tenths - whole) * 10)} ${unit}`
}
