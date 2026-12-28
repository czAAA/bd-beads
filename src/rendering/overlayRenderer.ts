import { isFrameLayer, type FrameRef, type GridPosition, type PreviewCell } from '../domain/grid'
import { describeWeave, type Technique, type Weave } from '../domain/weave'
import { MARGIN } from '../domain/margin'
import { inPart } from '../domain/customSelection'
import { beadRoundness, type BeadCell } from '../domain/weave'
import type { LayerGeometry } from '../domain/layerGeometry'
import type { Layer } from '../domain/layers'
import { frameContains, type Rect, type FrameSheet } from '../domain/canvas'
import { canvasWeave, frameScale, frameWeave } from '../domain/layerWeave'
import type { ReplaceLook } from '../domain/replaceColor'
import { rowProgressOf, rowProgressOn } from '../domain/rowProgress'
import { pickUpOf } from '../domain/pickUp'
import { selectionFrame, selectionHasHandles, selectionLayer as selectionLayerOf, type PastedCell, type PasteStamp, type Selection } from '../domain/selection'
import type { VisiblePositions } from '../domain/weaveGeometry'
import { GLINT_COLOR, ROW_MOTION, glintMs, glintWash } from './rowMotion'
import { brighten, CURRENT_ROW_BRIGHTNESS, DEFAULT_THEME, drawBeadLetter, drawFlatBead, flatLook, type DrawingContext, type ProjectTheme } from './beadLook'
import { dimLook, drawStandingOutline, REPLACE_DIM, shownOn, standingOn, type Standing } from './replaceDim'
import { inSpace, geometryDrawnAlone, spaceOf, type Space } from './space'
import { drawAreaCorners, drawFrameEditing, drawRulers } from './rulerRenderer'
import { outsetBox, type HandleId, type Outset } from './frameHandles'
import { marginSheetPx, visibleBeadsInSpace, type DrawnProject } from './projectRenderer'
import { rulersOf, type RulerLayout } from './rulers'
import { CELL_SIZE_PX, cellSizePx } from './cellSize'
import { gridBox, inGridPx, positionsBoxPx, regionInGridSpace, setGridTransform, type Region, type SurfaceView, type ViewLayer, ownToLaidPx } from './surfaceView'
import { BEAD_GAP_PX, bodyCorner, drawsTouching } from './beadLook'
import { joinedTouching } from './touchingCells'
import { boxesOf, casterGrowth, cornerOf, drawnCornerOf, folded, isPainted, passCells, positionKey, RAISE_PX, raisedBy, turnedCornerOf, turnedPoint, type BoxOf, type PassBead, type PassCell, type PathBox } from './passCells'
import { dropShadow, showsShadow } from './raisedShadow'
import { drawRowNumbers, rowNumbersOf } from './rowLabels'
import { drawRowOutline } from './rowOutline'
import { closeStars, drawEdgeLines, rowSeams } from './rowSeams'
import type { RowThread } from './threadRun'
import { canvasLook } from './projectRenderer'
import { drawDraftBeads, drawsDraft } from './draftRenderer'
import { drawTile, markLookAt, markLookOf } from './tonalTiles'
import { beadsOfLayer, firstFrameId, quarterTurnOf, frameById } from '../domain/layerRecord'
import { isMirrorOn, mirrorLines, shapeOwnAxes, type MirrorSetting } from '../domain/mirror'
import type { LayoutPoint, LayoutSymmetry } from '../domain/frameLayout'

// The overlay: everything that comes and goes with the pointer or a tool, drawn over the cells so it changes without
// redrawing them. Coordinates are the base layer's: a Project's own px through the same transform, so an overlay lands
// on its bead at every zoom.

/** The draft look's ring round each bead of the current pass. */
const MARKER_RING_PX = 2

/** The `canvas` line directly inside the ring. */
const MARKER_CASE_PX = 1

/** Over whatever the bead holds. */
const PREVIEW_OPACITY = 0.6

/** Where there is no color to show; the pointer's marker shares it. */
const PREVIEW_OUTLINE_PX = 2

/** Round every counterpart inside the Mirror's Area, over its color or alone. */
const MIRROR_PREVIEW_OUTLINE_PX = 1.5

type InArea = (cell: GridPosition) => boolean
const NOWHERE: InArea = () => false
const ALL_IN_AREA: InArea = () => true

interface HoverPreview {
  /** The hovered bead, or every bead of a block about to be pasted on a Custom frame. */
  cells: readonly PreviewCell[]
  /** A block about to be pasted on a grid: read only where the view reaches, so a big one costs what is on screen. */
  stamp?: PasteStamp
  /** For beads that carry no color of their own; none for a neutral outline (no color selected). */
  color: string | null
}

/** A share of the bead as drawn. */
const POINTER_SCALE = 0.9

/** In px on the screen at any zoom, off POINTER_SCALE's size, so the marker reads as the bead's own size inside the
 * hover preview. */
const POINTER_TRIM_PX = 1

/** `x` and `y` are in the surface's own px. */
interface BeadPointer {
  x: number
  y: number
  /** The marker is shaped like this layer's beads. The Canvas's when none. */
  layer?: Layer
  /** None for the dark outline. */
  color: string | null
}

export interface OverlayInput {
  /** Defaults to `rowProgressOn(project, ref)`. */
  rowMarks?: boolean
  project: DrawnProject
  /** As for renderProject. */
  region: Region
  zoom: number
  pixelRatio?: number
  theme?: ProjectTheme
  /** Without one, the Canvas's `theme`. */
  frameTheme?: ProjectTheme
  preview?: HoverPreview
  /** Stands for the pointer, with the OS pointer hidden. */
  pointer?: BeadPointer
  selection?: Selection
  /** Mirror mode's rubber band: drawn in `mirror`, as the Area it makes, not `marker`. */
  marksArea?: boolean
  /** Without it the Selection has no handles. */
  selectionHandles?: AreaHandles
  // As the base layer was drawn. On the Canvas any position can carry a preview or Selection; in Frame-only space
  // (default) the Project is the Frame alone, drawn from its first bead.
  space?: Space
  /** Canvas only. `surface` is the view the layout was made for. */
  rulers?: { layout: RulerLayout; surface: SurfaceView }
  /** Canvas only, while the Frame is being set. `touch` gives four larger corner handles; `hot` is the one under the
   * pointer or being dragged. */
  frameEditing?: { touch: boolean; tooltip: string; hot?: HandleId }
  /** From 0 to 1: it fades in while the Frame is set, moved or resized, and after a refused press. */
  marginOutline?: number
  /** In positions out from the Frame: wider when zoomed out. Defaults to `MARGIN`. */
  margin?: number
  /** By hex, when Letters is on: the current row's lifted beads carry theirs, as the base layer's do. */
  letters?: Readonly<Record<string, string>>
  /** Color counts: how many beads of each color come next, on the current row, in place of its Letters. */
  counts?: boolean
  /** Bead order: each bead's number in the order they are picked up, a count then on a tab on the row's edge. */
  order?: boolean
  /** Drawn with every tool, whatever the Rulers toggle says. Never given by an export. */
  mirror?: MirrorSetting
  mirrorArea?: AreaHandles
  /** `surface` is the view the areas' boxes are measured in; their hot corners stand on the band's edge. Never given
   * by an export. */
  areaSheet?: { surface: SurfaceView; outset: Outset }
  /** Never given by an export. */
  rowMotion?: RowMotion
  /** Never given by an export. */
  thread?: RowThread
  /** As for renderProject, and the outline round the beads that would change. Never given by an export. */
  replaceLook?: ReplaceLook
  /** The Frames' sheets in the Canvas's grid px, which the outline round Canvas beads stops at. */
  covered?: readonly Region[]
  /** Clears nothing first: one of several Frames on one surface. */
  over?: boolean
  /** Draws one layer's items alone, for the editor's two stacked surfaces. Absent, both. On the Canvas only. */
  layer?: ViewLayer
}

interface AreaHandles {
  surface: SurfaceView
  touch: boolean
  hot?: HandleId
  tooltip?: string
}

