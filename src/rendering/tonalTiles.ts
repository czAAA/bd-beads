import { BLACK_WHITE_BALANCE, channelsOf, fromCielab, mix, relativeLuminance, toCielab, toHex } from '../domain/color'
import { beadOutline, type BeadCellBox, type DrawingContext, type ProjectTheme, type TouchingShapes } from './beadLook'
import { drawsDraft } from './draftRenderer'
import { cachedSprite } from './sprites'

// Tonal tiles (ticket 1001, BeadBoard card, Canvas look): on the screen in light and dark, every empty position is a
// faint filled tile and the grid is the gap between two, where the Background shows. One rule makes the tile from any
// Background, a Custom color included, so the grid is equally quiet on every one.

/** How far a tile steps from its Background toward ink, in CIELAB lightness (L*): about 1.2:1. One constant, so it
 * can be tuned on a real screen (ticket 1005).
 * @internal Exported for that tuning; tests check a tile against it. */
export const TILE_STEP_L = 6.5

/** How far toward the tile's color the gap goes: about 3.8 L* left of the tile's 6.5, 1.11:1, so the grid is calm
 * everywhere on the Canvas. */
const GAP_TOWARD_TILE = 0.42

const steppedColors = new Map<string, string>()

/** A Background moved `step` L* toward ink with its hue kept, lighter on a dark Background and darker on a light one,
 * by the rule that picks the look a Custom color is drawn in (canvasBackgrounds.ts). */
function steppedToInk(background: string, step: number): string {
  const key = `${background}|${step}`
  let stepped = steppedColors.get(key)
  if (stepped === undefined) {
    const channels = channelsOf(background)
    const lab = toCielab(channels)
    const toward = relativeLuminance(channels) < BLACK_WHITE_BALANCE ? 1 : -1
    stepped = toHex(fromCielab({ ...lab, l: lab.l + toward * step }))
    steppedColors.set(key, stepped)
  }
  return stepped
}

const gapColors = new Map<string, string>()

/** The tile on a Background: the color moved TILE_STEP_L toward ink. */
export function tileColorOf(background: string): string {
  return steppedToInk(background, TILE_STEP_L)
}

/** The gap between tiles on a Background: the Background moved GAP_TOWARD_TILE of the way to its tile (Night `#202020`
 * gives `#262626`, Studio `#fafafa` gives `#f2f2f2`). Never the tile, so the grid shows everywhere. */
export function gapColorOf(background: string): string {
  let gap = gapColors.get(background)
  if (gap === undefined) {
    gap = toHex(mix(channelsOf(background), channelsOf(tileColorOf(background)), GAP_TOWARD_TILE))
    gapColors.set(background, gap)
  }
  return gap
}

/** How a layer's empty positions are marked: tonal tiles in `color`, or the Position mark outline. */
export interface MarkLook extends TouchingShapes {
  color: string
  tiles: boolean
}

/** The marks a theme draws its empty positions in: tiles from its own Background where it draws them and `shown`
 * allows (the editor's Canvas in the full look, a reference image or none: it lies over them, ticket 1008), else the outline in
 * `positionMark`, as high contrast, the draft look and every export keep. */
export function markLookOf(theme: ProjectTheme, shown = true): MarkLook {
  const tiles = theme.tonalTiles && shown
  const { ownColorRim } = theme
  return { color: tiles ? tileColorOf(theme.canvas) : theme.positionMark, tiles, ownColorRim }
}

/** The marks a page laid under or beside the drawing repeats (the empty Canvas under it, the Homepage's ground): the
 * ones the renderer draws at `deviceScale`, the outline in the draft look. */
export function markLookAt(theme: ProjectTheme, deviceScale: number): MarkLook {
  return markLookOf(theme, !drawsDraft(deviceScale))
}

/** Adds the tile of a cell to the current path: the outline of the bead that will lie on it (`beadOutline`), `further`
 * in from it on every side (out where negative). */
export function addTilePath(context: DrawingContext, cell: BeadCellBox, shape: TouchingShapes, further = 0): void {
  const outline = beadOutline(cell, shape)
  const [left, top] = [outline.x + further, outline.y + further]
  const [right, bottom] = [outline.x + outline.width - further, outline.y + outline.height - further]
  const radius = Math.max(0, Math.min(outline.radius - further, (right - left) / 2, (bottom - top) / 2))
  context.moveTo(left + radius, top)
  context.arcTo(right, top, right, bottom, radius)
  context.arcTo(right, bottom, left, bottom, radius)
  context.arcTo(left, bottom, left, top, radius)
  context.arcTo(left, top, right, top, radius)
  context.closePath()
}

/** Fills the tiles of many cells in one path, in `color`: the few a Position marks tile repeats. */
export function fillTiles(context: DrawingContext, cells: readonly BeadCellBox[], color: string, shape: TouchingShapes): void {
  if (!cells.length) return
  context.beginPath()
  for (const cell of cells) addTilePath(context, cell, shape)
  context.fillStyle = color
  context.fill()
}

/** One empty position of the Frame as its tile, blitted from a bitmap made once at its size on the screen: a Frame can
 * hold tens of thousands, too many to fill as paths. */
export function drawTile(context: DrawingContext, cell: BeadCellBox, color: string, shape: TouchingShapes, deviceScale: number): void {
  const { x, y, width, height, cornerRadius } = cell
  const [across, down] = [Math.max(1, Math.round(width * deviceScale)), Math.max(1, Math.round(height * deviceScale))]
  const key = `tile|${across}|${down}|${width}x${height}|${cornerRadius}|${color}|${!!shape.ownColorRim}`
  const sprite = cachedSprite(key, across, width, (own) => fillTiles(own, [{ ...cell, x: 0, y: 0 }], color, shape), down)
  if (sprite) context.drawImage(sprite, x, y, width, height)
  else fillTiles(context, [cell], color, shape)
}