/** `--area-band-fill`, `--area-band-edge`, and `radius-sm` corners. */
const AREA_BAND_FILL = 0.16
const AREA_BAND_EDGE = 0.55
const AREA_BAND_RADIUS_PX = 8

/** In viewport px, the same at every zoom. */
function drawAreaSheet(context: DrawingContext, box: Region, outset: Outset, color: string, pixelRatio: number): void {
  const sheet = outsetBox(box, outset)
  context.save()
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  context.fillStyle = color
  context.globalAlpha = AREA_BAND_FILL
  context.beginPath()
  context.roundRect(sheet.x, sheet.y, sheet.width, sheet.height, AREA_BAND_RADIUS_PX)
  context.rect(box.x, box.y, box.width, box.height)
  context.fill('evenodd')
  context.globalAlpha = AREA_BAND_EDGE
  context.strokeStyle = color
  context.lineWidth = 1
  context.setLineDash([])
  context.beginPath()
  context.roundRect(sheet.x + 0.5, sheet.y + 0.5, sheet.width - 1, sheet.height - 1, AREA_BAND_RADIUS_PX)
  context.stroke()
  context.restore()
}

export interface RowMotion {
  glints: readonly { pass: number; elapsed: number }[]
  glide?: { from: number; elapsed: number }
}

function inPlace(context: DrawingContext, bead: PassCell, draw: () => void): void {
  if (!bead.turned) {
    draw()
    return
  }
  context.save()
  context.translate(bead.turned.centre.x, bead.turned.centre.y)
  context.rotate(bead.turned.angle)
  draw()
  context.restore()
}

function shapesOf(theme: ProjectTheme, deviceScale: number): ProjectTheme {
  return drawsDraft(deviceScale) ? flatLook(theme) : theme
}

function beadsInPass(project: DrawnProject, space: Space, geometry: LayerGeometry, at: number | undefined, ref: FrameRef, view?: VisiblePositions): PassCell[] {
  return passCells(project, space, geometry, [at ?? rowProgressOf(project, ref)], ref, view)
}

// Drawn again over the cells: on peyote and brick stitch a neighbour sits in the gaps between corners and would cover
// them.
/** Its own box turned, else a square of `side` unless its cell is not square. */
function sizeOf(bead: PassCell, side: number): { size: number; width?: number; height?: number } {
  if (bead.turned) return { size: bead.width, width: bead.width, height: bead.height }
  return bead.width === side && bead.height === side ? { size: side } : { size: side, width: bead.width, height: bead.height }
}

/** As the layer under it draws it. */
function drawRaisedEmpty(context: DrawingContext, box: PassCell, cornerRadius: number, deviceScale: number, theme: ProjectTheme, tiles: boolean): void {
  const mark = markLookOf(theme, tiles)
  if (mark.tiles) drawTile(context, { x: box.x, y: box.y, width: box.width, height: box.height, cornerRadius }, mark.color, theme, deviceScale)
  else drawFlatBead(context, { x: box.x, y: box.y, ...sizeOf(box, box.width), cornerRadius, color: null, dimmed: false, deviceScale, theme })
}

// A pass just finished is drawn unbrightened and at its own size, while its glint shows it at full color. The current
// pass is raised `raise` px on every side; its Letter keeps the bead's size.
function drawLiftedBeads(context: DrawingContext, beads: readonly PassCell[], weave: Weave, zoom: number, pixelRatio: number, theme: ProjectTheme, letters?: Readonly<Record<string, string>>, lift = CURRENT_ROW_BRIGHTNESS, raise = 0, tiles = false, standing?: Standing): void {
  const cornerRadius = cornerOf(weave, raise)
  const draft = drawsDraft(zoom * pixelRatio)
  const look = draft ? flatLook(theme) : theme
  const shown = beads.map((bead) => {
    const state = bead.color === null ? undefined : shownOn(standing, bead.position, bead.color, letters)
    const dimmed = !!state?.stays
    return { bead, state, dimmed, color: state && (lift && !dimmed ? brighten(state.color, lift) : state.color) }
  })
  const themeOf = (dimmed: boolean) => (dimmed ? dimLook(look) : look)
  const colored = shown.flatMap(({ bead, dimmed, color }) => (color ? [{ bead, color, dimmed, theme: themeOf(dimmed) }] : []))
  const seams = raise && !draft ? rowSeams(colored, weave) : []
  closeStars(context, seams)
  for (const { bead, state, dimmed, color } of shown) {
    const raised = raisedBy(bead, raise)
    const radius = raised.turned?.radius ?? cornerRadius
    inPlace(context, bead, () => {
      if (!color) {
        drawRaisedEmpty(context, raised, radius, zoom * pixelRatio, look, tiles)
        return
      }
      drawFlatBead(context, { x: raised.x, y: raised.y, ...sizeOf(raised, CELL_SIZE_PX + raise * 2), cornerRadius: radius, color, dimmed, deviceScale: zoom * pixelRatio, theme: themeOf(dimmed), unedged: raise > 0 })
      const letter = state?.letter
      if (letter) {
        drawBeadLetter(context, { x: bead.x, y: bead.y, ...sizeOf(bead, CELL_SIZE_PX), color, letter, dimmed, theme: dimmed ? dimLook(theme) : theme })
      }
    })
  }
  drawEdgeLines(context, seams)
}

// One shape, a row's (or column's) touching beads joined, filled once and moved down (`dropShadow`).
function drawRaisedShadow(context: DrawingContext, beads: readonly PassCell[], weave: Weave, deviceScale: number, theme: ProjectTheme): void {
  if (!beads.length || !showsShadow(deviceScale, theme)) return
  const grown = casterGrowth(weave, theme)
  const body = (bead: PassCell) => raisedBy(bead, grown)
  const corner = drawnCornerOf(weave, grown, theme)
  const lying = beads.map(folded)
  const upright = joinedTouching(lying.filter((bead) => !bead.turned)).map((cell) => body(cell))
  const turned = lying.filter((bead) => bead.turned).map(body)
  dropShadow(context, deviceScale, theme, () => {
    for (const shape of upright) roundedRect(context, shape.x, shape.y, shape.width, shape.height, corner)
    for (const shape of turned) boxPath(context, shape, turnedCornerOf(shape, theme))
  })
}

/** One bead after another in the order they are woven, `elapsed` ms after the press; opacity only. */
function drawGlint(context: DrawingContext, beads: readonly PassBead[], weave: Weave, elapsed: number, theme: ProjectTheme): void {
  const corner = drawnCornerOf(weave, 0, theme)
  context.save()
  context.fillStyle = GLINT_COLOR
  beads.map(folded).forEach((bead, index) => {
    const wash = glintWash(elapsed, index, beads.length)
    if (wash <= 0) return
    context.globalAlpha = wash
    context.beginPath()
    boxPath(context, bead, bead.turned ? turnedCornerOf(bead, theme) : corner)
    context.fill()
  })
  context.restore()
}

interface RingLine {
  color: string
  width: number
  inset: number
}

/** `marker` on the cell's edge and `canvas` directly inside it, so one of the two reads on a bead of any color. */
function ringLines(theme: ProjectTheme): readonly RingLine[] {
  return [
    { color: theme.marker, width: MARKER_RING_PX, inset: 0 },
    { color: theme.markerCase, width: MARKER_CASE_PX, inset: MARKER_RING_PX },
  ]
}

function ringPath(context: DrawingContext, bead: PassCell, line: RingLine, radius: number): void {
  const centre = line.inset + line.width / 2
  boxPath(context, { ...bead, x: bead.x + centre, y: bead.y + centre, width: bead.width - 2 * centre, height: bead.height - 2 * centre }, Math.max(0, radius - centre))
}

// Touching beads' `marker` lines fall on the same px; no line joins them otherwise: each line is one path and one
// stroke.
function drawBeadRings(context: DrawingContext, inPass: readonly PassCell[], weave: Weave, theme: ProjectTheme): void {
  const corner = drawnCornerOf(weave, RAISE_PX, theme)
  const lines = ringLines(theme)
  const beads = inPass.map((bead) => raisedBy(folded(bead), RAISE_PX))
  const upright = beads.filter(({ turned }) => !turned)
  if (upright.length > 0) {
    for (const line of lines) {
      context.strokeStyle = line.color
      context.lineWidth = line.width
      context.beginPath()
      for (const bead of upright) ringPath(context, bead, line, corner)
      context.stroke()
    }
  }
  // A Custom frame's beads each lie at their panel's angle: a ring apiece, turned with it.
  for (const bead of beads.filter(({ turned }) => turned)) {
    for (const line of lines) {
      context.strokeStyle = line.color
      context.lineWidth = line.width
      context.beginPath()
      ringPath(context, bead, line, turnedCornerOf(bead, theme))
      context.stroke()
    }
  }
}

function roundedRect(context: DrawingContext, x: number, y: number, width: number, height: number, radius: number): void {
  if (typeof context.roundRect === 'function') {
    context.roundRect(x, y, width, height, radius)
    return
  }
  context.moveTo(x + radius, y)
  context.arcTo(x + width, y, x + width, y + height, radius)
  context.arcTo(x + width, y + height, x, y + height, radius)
  context.arcTo(x, y + height, x, y, radius)
  context.arcTo(x, y, x + width, y, radius)
}

// Turned in its points: the transform never changes while a path is being built, which WebKit pays for by the square of
// its shapes. It starts mid side, so it needs no closing.
function boxPath(context: DrawingContext, { x, y, width, height, turned }: PathBox, radius: number): void {
  if (!turned) {
    roundedRect(context, x, y, width, height, radius)
    return
  }
  const at = (u: number, v: number) => turnedPoint(turned, u, v)
  const corner = Math.max(0, Math.min(radius, width / 2, height / 2))
  const start = at(x + width / 2, y)
  const corners = [at(x + width, y), at(x + width, y + height), at(x, y + height), at(x, y)]
  context.moveTo(...start)
  corners.forEach((point, index) => context.arcTo(...point, ...(corners[index + 1] ?? start), corner))
  context.lineTo(...start)
}

function drawPreview(context: DrawingContext, weave: Weave, space: Space, cells: readonly PreviewCell[], preview: HoverPreview, theme: ProjectTheme, inArea: InArea, emptied?: string): void {
  const { technique } = weave
  const corner = beadRoundness(technique, weave.cell) * CELL_SIZE_PX
  const boxOf = boxesOf(weave)

  for (const cell of cells) {
    if (!inSpace(space, cell.row, cell.column)) {
      continue
    }
    const box = boxOf(cell.row, cell.column)
    drawPreviewBead(context, previewRect(box, corner, theme), previewColorOf(cell, preview, emptied), theme, inArea(cell))
  }
}

/** The whole box of a touching round bead, else a gap in from it. */
function previewRect(box: { x: number; y: number; width: number; height: number }, cornerRadius: number, theme: ProjectTheme): BeadRect {
  if (drawsTouching(cornerRadius, box.width, theme)) return { ...box, radius: bodyCorner(cornerRadius, box.width, box.height, theme) }
  const inset = BEAD_GAP_PX / 2
  return { x: box.x + inset, y: box.y + inset, width: box.width - BEAD_GAP_PX, height: box.height - BEAD_GAP_PX, radius: Math.max(0, cornerRadius - inset) }
}

/** Inside the Mirror's Area a `mirror` outline goes round it either way, so the counterparts read as the Mirror's. A
 * bead the Eraser would remove comes with its empty position's color, so it fades toward it. */
function drawPreviewBead(context: DrawingContext, bead: BeadRect, color: string | null, theme: ProjectTheme, inArea: boolean): void {
  if (color) fillFaintly(context, { ...bead, radius: Math.max(0, bead.radius) }, color)
  if (inArea) outlineBead(context, bead, theme.mirror, MIRROR_PREVIEW_OUTLINE_PX)
  else if (!color) outlineBead(context, bead, theme.outline, PREVIEW_OUTLINE_PX)
}

function previewColorOf(cell: PreviewCell, preview: HoverPreview, emptied: string | undefined): string | null {
  return cell.erases && emptied ? emptied : (cell.color ?? preview.color)
}

/** Its tonal tile, or where none is drawn (a theme without them, the draft look) the Canvas itself and, in the
 * Frame, the empty bead. */
function emptiedColorOf(theme: ProjectTheme, layer: Layer, deviceScale: number): string {
  const mark = markLookAt(theme, deviceScale)
  return mark.tiles ? mark.color : isFrameLayer(layer) ? theme.emptyBead : theme.canvas
}

/** In device px a bead: under it the gap and rounding are about a pixel, and the whole block is in view, a fill a
 * bead. */
const DRAFT_PREVIEW_BEAD_PX = 10

/** Only those the view reaches: a Fill's region can be far bigger than the screen. Zoomed out, many beads outside
 * the Mirror's Area draw as one draft image; a bead and its Mirror counterparts keep their outlines. */
function drawPreviewInView(context: DrawingContext, weave: Weave, space: Space, cells: readonly PreviewCell[], preview: HoverPreview, theme: ProjectTheme, deviceScale: number, inArea: InArea, view: () => VisiblePositions, emptied?: string): void {
  const { shown, draft } = cells.length > 1 ? culledOnce(cells, view(), () => {
    const kept = inView(cells, view())
    return { shown: kept, draft: kept.length > 1 && CELL_SIZE_PX * deviceScale < DRAFT_PREVIEW_BEAD_PX && !kept.some(inArea) ? draftCells(kept, preview, emptied) : undefined }
  }, `${deviceScale}:${preview.color}:${emptied}`) : { shown: cells, draft: undefined }
  if (!draft) {
    drawPreview(context, weave, space, shown, preview, theme, inArea, emptied)
    return
  }
  context.globalAlpha = PREVIEW_OPACITY
  drawDraftBeads(context, weave, space.open ? draft : draft.filter(({ row, column }) => inSpace(space, row, column)))
  context.globalAlpha = 1
}

/** Kept for the list and the Project it was worked out for: a Fill's region comes unchanged while the pointer moves
 * inside it, so it is not split again at every redraw. */
const splitPreviews = new WeakMap<readonly PreviewCell[], Map<Layer, { project: DrawnProject; open: boolean; cells: PreviewCell[] }>>()

function splitOnce(cells: readonly PreviewCell[], project: DrawnProject, space: Space, layer: Layer, split: (cells: readonly PreviewCell[]) => PreviewCell[]): PreviewCell[] {
  if (cells.length <= 1) return split(cells)
  let layers = splitPreviews.get(cells)
  if (!layers) splitPreviews.set(cells, (layers = new Map()))
  // Each layer keeps its own share, each Frame drawn from its own Project.
  const known = layers.get(layer)
  if (known && known.project === project && known.open === space.open) return known.cells
  const share = split(cells)
  layers.set(layer, { project, open: space.open, cells: share })
  return share
}

/** Kept for the list (a Fill's region, unchanged while the pointer moves inside it) until the view or the look moves
 * on. */
const culledPreviews = new WeakMap<readonly PreviewCell[], { key: string; culled: Culled }>()
interface Culled {
  shown: readonly PreviewCell[]
  draft: PastedCell[] | undefined
}

function culledOnce(cells: readonly PreviewCell[], view: VisiblePositions, cull: () => Culled, look: string): Culled {
  const [top, bottom] = [view.columnsOf(view.firstRow), view.columnsOf(view.lastRow)]
  const key = `${view.firstRow}:${view.lastRow}:${top.first}:${top.last}:${bottom.first}:${bottom.last}:${look}`
  const known = culledPreviews.get(cells)
  if (known?.key === key) return known.culled
  const culled = cull()
  culledPreviews.set(cells, { key, culled })
  return culled
}

function inView<T extends GridPosition>(cells: readonly T[], { firstRow, lastRow, columnsOf }: VisiblePositions): T[] {
  return cells.filter(({ row, column }) => {
    if (row < firstRow || row > lastRow) return false
    const { first, last } = columnsOf(row)
    return column >= first && column <= last
  })
}

/** None when a bead shows no color (an outline). */
function draftCells(cells: readonly PreviewCell[], preview: HoverPreview, emptied: string | undefined): PastedCell[] | undefined {
  const drafted: PastedCell[] = []
  for (const cell of cells) {
    const color = previewColorOf(cell, preview, emptied)
    if (!color) return undefined
    drafted.push({ row: cell.row, column: cell.column, color })
  }
  return drafted
}

/** Zoomed out, one draft image at the preview's opacity. */
function drawStampPreview(context: DrawingContext, weave: Weave, space: Space, cells: readonly PastedCell[], preview: HoverPreview, theme: ProjectTheme, deviceScale: number, inArea: InArea): void {
  if (CELL_SIZE_PX * deviceScale >= DRAFT_PREVIEW_BEAD_PX) {
    drawPreview(context, weave, space, cells, preview, theme, inArea)
    return
  }
  context.globalAlpha = PREVIEW_OPACITY
  drawDraftBeads(context, weave, space.open ? cells : cells.filter(({ row, column }) => inSpace(space, row, column)))
  context.globalAlpha = 1
}

/** For beads that lie at their panels' angles. */
function drawTurnedPreview(context: DrawingContext, geometry: LayerGeometry, roundness: number, cells: readonly PreviewCell[], preview: HoverPreview, theme: ProjectTheme, inArea: InArea, emptied?: string): void {
  for (const cell of cells) {
    const place = geometry.place(cell)
    if (!place) {
      continue
    }
    const box = inGridPx(place.box)
    const bead = previewRect({ x: -box.width / 2, y: -box.height / 2, width: box.width, height: box.height }, roundness * box.width, theme)
    const turned = { centre: { x: box.x + box.width / 2, y: box.y + box.height / 2 }, angle: place.angle }
    drawPreviewBead(context, { ...bead, turned }, previewColorOf(cell, preview, emptied), theme, inArea(cell))
  }
}

interface BeadRect extends PathBox {
  radius: number
}

function fillFaintly(context: DrawingContext, bead: BeadRect, color: string): void {
  context.globalAlpha = PREVIEW_OPACITY
  context.fillStyle = color
  if (bead.radius > 0 || bead.turned) {
    context.beginPath()
    boxPath(context, bead, bead.radius)
    context.fill()
  } else {
    context.fillRect(bead.x, bead.y, bead.width, bead.height)
  }
  context.globalAlpha = 1
}

function outlineBead(context: DrawingContext, bead: BeadRect, color: string, inset: number): void {
  const { x, y, width, height, radius } = bead
  context.fillStyle = color
  context.beginPath()
  boxPath(context, bead, Math.max(0, radius))
  boxPath(context, { ...bead, x: x + inset, y: y + inset, width: width - 2 * inset, height: height - 2 * inset }, Math.max(0, radius - inset))
  context.fill('evenodd')
}

// In the surface's px, so it follows zoom but not rotation; a pen has no CSS cursor, so one marker serves both.
function drawPointer(context: DrawingContext, technique: Technique, cell: BeadCell | undefined, zoom: number, pixelRatio: number, pointer: BeadPointer, theme: ProjectTheme): void {
  const size = Math.max(0, CELL_SIZE_PX * zoom * POINTER_SCALE - POINTER_TRIM_PX)
  const x = pointer.x - size / 2
  const y = pointer.y - size / 2
  const radius = bodyCorner(Math.max(0, beadRoundness(technique, cell) * size), size, size, theme)

  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  if (pointer.color) {
    fillFaintly(context, { x, y, width: size, height: size, radius }, pointer.color)
  } else {
    outlineBead(context, { x, y, width: size, height: size, radius }, theme.outline, PREVIEW_OUTLINE_PX)
  }
}

/** In the Frame's own rows and columns, turned with a turned grid as its beads are. */
function drawFrameSelection(context: DrawingContext, frame: Pick<FrameSheet, 'rows' | 'columns'>, geometry: LayerGeometry, weave: Weave, space: Space, selection: Selection, color: string, view: () => VisiblePositions, origin: GridPosition, theme: ProjectTheme): void {
  context.save()
  // A Fringe earring's part has a grid of its own, placed in the Frame's rectangle.
  const part = geometry.parts?.of(selection.left)
  if (part) {
    context.transform(...ownToLaidPx(part)!)
    drawSelection(context, part.weave, { ...space, open: true }, inPart(part, selection), color, () => EVERYWHERE, origin, theme)
    context.restore()
    return
  }
  const turn = ownToLaidPx(geometry)
  if (turn) context.transform(...turn)
  // A space with an edge is the rectangle the Frame lies in, which a turned grid's own rows run across.
  const own = turn ? { ...space, rows: frame.rows, columns: frame.columns } : space
  drawSelection(context, weave, own, selection, color, view, origin, theme)
  context.restore()
}

/** In the Project's own px, inside the edge of the rectangle. */
const OUTLINE_PX = 2

// One rectangle round the beads, so on peyote and brick stitch (alternate rows half a bead over) it spans the furthest
// any row reaches. Handles are drawn later in the viewport's px.
function drawSelection(context: DrawingContext, weave: Weave, space: Space, selection: Selection, color: string, view: () => VisiblePositions, origin: GridPosition, theme: ProjectTheme): void {
  if (selection.cells) {
    drawShapeOutline(context, weave, selection.cells, view(), origin, color)
    return
  }
  const bottom = space.open ? selection.top + selection.rows - 1 : Math.min(selection.top + selection.rows - 1, space.rows - 1)
  const right = space.open ? selection.left + selection.columns - 1 : Math.min(selection.left + selection.columns - 1, space.columns - 1)
  const { x, y, width, height } = positionsBoxPx(weave, selection.top, selection.left, bottom - selection.top + 1, right - selection.left + 1)

  drawCutHalves(context, weave, { top: selection.top, left: selection.left, bottom, right }, { x, y, width, height }, view(), theme, color)
  context.fillStyle = color
  if (describeWeave(weave).shifted) {
    drawStaircase(context, weave, { top: selection.top, left: selection.left, bottom, right }, view())
    return
  }
  context.fillRect(x, y, width, OUTLINE_PX)
  context.fillRect(x, y + height - OUTLINE_PX, width, OUTLINE_PX)
  context.fillRect(x, y, OUTLINE_PX, height)
  context.fillRect(x + width - OUTLINE_PX, y, OUTLINE_PX, height)
}

// On brick and peyote the outline runs round the whole beads the area holds, so the dimmed half positions its edge cuts
// (`drawCutHalves`) lie plainly outside it. In the fill style the caller set. Only the lines in view.
function drawStaircase(context: DrawingContext, weave: Weave, lines: { top: number; left: number; bottom: number; right: number }, view: VisiblePositions): void {
  const description = describeWeave(weave)
  const cell = cellSizePx(weave.technique, weave.cell)
  const beadAt = (row: number, column: number) => description.box({ row, column }, cell.width, cell.height)
  const t = OUTLINE_PX
  if (description.staggers === 'rows') {
    let before: { first: number; end: number } | undefined
    for (let row = Math.max(lines.top, view.firstRow); row <= Math.min(lines.bottom, view.lastRow); row++) {
      const first = beadAt(row, lines.left)
      const last = beadAt(row, lines.right)
      const end = last.x + last.width
      context.fillRect(first.x, first.y, t, first.height)
      context.fillRect(end - t, first.y, t, first.height)
      if (row === lines.top) context.fillRect(first.x, first.y, end - first.x, t)
      if (row === lines.bottom) context.fillRect(first.x, first.y + first.height - t, end - first.x, t)
      if (before) {
        context.fillRect(Math.min(before.first, first.x), first.y - t / 2, Math.abs(before.first - first.x) + t, t)
        context.fillRect(Math.min(before.end, end) - t, first.y - t / 2, Math.abs(before.end - end) + t, t)
      }
      before = { first: first.x, end }
    }
    return
  }
  const firstShown = Math.min(view.columnsOf(view.firstRow).first, view.columnsOf(view.lastRow).first)
  const lastShown = Math.max(view.columnsOf(view.firstRow).last, view.columnsOf(view.lastRow).last)
  let before: { first: number; end: number } | undefined
  for (let column = Math.max(lines.left, firstShown); column <= Math.min(lines.right, lastShown); column++) {
    const first = beadAt(lines.top, column)
    const last = beadAt(lines.bottom, column)
    const end = last.y + last.height
    context.fillRect(first.x, first.y, first.width, t)
    context.fillRect(first.x, end - t, first.width, t)
    if (column === lines.left) context.fillRect(first.x, first.y, t, end - first.y)
    if (column === lines.right) context.fillRect(first.x + first.width - t, first.y, t, end - first.y)
    if (before) {
      context.fillRect(first.x - t / 2, Math.min(before.first, first.y), t, Math.abs(before.first - first.y) + t)
      context.fillRect(first.x - t / 2, Math.min(before.end, end) - t, t, Math.abs(before.end - end) + t)
    }
    before = { first: first.y, end }
  }
}

/** For an export, or a test that gives no band. */
const NO_OUTSET: Outset = { top: 0, right: 0, bottom: 0, left: 0 }

/** `--area-cut`: how much of the canvas covers a half position an area's edge cuts. */
const AREA_CUT_OPACITY = 0.45

// Where the half-bead shift leaves a position half inside the rectangle (brick's rows, peyote's columns), that half is
// covered with `canvas`, then the area's colour at the band's fill: Select, Fill, Paste and Mirror skip it. Only the
// lines in view.
function drawCutHalves(context: DrawingContext, weave: Weave, lines: { top: number; left: number; bottom: number; right: number }, box: Region, view: VisiblePositions, theme: ProjectTheme, color: string): void {
  const description = describeWeave(weave)
  if (!description.shifted) return
  const cell = cellSizePx(weave.technique, weave.cell)
  const beadAt = (row: number, column: number) => description.box({ row, column }, cell.width, cell.height)
  const cover = (x: number, y: number, width: number, height: number) => {
    context.globalAlpha = AREA_CUT_OPACITY
    context.fillStyle = theme.canvas
    context.fillRect(x, y, width, height)
    context.globalAlpha = AREA_BAND_FILL
    context.fillStyle = color
    context.fillRect(x, y, width, height)
  }
  context.save()
  if (description.staggers === 'rows') {
    for (let row = Math.max(lines.top, view.firstRow); row <= Math.min(lines.bottom, view.lastRow); row++) {
      const first = beadAt(row, lines.left)
      const last = beadAt(row, lines.right)
      if (first.x > box.x) cover(box.x, first.y, first.x - box.x, first.height)
      const end = last.x + last.width
      if (end < box.x + box.width) cover(end, last.y, box.x + box.width - end, last.height)
    }
  } else {
    const firstShown = Math.min(view.columnsOf(view.firstRow).first, view.columnsOf(view.lastRow).first)
    const lastShown = Math.max(view.columnsOf(view.firstRow).last, view.columnsOf(view.lastRow).last)
    for (let column = Math.max(lines.left, firstShown); column <= Math.min(lines.right, lastShown); column++) {
      const first = beadAt(lines.top, column)
      const last = beadAt(lines.bottom, column)
      if (first.y > box.y) cover(first.x, box.y, first.width, first.y - box.y)
      const end = last.y + last.height
      if (end < box.y + box.height) cover(last.x, end, last.width, box.y + box.height - end)
    }
  }
  context.restore()
}

/** Steps down and across: a bit each, in this order, in a bead's `around`. */
const AROUND = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]] as const
const ALL_AROUND = (1 << AROUND.length) - 1

/** By row: each bead with a position round it the shape doesn't hold, and which ones it does. */
type Outline = Map<number, { column: number; around: number }[]>

// A Selection's shape never changes in place, so its outline is worked out once per shape.
const outlines = new WeakMap<readonly GridPosition[], Outline>()

function outlineOf(cells: readonly GridPosition[]): Outline {
  const known = outlines.get(cells)
  if (known) return known
  const rows = new Map<number, Set<number>>()
  for (const { row, column } of cells) rows.set(row, (rows.get(row) ?? new Set()).add(column))
  const has = (row: number, column: number) => rows.get(row)?.has(column) === true
  const outline: Outline = new Map()
  for (const { row, column } of cells) {
    let around = 0
    AROUND.forEach(([down, across], bit) => {
      if (has(row + down, column + across)) around |= 1 << bit
    })
    if (around === ALL_AROUND) continue
    const beads = outline.get(row) ?? []
    beads.push({ column, around })
    outline.set(row, beads)
  }
  outlines.set(cells, outline)
  return outline
}

/** In grid px. */
type BeadBox = ReturnType<BoxOf>

/** In grid px: two edges this close are one. Boxes are whole fractions of a bead, never this near by chance. */
const TOUCH_PX = 0.01
/** In grid px, off a line's end: where the shape is probed for the way its outline turns there. */
const PROBE_PX = 0.5

function uncovered(from: number, to: number, covers: readonly (readonly [number, number])[]): [number, number][] {
  const left: [number, number][] = []
  let at = from
  for (const [start, end] of [...covers].sort((a, b) => a[0] - b[0])) {
    if (start - at > TOUCH_PX) left.push([at, Math.min(start, to)])
    at = Math.max(at, end)
  }
  if (to - at > TOUCH_PX) left.push([at, to])
  return left
}

// Of each side, the stretches no bead of the shape (`beads`: its own box and its neighbours') lies against, so on
// peyote and brick stitch a side half against a neighbour is drawn half. The line lies inside the bead; where the
// outline turns into the shape, the line across runs on to close the corner.
function drawBeadOutline(context: DrawingContext, own: BeadBox, beads: readonly BeadBox[]): void {
  const t = OUTLINE_PX
  const inShape = (x: number, y: number) => beads.some((bead) => x > bead.x && x < bead.x + bead.width && y > bead.y && y < bead.y + bead.height)
  const right = own.x + own.width
  const bottom = own.y + own.height
  /** Clear of each neighbour that `lies` against that side, over the `span` it lies there. */
  const free = (from: number, to: number, lies: (bead: BeadBox) => boolean, span: (bead: BeadBox) => readonly [number, number]) => {
    const against = beads.filter((bead) => bead !== own && lies(bead)).map(span)
    return uncovered(from, to, against.filter(([start, end]) => Math.min(to, end) - Math.max(from, start) > TOUCH_PX))
  }
  const meets = (edge: number, at: number) => Math.abs(edge - at) < TOUCH_PX
  const wide = (bead: BeadBox) => [bead.x, bead.x + bead.width] as const
  const tall = (bead: BeadBox) => [bead.y, bead.y + bead.height] as const
  /** How far a line across runs on past its end at `x`: its thickness where the shape lies on both sides of it
   * there. */
  const reach = (x: number, y: number, way: number) => (inShape(x + way * PROBE_PX, y - PROBE_PX) && inShape(x + way * PROBE_PX, y + PROBE_PX) ? t : 0)

  for (const [from, to] of free(own.x, right, (bead) => meets(bead.y + bead.height, own.y), wide)) {
    const start = from - reach(from, own.y, -1)
    context.fillRect(start, own.y, to + reach(to, own.y, 1) - start, t)
  }
  for (const [from, to] of free(own.x, right, (bead) => meets(bead.y, bottom), wide)) {
    const start = from - reach(from, bottom, -1)
    context.fillRect(start, bottom - t, to + reach(to, bottom, 1) - start, t)
  }
  for (const [from, to] of free(own.y, bottom, (bead) => meets(bead.x + bead.width, own.x), tall)) context.fillRect(own.x, from, t, to - from)
  for (const [from, to] of free(own.y, bottom, (bead) => meets(bead.x, right), tall)) context.fillRect(right - t, from, t, to - from)
}

// The outline runs round the outside and round each hole. Only the part in view is drawn; `origin` is the layer's first
// position on the Canvas, the cells being Canvas positions.
function drawShapeOutline(context: DrawingContext, weave: Weave, cells: readonly GridPosition[], view: VisiblePositions, origin: GridPosition, color: string): void {
  const boxOf = boxesOf(weave)
  context.fillStyle = color
  for (const [canvasRow, beads] of outlineOf(cells)) {
    const row = canvasRow - origin.row
    if (row < view.firstRow || row > view.lastRow) continue
    const { first, last } = view.columnsOf(row)
    for (const bead of beads) {
      const column = bead.column - origin.column
      if (column < first || column > last) continue
      const own = boxOf(row, column)
      const boxes = [own]
      AROUND.forEach(([down, across], bit) => {
        if (bead.around & (1 << bit)) boxes.push(boxOf(row + down, column + across))
      })
      drawBeadOutline(context, own, boxes)
    }
  }
}

/** For a layer whose view can't be culled by rows and columns (a Custom frame's). */
const EVERYWHERE: VisiblePositions = { firstRow: -Infinity, lastRow: Infinity, columnsOf: () => ({ first: -Infinity, last: Infinity }) }

/** In that layer's own positions, read only where the view reaches, so a big block costs what is on screen. `keeps`,
 * where some cells are another layer's, takes them as they are. */
function stampInView(stamp: PasteStamp, view: VisiblePositions, keeps?: (cell: GridPosition) => boolean): PastedCell[] {
  const cells: PastedCell[] = []
  const { top, left } = stamp
  for (let row = Math.max(view.firstRow, top); row <= Math.min(view.lastRow, top + stamp.rows - 1); row++) {
    const colors = stamp.colors[row - top]!
    const { first, last } = view.columnsOf(row)
    for (let column = Math.max(first, left); column <= Math.min(last, left + stamp.columns - 1); column++) {
      const color = colors[column - left]
      if (color && stamp.lands(row, column) && (!keeps || keeps({ row, column }))) cells.push({ row, column, color })
    }
  }
  return cells
}

/** Drawn in grid space, so its widths are divided by the zoom to stay screen px. */
const MARGIN_OUTLINE_DASH_PX = [4, 3]
const MARGIN_OUTLINE_RADIUS_PX = 12

function drawMarginOutline(context: DrawingContext, { x, y, width, height }: Region, zoom: number, opacity: number, theme: ProjectTheme): void {
  context.save()
  context.globalAlpha = opacity
  context.strokeStyle = theme.pieceLine
  context.lineWidth = 1 / zoom
  context.setLineDash(MARGIN_OUTLINE_DASH_PX.map((length) => length / zoom))
  context.beginPath()
  roundedRect(context, x, y, width, height, MARGIN_OUTLINE_RADIUS_PX / zoom)
  context.stroke()
  context.restore()
}

/** `--mirror-axis-width` and `--mirror-axis-dash`, in screen px at any zoom. */
const MIRROR_AXIS_WIDTH_PX = 1.25
const MIRROR_AXIS_DASH_PX = [5, 4]

/** `radius-sm`; the mirror lines after the first are at `--mirror-axis-soft`. */
const MIRROR_RING_RADIUS_PX = 8
const MIRROR_RING_WIDTH_PX = 2
const MIRROR_AXIS_SOFT = 0.45

/** In Mirror mode the Fold's mirror lines are 180° over the Fold apart, the first full and the others soft; in
 * Repeat mode its rays are 360° over it apart. The first is straight up or `startAngle` clockwise of it. */
function drawRadial(context: DrawingContext, centre: { x: number; y: number }, setting: MirrorSetting, box: Region, zoom: number, theme: ProjectTheme, startAngle = 0): void {
  const mirror = setting.mode === 'mirror'
  const step = (mirror ? Math.PI : 2 * Math.PI) / setting.fold
  // From the centre inside the box, no line to its edge is longer than its diagonal.
  const reach = Math.hypot(box.width, box.height)
  context.save()
  context.beginPath()
  context.rect(box.x, box.y, box.width, box.height)
  context.clip()
  context.strokeStyle = theme.mirror
  context.lineWidth = MIRROR_AXIS_WIDTH_PX / zoom
  context.setLineDash(MIRROR_AXIS_DASH_PX.map((length) => length / zoom))
  for (let turn = 0; turn < setting.fold; turn++) {
    const dx = Math.sin(startAngle + turn * step) * reach
    const dy = -Math.cos(startAngle + turn * step) * reach
    context.globalAlpha = mirror && turn > 0 ? MIRROR_AXIS_SOFT : 1
    context.beginPath()
    // A mirror line runs through the centre from its upward end; a ray runs out from the centre.
    if (mirror) {
      context.moveTo(centre.x + dx, centre.y + dy)
      context.lineTo(centre.x - dx, centre.y - dy)
    } else {
      context.moveTo(centre.x, centre.y)
      context.lineTo(centre.x + dx, centre.y + dy)
    }
    context.stroke()
  }
  context.globalAlpha = 1
  context.setLineDash([])
  context.lineWidth = MIRROR_RING_WIDTH_PX / zoom
  context.beginPath()
  context.arc(centre.x, centre.y, MIRROR_RING_RADIUS_PX / zoom, 0, Math.PI * 2)
  context.stroke()
  context.restore()
}

function drawAreaRect(context: DrawingContext, weave: Weave, space: Space, rect: Rect, color: string, view: () => VisiblePositions, origin: GridPosition, theme: ProjectTheme): void {
  drawSelection(context, weave, space, { top: rect.row, left: rect.column, rows: rect.rows, columns: rect.columns }, color, view, origin, theme)
}

/** In beads from the first bead of the line that starts furthest out, so the half bead a shift adds moves none; one the
 * Area does not offer is not drawn. They end at `edge`, the line drawn round the Area. In the layer's own px; widths
 * are divided by the zoom. */
function drawMirrorAxes(context: DrawingContext, weave: Weave, frame: Rect, edge: Region, setting: MirrorSetting, zoom: number, theme: ProjectTheme): void {
  if (!isMirrorOn(setting)) return
  const area = positionsBoxPx(weave, frame.row, frame.column, frame.rows, frame.columns)
  const cell = cellSizePx(weave.technique, weave.cell)
  const lines = mirrorLines(weave, frame, setting)
  if (lines.radial) {
    // Its centre counts the shift itself, so from the corner the shift leaves out.
    const { x, y } = gridBox(weave, frame)
    drawRadial(context, { x: x + lines.radial.centre.x * cell.width, y: y + lines.radial.centre.y * cell.height }, { ...setting, fold: lines.radial.fold }, edge, zoom, theme)
    return
  }
  if (lines.leftRight.length === 0 && lines.topBottom.length === 0) return
  context.save()
  context.strokeStyle = theme.mirror
  context.lineWidth = MIRROR_AXIS_WIDTH_PX / zoom
  context.setLineDash(MIRROR_AXIS_DASH_PX.map((length) => length / zoom))
  context.beginPath()
  for (const offset of lines.leftRight) {
    const at = area.x + offset * cell.width
    context.moveTo(at, edge.y)
    context.lineTo(at, edge.y + edge.height)
  }
  for (const offset of lines.topBottom) {
    const at = area.y + offset * cell.height
    context.moveTo(edge.x, at)
    context.lineTo(edge.x + edge.width, at)
  }
  context.stroke()
  context.restore()
}

/** In the Frame's own px. A round shape has Radial's ring and lines about the layout's centre, the side count as the
 * Fold, the first along the first Seam; any other, in Mirror mode, its straight line through the layout's centre. */
function drawLayoutAxes(context: DrawingContext, symmetry: LayoutSymmetry & { centre: LayoutPoint }, box: Region, setting: MirrorSetting, zoom: number, theme: ProjectTheme): void {
  if (!isMirrorOn(setting)) return
  const { leftRight, topBottom, radial } = shapeOwnAxes(symmetry)
  const centre = { x: box.x + symmetry.centre.x * CELL_SIZE_PX, y: box.y + symmetry.centre.y * CELL_SIZE_PX }
  if (radial) {
    drawRadial(context, centre, { ...setting, fold: symmetry.fold }, box, zoom, theme, symmetry.line)
    return
  }
  if (setting.mode !== 'mirror' || !(leftRight || topBottom)) return
  context.save()
  context.strokeStyle = theme.mirror
  context.lineWidth = MIRROR_AXIS_WIDTH_PX / zoom
  context.setLineDash(MIRROR_AXIS_DASH_PX.map((length) => length / zoom))
  context.beginPath()
  if (leftRight) {
    context.moveTo(centre.x, box.y)
    context.lineTo(centre.x, box.y + box.height)
  }
  if (topBottom) {
    context.moveTo(box.x, centre.y)
    context.lineTo(box.x + box.width, centre.y)
  }
  context.stroke()
  context.restore()
}

/** By the position's own layer: a Canvas position never is. Given `ref`, on that Frame only; else on any. */
function onFrame(frame: FrameSheet | undefined, geometry: LayerGeometry | undefined, position: GridPosition, ref?: FrameRef): boolean {
  if (frame === undefined || !position.layer) return false
  // A Custom frame's positions are named by round and place, which its rectangle does not bound.
  return isFrameLayer(position.layer) && (ref === undefined || position.layer === ref) && (!geometry?.grid || frameContains({ row: 0, column: 0, rows: frame.rows, columns: frame.columns }, position))
}

/** Clears what was there first. On the Canvas it goes a layer at a time: the Canvas's in its Weave, then the Frame's
 * in its own from its first position's corner, its items counted from its first position. */
export function renderOverlay(context: DrawingContext, input: OverlayInput): void {
  // The one this surface is, else the first.
  const ref: FrameRef = isFrameLayer(input.layer) ? input.layer : firstFrameId(input.project)
  const { project, region, zoom, pixelRatio = 1, theme = DEFAULT_THEME, frameTheme = theme, space = spaceOf(input.project, false, ref), preview, selection, marksArea = false, rulers, frameEditing, selectionHandles, marginOutline = 0, margin = MARGIN, pointer, rowMarks, letters, counts, order, mirror, mirrorArea, areaSheet, rowMotion, thread, replaceLook, covered = [], layer } = input

  context.setTransform(1, 0, 0, 1, 0, 0)
  if (!input.over) context.clearRect(0, 0, region.width * pixelRatio, region.height * pixelRatio)

  const showRows = rowMarks ?? rowProgressOn(project, ref)
  const ruled = space.open && rulers !== undefined && (frameById(project, ref) !== undefined || Object.keys(beadsOfLayer(project, 'canvas')).length > 0)
  if (!showRows && !preview && !selection && !ruled && !frameEditing && !pointer && !(marginOutline > 0) && !mirror && !replaceLook) {
    return
  }

  setGridTransform(context, space.extent, region, zoom, quarterTurnOf(project), pixelRatio)
  // Bitmaps of beads are made at the size they are on the screen, so they are blitted as they are, not resampled.
  context.imageSmoothingEnabled = false

  const frame = space.open ? frameById(project, ref) : undefined
  const ofCanvas = space.open && !isFrameLayer(layer)
  const ofFrame = !space.open || layer !== 'canvas'
  const canvasWeaveOf = canvasWeave(project)
  const frameSpace = frame ? spaceOf(project, false, ref) : undefined
  const geometry = frame || !space.open ? geometryDrawnAlone(project, ref) : undefined

  const offFrame = <T extends GridPosition>(cells: readonly T[]): T[] => cells.filter((cell) => !onFrame(frame, geometry, cell))
  const ownLayer: Layer = space.open ? (selection ? selectionLayerOf(selection) : 'canvas') : ref
  const canvasSelection = selection && ownLayer === 'canvas' ? selection : undefined
  const canvasView = () => visibleBeadsInSpace(canvasWeaveOf, space, region, zoom, quarterTurnOf(project))
  const offFrameStamp = (stamp: PasteStamp) => (stamp.layer === 'canvas' ? stampInView(stamp, canvasView(), frame && ((cell) => !onFrame(frame, geometry, cell))) : [])
  const canvasCells = preview && space.open ? splitOnce(preview.cells, project, space, 'canvas', offFrame) : []
  const canvasStamp = preview?.stamp && space.open ? offFrameStamp(preview.stamp) : []

  const standingIn = (on: ViewLayer) => standingOn(project, on, replaceLook)
  const seen = regionInGridSpace(space.extent, region, zoom, quarterTurnOf(project))
  const marginBox = space.open && ofFrame && marginOutline > 0 ? marginSheetPx(project, ref, margin)?.sheet : undefined
  if (marginBox) drawMarginOutline(context, marginBox, zoom, marginOutline, theme)
  const canvasArea = mirror?.place?.layer === 'canvas' ? mirror.place.area : undefined
  const wholeFrame = mirror?.place?.layer === 'frame' ? mirror : undefined
  const inCanvasArea: InArea = canvasArea ? (cell) => frameContains(canvasArea, cell) : NOWHERE
  const selectionColor = marksArea ? theme.mirror : theme.marker
  const ownsLayer = (on: ViewLayer) => (isFrameLayer(on) ? ofFrame && on === ref : ofCanvas || !space.open)

  // From the bottom up: a bead faded, the Selection on it, the hover preview over that, and the marker lifted above its
  // row.
  if (ofCanvas) {
    if (replaceLook) {
      context.save()
      context.beginPath()
      // Round every sheet, which lie over the Canvas's beads.
      context.rect(seen.left, seen.top, seen.right - seen.left, seen.bottom - seen.top)
      for (const { x, y, width, height } of covered) context.rect(x, y, width, height)
      context.clip('evenodd')
      drawStandingOutline(context, standingIn('canvas')!, { project, layer: 'canvas', zoom, view: seen, theme: shapesOf(theme, zoom * pixelRatio) })
      context.restore()
    }
    if (canvasSelection) drawSelection(context, canvasWeaveOf, space, canvasSelection, selectionColor, canvasView, { row: 0, column: 0 }, theme)
    if (preview && canvasCells.length) drawPreviewInView(context, canvasWeaveOf, space, canvasCells, preview, shapesOf(theme, zoom * pixelRatio), zoom * pixelRatio, inCanvasArea, canvasView, emptiedColorOf(theme, 'canvas', zoom * pixelRatio))
    if (preview && canvasStamp.length) drawStampPreview(context, canvasWeaveOf, space, canvasStamp, preview, shapesOf(theme, zoom * pixelRatio), zoom * pixelRatio, inCanvasArea)
    if (canvasArea) {
      drawAreaRect(context, canvasWeaveOf, space, canvasArea, theme.mirror, canvasView, { row: 0, column: 0 }, theme)
      drawMirrorAxes(context, canvasWeaveOf, canvasArea, positionsBoxPx(canvasWeaveOf, canvasArea.row, canvasArea.column, canvasArea.rows, canvasArea.columns), mirror!, zoom, theme)
    }
  }

  const sheetSpace = space.open ? frameSpace : space
  if (ofFrame && sheetSpace && (frame || !space.open)) {
    const sheetWeave = frameWeave(project, ref)
    const origin = { x: 0, y: 0 }
    // The Frame's own px are its Bead's size over the Canvas's; drawn alone, they are the space's.
    const scale = frame ? frameScale(project, ref) : 1
    const onSheet = <T extends GridPosition>(cells: readonly T[]): T[] => (frame ? cells.filter((cell) => onFrame(frame, geometry, cell, ref)) : [...cells])
    // A shape keeps its positions, counted from the layer's first, so its outline is worked out only once.
    const layerOrigin = { row: 0, column: 0 }
    const sheetSelection = selection && ownLayer === ref ? selection : undefined
    const sheetView = (): VisiblePositions => {
      if (geometry!.grid) return visibleBeadsInSpace(sheetWeave, space, region, zoom, quarterTurnOf(project), origin, scale)
      // A Custom frame's cells are named by round and place: only those its rectangle holds can be on it.
      return frame ? { firstRow: 0, lastRow: frame.rows - 1, columnsOf: () => ({ first: 0, last: frame.columns - 1 }) } : EVERYWHERE
    }
    const onSheetStamp = (stamp: PasteStamp) => (frame && stamp.layer !== ref ? [] : stampInView(stamp, sheetView()))
    context.save()
    context.translate(origin.x, origin.y)
    if (scale !== 1) context.scale(scale, scale)
    const inPass = showRows ? beadsInPass(project, sheetSpace, geometry!, undefined, ref, geometry!.grid ? sheetView() : undefined) : []
    const draft = drawsDraft(zoom * scale * pixelRatio)
    const pickUp = inPass.length > 0 && !draft ? pickUpOf(project, ref) : undefined
    // None while Replace color dims the row: its Letters then say what each bead would become.
    const numbers = pickUp && !replaceLook?.dims ? rowNumbersOf(pickUp, { counts, order, letters, zoom: zoom * scale }) : undefined
    // Under the current pass, so on peyote and brick stitch its lifted beads still lie over the one just finished.
    for (const { pass, elapsed } of showRows ? (rowMotion?.glints ?? []) : []) {
      const finished = beadsInPass(project, sheetSpace, geometry!, pass, ref).filter(isPainted)
      if (elapsed >= glintMs(finished.length)) continue
      if (elapsed < ROW_MOTION.dimDelay) drawLiftedBeads(context, finished, sheetWeave, zoom * scale, pixelRatio, theme, letters, 0)
      drawGlint(context, finished, sheetWeave, elapsed, shapesOf(theme, zoom * scale * pixelRatio))
    }
    if (showRows) {
      // Its outline comes after the Selection.
      drawRaisedShadow(context, inPass, sheetWeave, zoom * scale * pixelRatio, theme)
      drawLiftedBeads(context, inPass, sheetWeave, zoom * scale, pixelRatio, space.open ? canvasLook(frameTheme) : frameTheme, numbers ? undefined : letters, CURRENT_ROW_BRIGHTNESS, RAISE_PX, space.open && !draft, replaceLook?.dims ? standingIn(ref) : undefined)
    }
    if (sheetSelection) drawFrameSelection(context, frameById(project, ref) ?? sheetSpace, geometry!, sheetWeave, sheetSpace, sheetSelection, selectionColor, sheetView, layerOrigin, theme)
    // In the Frame's own positions from its first, drawn alone too.
    const mirrored = wholeFrame && geometry!.grid ? frameById(project, ref) : undefined
    if (mirrored) {
      const whole = { row: 0, column: 0, rows: mirrored.rows, columns: mirrored.columns }
      drawMirrorAxes(context, sheetWeave, whole, gridBox(sheetWeave, whole), wholeFrame!, zoom * scale, theme)
    }
    const symmetry = wholeFrame && !geometry!.grid ? geometry!.symmetry?.() : undefined
    if (symmetry) drawLayoutAxes(context, symmetry, gridBox(sheetWeave, { row: 0, column: 0, rows: sheetSpace.rows, columns: sheetSpace.columns }), wholeFrame!, zoom * scale, theme)
    const sheetCells = preview ? splitOnce(preview.cells, project, space, ref, onSheet) : []
    const sheetStamp = preview?.stamp ? onSheetStamp(preview.stamp) : []
    const inFrameArea = wholeFrame ? ALL_IN_AREA : NOWHERE
    if (preview && sheetCells.length + sheetStamp.length > 0) {
      const emptied = emptiedColorOf(frameTheme, ref, zoom * scale * pixelRatio)
      if (!geometry!.grid) drawTurnedPreview(context, geometry!, beadRoundness(sheetWeave.technique, sheetWeave.cell), [...sheetCells, ...sheetStamp], preview, shapesOf(theme, zoom * scale * pixelRatio), inFrameArea, emptied)
      else {
        if (sheetCells.length) drawPreviewInView(context, sheetWeave, sheetSpace, sheetCells, preview, shapesOf(theme, zoom * scale * pixelRatio), zoom * scale * pixelRatio, inFrameArea, sheetView, emptied)
        if (sheetStamp.length) drawStampPreview(context, sheetWeave, sheetSpace, sheetStamp, preview, shapesOf(theme, zoom * scale * pixelRatio), zoom * scale * pixelRatio, inFrameArea)
      }
    }
    if (inPass.length > 0) {
      const alpha = context.globalAlpha
      if (replaceLook?.dims) context.globalAlpha = alpha * REPLACE_DIM.rowMark
      if (draft) drawBeadRings(context, inPass, sheetWeave, flatLook(theme))
      else {
        drawRowOutline(context, inPass, pickUp, { weave: sheetWeave, zoom: zoom * scale, theme, letters, labels: numbers?.labels, threaded: !!thread })
        // Under the pointer the bead shows what it would become, as it does without its Letter.
        const previewed = new Set([...sheetCells, ...sheetStamp].map(positionKey))
        if (numbers) drawRowNumbers(context, inPass, pickUp!, numbers, { zoom: zoom * scale, theme, covered: previewed })
      }
      context.globalAlpha = alpha
    }
    if (replaceLook) {
      const view = { left: seen.left / scale, right: seen.right / scale, top: seen.top / scale, bottom: seen.bottom / scale }
      drawStandingOutline(context, standingIn(ref)!, { project, layer: ref, sheet: { space: sheetSpace, geometry: geometry! }, zoom: zoom * scale, view, theme: shapesOf(theme, zoom * scale * pixelRatio) })
    }
    context.restore()
  }

  // The Mirror's first so a Selection's lies over it where the two meet; under the rulers and the hot corners.
  const outset = areaSheet?.outset ?? NO_OUTSET
  const selectionBox = selection && space.open && !selection.cells && areaSheet && ownsLayer(ownLayer) ? areaSheet.surface.areaBox(selectionFrame(selection), ownLayer) : undefined
  if (areaSheet && ofCanvas && canvasArea) drawAreaSheet(context, areaSheet.surface.areaBox(canvasArea, 'canvas'), outset, theme.mirror, pixelRatio)
  if (areaSheet && selectionBox) drawAreaSheet(context, selectionBox, outset, selectionColor, pixelRatio)

  // The rulers are laid out in the viewport's own px, over everything the grid-space drawing above made.
  if (ruled && rulers) {
    drawRulers(context, {
      project,
      surface: rulers.surface,
      layout: layer && space.open ? rulersOf(rulers.layout, isFrameLayer(layer) ? 'frame' : 'piece') : rulers.layout,
      pixelRatio,
      theme,
      rowMarks: showRows,
      ...(replaceLook?.dims ? { markAlpha: REPLACE_DIM.rowMark } : {}),
      glide: rowMotion?.glide,
      thread,
    }, ref)
  }
  if (space.open && ofFrame && rulers && frameEditing && frameById(project, ref)) {
    drawFrameEditing(context, {
      frame: frameById(project, ref)!,
      surface: rulers.surface,
      pixelRatio,
      theme,
      touch: frameEditing.touch,
      hot: frameEditing.hot,
      // Shows with the Rulers off too: the Frame's rulers are always on.
      tooltip: frameEditing.tooltip,
    })
  }
  // The Area's corners first, so a Selection's lie over them where the two meet. An Area's or a Selection's size is a
  // number too: the Rulers toggle hides its Tooltip with the rest.
  const sized = (handles: AreaHandles) => (rulers?.layout.numbers === false ? '' : (handles.tooltip ?? ''))
  if (mirrorArea && ofCanvas && canvasArea) {
    drawAreaCorners(context, { ...mirrorArea, box: mirrorArea.surface.areaBox(canvasArea, 'canvas'), outset, pixelRatio, theme, color: theme.mirror, tooltip: sized(mirrorArea) })
  }
  if (selection && selectionHandles && space.open && ownsLayer(ownLayer) && selectionHasHandles(selection)) {
    drawAreaCorners(context, { ...selectionHandles, box: selectionHandles.surface.areaBox(selectionFrame(selection), ownLayer), outset, pixelRatio, theme, color: selectionColor, tooltip: sized(selectionHandles) })
  }
  // The marker is in the Canvas's drawing's px: one Frame's surface draws it for every Frame, in that Frame's Bead.
  if (pointer && (isFrameLayer(pointer.layer) ? ofFrame : ofCanvas || !space.open)) {
    const on: FrameRef = isFrameLayer(pointer.layer) && frameById(project, pointer.layer) ? pointer.layer : ref
    const pointerWeave = isFrameLayer(pointer.layer) ? frameWeave(project, on) : canvasWeaveOf
    const scaled = isFrameLayer(pointer.layer) && space.open ? frameScale(project, on) : 1
    drawPointer(context, pointerWeave.technique, pointerWeave.cell, zoom * scaled, pixelRatio, pointer, shapesOf(theme, zoom * scaled * pixelRatio))
  }
}
