<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, toRef, useTemplateRef, watch } from 'vue'
import { isFrameLayer, type FrameId, type FrameRef, type GridPosition, type PreviewCell } from '../../domain/grid'
import { cellUnder } from '../../domain/sheets'
import { layerAt } from '../../domain/layers'
import type { Handedness, InputMode } from '../../domain/inputMode'
import { frameById, framesOf, layerOf, orientationOf, quarterTurnOf, rowMarksOn, withCanvas, firstFrameId, frameIdOf } from '../../domain/layerRecord'
import { withFrameCentre, withTableTurned } from '../../domain/framePlacement'
import { tiltOf } from '../../domain/canvasOrientation'
import type { Rotation } from '../../domain/grid'
import { placedFrame } from '../../domain/layerWeave'
import { rowProgressOn } from '../../domain/rowProgress'
import type { Project } from '../../domain/project'
import type { ReplaceLook } from '../../domain/replaceColor'
import { clamp } from '../../domain/clamp'
import type { TablePoint } from '../../domain/table'
import { selectionFrame, selectionLayer, type PasteStamp, type Selection } from '../../domain/selection'
import { toolCapabilities, type ToolCapabilities } from '../../domain/tool'
import type { Size } from '../../rendering/cellSize'
import { SETTLE_MS, twistTransform } from '../../rendering/gestureView'
import type { HeldFrameLook, SheetShape } from '../../rendering/heldFrame'
import { marginForm, marginScale } from '../../rendering/marginForm'
import { MARGIN_PX } from '../../rendering/marginSizes'
import { marginSheetPx, type ExpandedPaper } from '../../rendering/projectRenderer'
import { rulerFontAtFull } from '../../rendering/rulerScale'
import type { ExpandedContent } from '../../rendering/expandedSheet'
import type { DrawnReference } from '../../rendering/referenceImage'
import { rulerLayout, type RulerLayout } from '../../rendering/rulers'
import { ruledPieces, type RuledPieces } from '../../rendering/ruledPieces'
import type { HeldFrame } from '../../composables/project/useFrameFlow'
import { useIdlePieces } from '../../composables/canvas/idlePieces'
import { spaceOf } from '../../rendering/space'
import type { FrameAnchor, SelectionAnchor } from '../../composables/tools/selectionBarPlacement'
import { frameCentreIn, frameMiddleIn, frameRotation } from '../../rendering/framePin'
import { surfaceView, type Region, type Scroll, type SurfaceView, type SurfaceViewInput } from '../../rendering/surfaceView'
import { tableTurnView, type TableTurnView } from '../../rendering/tableTurnView'
import { canvasDrawing, frameDrawing, type LayerDrawing } from '../../rendering/layerDrawings'
import type { TwistPhase } from '../../composables/canvas/useCanvasView'
import { useCanvasBackground } from '../../theme/useCanvasBackground'
import { cssZoomOf } from '../../composables/ui/cssZoom'
import { useBeadLayer, useFrameScheduler, type LaidFrame } from './surface/useSurfaceDrawing'
import { useCarryLayer } from './surface/useCarryLayer'
import type { CarriedPieceMove } from '../../composables/tools/useSelectionGesture'
import { useEmptyCanvasLook } from './surface/useEmptyCanvasLook'
import { useMarginCue, useSurfaceOverlay } from './surface/useSurfaceOverlay'
import { placeFrame, type MirrorSetting } from '../../domain/mirror'
import { useSurfacePointer, type SurfacePointerEvents } from './surface/useSurfacePointer'
import { useRowMotion } from './surface/useRowMotion'
import { useThreadRun } from './surface/useThreadRun'
import type { ShownThread } from '../../composables/project/useRowThread'
import { threadLine } from '../../rendering/threadRun'
import { NEEDLE_PX } from '../../rendering/needle'
import { NEEDLE_HIT_PX, type NeedleAnchor } from './needleAnchor'
import { useFrameTurn } from './surface/useFrameTurn'
import { useLookFade } from './surface/useLookFade'
import type { RowPress } from '../../composables/project/useRowOps'
import PatternDone from './PatternDone.vue'
import { loadCatalogWhen, useBeadColorsList } from '../../composables/palette/useBeadColors'
import { projectPalette } from '../../domain/palette'
import { colorLabel } from '../../i18n/colorLabel'
import { useI18n } from '../../i18n/useI18n'
import { PATTERN_DONE_STARS } from '../../rendering/rowMotion'

// Two screen-sized canvases (ADR 0018, ADR 0026): beads and dots, and the overlay; `scroll` and `zoom` decide what
// shows.
const props = withDefaults(defineProps<{
  project: Project
  /** 1 is a bead 20 px across. */
  zoom: number
  /** The viewport's top-left corner, in displayed px from the bead at row 0, column 0. */
  scroll: Scroll
  /** In degrees: live while two fingers twist it; the Project's when left out. */
  orientation?: number
  /** While two fingers twist the Canvas, or it eases onto a quarter turn after them, the drawing is held as it is
   * and turned whole. */
  twist?: TwistPhase
  /** Absent, no tool is in hand and the bead-shaped marker shows over the beads. */
  tools?: ToolCapabilities
  /** The hovered bead, or a whole copied block under the cursor. */
  previewCells?: PreviewCell[]
  /** A copied block under the cursor on a grid, aimed where Paste would land it: drawn only where it shows. */
  previewStamp?: PasteStamp
  /** Drawn faintly, on beads that carry no color of their own; null for a neutral outline when no Palette color is
   * selected. */
  previewColor?: string | null
  /** The position the open Radial toolbox was pressed on keeps the hover's outline, so it is clear which bead Pick
   * color from Canvas means once the ring has moved off it. */
  outlinedCell?: GridPosition
  selection?: Selection
  /** A Canvas Piece held by its move grip: drawn once on a canvas of its own over `project`, which has it lifted
   * out. */
  carriedPiece?: CarriedPieceMove
  /** The Project is one image to a screen reader, summed up. */
  label?: string
  /** Absent, every pointer draws. */
  inputMode?: InputMode
  /** Which hand holds the pen: its marker stands off the tip away from that hand. Right when not given. */
  handedness?: Handedness
  /** The Pieces' lines go with the rulers; the Frame's line is drawn either way. */
  showRulers?: boolean
  /** While a Paint or Eraser stroke goes on the rulers keep their Pieces. */
  stroking?: boolean
  /** "13×13 ≈ 2.1 × 2.1 cm", by the Frame's id, while it is being set. */
  frameTooltips?: Readonly<Record<string, string>>
  settingFrames?: readonly FrameId[]
  heldFrame?: HeldFrame
  /** The one `expanded` is about, which the surface draws as its own Frame layer; the first when none is. */
  expandedFrame?: FrameId
  selectionTooltip?: string
  areaTooltip?: string
  /** Counts the Selections refused off the pointer (a Shift+arrow into the margin, a Piece tap there): each one
   * shows the margin outline for 1s. */
  selectionRefusals?: number
  mirror?: MirrorSetting
  /** Counts the Fill presses Fill reach has refused: each shows the not-allowed pointer for 1s. */
  fillRefusals?: number
  /** The Pattern's motion plays from the press, never from the pointer changing. */
  rowPress?: RowPress
  /** Shown through a Frame's current row: the needle runs along it once. */
  thread?: ShownThread
  /** Counts the presses of Rotate Frame: each is seen turning, never an Undo. */
  frameTurns?: number
  /** Only the Frame the surface draws as its own plays the turn. */
  frameTurned?: FrameId
  reference?: DrawnReference
  /** While a color is about to be replaced, or traced from a list's row. */
  replaceLook?: ReplaceLook
  /** Absent, no hold is timed. */
  holdOpens?: boolean
  /** Counts the holds a pinch has ended: each stops the hold being timed. */
  holdEnds?: number
  /** The press the toolbox opens on then moves it here. */
  toolboxOpen?: boolean
  /** None unexpanded. The paper covers the drawing area; the Frame's numbers keep the size the content names, held
   * at the rows' window's edge. */
  expanded?: ExpandedContent
}>(), { tools: () => toolCapabilities(undefined) })

const emit = defineEmits<SurfacePointerEvents & {
  /** In the surface's pixels, following pan and zoom. */
  'selection-anchor': [anchor: SelectionAnchor | undefined]
  /** In the surface's pixels; none while the Mirror is off. */
  'mirror-anchor': [anchor: SelectionAnchor | undefined]
  /** In the surface's pixels; none once the sheet is out of view. */
  'frame-anchor': [anchor: FrameAnchor | undefined]
  /** As `frame-anchor`, for every Frame; a Frame out of view has none. */
  'frame-anchors': [anchors: Readonly<Record<string, FrameAnchor>>]
  /** In the surface's pixels: the needle at each shown Frame's current row, or its place while the thread shows; a
   * Frame without one has none. */
  'needle-anchors': [anchors: Readonly<Record<string, NeedleAnchor>>]
  /** Every bead in view was drawn. */
  drawn: []
  'surface-view': [view: SurfaceView]
}>()

const canvasBackground = useCanvasBackground(() => props.project)
const piecesWhenIdle = useIdlePieces()
const theme = canvasBackground.projectTheme
const frameTheme = canvasBackground.frameTheme

const rootEl = ref<HTMLElement>()
const baseEl = ref<HTMLCanvasElement>()
const overlayEl = ref<HTMLCanvasElement>()
const fadeEl = ref<HTMLCanvasElement>()
const turnEl = ref<HTMLCanvasElement>()
const standInEl = ref<HTMLCanvasElement>()
const carryEl = ref<HTMLCanvasElement>()
const lookEl = ref<HTMLCanvasElement>()

/** In the surface's own px: the canvases are exactly this big. */
const size = ref({ width: 0, height: 0 })
/** The Homepage draws its demo larger; the editor is at 1. */
let drawnZoom = 1
let resizeObserver: ResizeObserver | undefined

function measure(): void {
  const root = rootEl.value
  if (!root) return
  const box = root.getBoundingClientRect()
  const zoom = cssZoomOf(root)
  const width = Math.round(box.width / zoom)
  const height = Math.round(box.height / zoom)
  // A new zoom alone draws the canvases again, at the device's pixels it now covers.
  if (width !== size.value.width || height !== size.value.height || zoom !== drawnZoom) {
    drawnZoom = zoom
    size.value = { width, height }
  }
}

// A Table turned off a quarter turn is drawn at that quarter turn on a larger square turned the rest about the
// surface's middle (`tableTurnView`), so its hit test, rulers and handles keep the quarter turn's own mapping. All
// layers share the one surface.
const shownOrientation = computed(() => props.orientation ?? orientationOf(props.project))
const tableView = computed(() => tableTurnView(size.value, tiltOf(shownOrientation.value)))
const canvasDrawn = computed(() => canvasDrawing(tableView.value, shownOrientation.value, props.scroll))
const quarterTurn = computed(() => canvasDrawn.value.rotation)
/** Itself, unless its Canvas is drawn at another quarter turn (a live twist past half way, or the Frame's own
 * surface). */
const projectAt = (rotation: Rotation): Project => (quarterTurnOf(props.project) === rotation ? props.project : withCanvas(props.project, { orientation: rotation }))
/** The whole Table at the angle shown, every layer turning with it. */
const shownProject = computed(() => (props.orientation === undefined ? props.project : withTableTurned(props.project, shownOrientation.value)))
/** Itself, unless a live twist has passed half way to another quarter turn. */
const drawnProject = computed(() => projectAt(quarterTurn.value))
/** The view's scroll, less how far the larger square reaches past the surface. */
const drawnScroll = computed(() => canvasDrawn.value.scroll)
const drawnSize = computed(() => tableView.value.drawn)
function viewProps(view: { project: Project; zoom: number; scroll: Scroll }): typeof props {
  return new Proxy(props, {
    get: (target, key) => (key === 'project' ? view.project : key === 'scroll' ? view.scroll : key === 'zoom' ? view.zoom : Reflect.get(target, key)),
  })
}

/** The expanded one, else the first, so the expanded sheet and everything laid by the Frame's line follow the Frame
 * expanded. */
const primary = computed<FrameId>(() => (props.expandedFrame && frameById(props.project, props.expandedFrame) ? props.expandedFrame : firstFrameId(props.project)))

/** Built once and handed to both layers, so they can't disagree about where a position is. */
const space = computed(() => spaceOf(props.project, true, primary.value))

const canvasWeave = computed(() => layerOf(props.project, 'canvas').weave)

function viewAt(rotation: Rotation, scroll: Scroll, viewport: Size, frameDrawn?: SurfaceViewInput['frameDrawing'], ref: FrameRef = primary.value, others?: SurfaceViewInput['others']): SurfaceView {
  const weave = canvasWeave.value
  return surfaceView({ space: space.value, technique: weave.technique, techniqueSettings: weave.techniqueSettings, cell: weave.cell, frame: placedFrame(props.project, ref), frameLayer: ref, rotation, zoom: props.zoom, scroll, viewport, frameDrawing: frameDrawn, others })
}

/** At the Frame's own quarter turn on the shared square, pinned where it lies on the Table, so a turn of the Canvas
 * never moves it. */
function drawingOf(ref: FrameRef): LayerDrawing {
  const frame = frameById(props.project, ref)
  const canvas = canvasDrawn.value
  if (!frame) return canvas
  const rotation = frameRotation(shownProject.value, ref)
  return frameDrawing({
    view: tableView.value,
    rotation,
    // Its centre shows where it lies on the table, and its drawing is pinned there.
    pin: () => ({
      displayed: frameMiddleIn(props.project, viewAt(rotation, { x: 0, y: 0 }, size.value, undefined, ref), ref),
      onScreen: tableView.value.toScreen(frameCentreIn(shownProject.value, viewAt(canvas.rotation, canvas.scroll, tableView.value.drawn, undefined, ref), ref)),
    }),
  })
}
const frameDrawn = computed<LayerDrawing>(() => drawingOf(primary.value))

interface OtherFrame {
  ref: FrameRef
  drawing: LayerDrawing
  project: Project
  view: SurfaceView
}
/** In layer order: all of them, or the expanded one alone, which is then all there is to see. */
const shownFrames = computed(() => framesOf(props.project).filter((frame) => !props.expanded || frameIdOf(frame) === primary.value))
/** Every shown Frame but the primary, each on its own drawing, then laid onto the Frame surface's. */
const otherFrames = computed<OtherFrame[]>(() =>
  shownFrames.value.filter((frame) => frameIdOf(frame) !== primary.value).map((frame) => {
    const ref = frameIdOf(frame)
    const drawing = drawingOf(ref)
    return { ref, drawing, project: projectAt(drawing.rotation), view: viewAt(drawing.rotation, drawing.scroll, tableView.value.drawn, undefined, ref) }
  }),
)
const frameSurface = computed((): SurfaceView => viewAt(frameDrawn.value.rotation, frameDrawn.value.scroll, tableView.value.drawn))
/** At the Frame surface's quarter turn, which its margin sheet, rulers and title block are laid out in. */
const frameProject = computed(() => projectAt(frameDrawn.value.rotation))
const everyFrame = computed<OtherFrame[]>(() =>
  shownFrames.value.map((frame) => {
    const ref = frameIdOf(frame)
    return ref === primary.value ? { ref, drawing: frameDrawn.value, project: frameProject.value, view: frameSurface.value } : otherFrames.value.find((other) => other.ref === ref)!
  }),
)

/** Past the drawing area, so the paper's edge is never seen. */
const PAPER_OVERHANG_PX = 24
/** In grid px, over the whole drawing area; the page lays the rails on it. */
const expandedPaper = computed<ExpandedPaper | undefined>(() => {
  if (!props.expanded || !frameById(props.project, primary.value)) return undefined
  const { width, height } = tableView.value.drawn
  const corners = [frameSurface.value.pointToGrid({ x: -PAPER_OVERHANG_PX, y: -PAPER_OVERHANG_PX }), frameSurface.value.pointToGrid({ x: width + PAPER_OVERHANG_PX, y: height + PAPER_OVERHANG_PX })]
  const x = Math.min(corners[0]!.x, corners[1]!.x)
  const y = Math.min(corners[0]!.y, corners[1]!.y)
  return { sheet: { x, y, width: Math.abs(corners[1]!.x - corners[0]!.x), height: Math.abs(corners[1]!.y - corners[0]!.y) }, radius: 0 }
})

/** In the Frame drawing's grid px; expanded, the whole paper. */
const sheetGrid = computed((): Region | undefined => expandedPaper.value?.sheet ?? marginSheetPx(frameProject.value, primary.value)?.sheet)

/** Built once, so the pointer and the Frame's handles agree with what is drawn. Its points are the Canvas drawing's;
 * the Frame layer lies in it by its own transform. */
const surface = computed((): SurfaceView => {
  const canvas = canvasDrawn.value
  const frame = frameDrawn.value
  // The margin sheet takes no press whatever lies under it. Expanded, that is the paper drawn in its place, not the
  // 4-position sheet.
  const sheet = sheetGrid.value
  const others = otherFrames.value.map(({ ref, drawing, project }) => ({
    frame: placedFrame(props.project, ref)!,
    frameLayer: ref,
    frameDrawing: { rotation: drawing.rotation, scroll: drawing.scroll, sheet: marginSheetPx(project, ref)?.sheet },
  }))
  return viewAt(canvas.rotation, canvas.scroll, tableView.value.drawn, { rotation: frame.rotation, scroll: frame.scroll, sheet }, undefined, others)
})
/** Counted once per edit, and held through a stroke, growing only where it paints, until it ends. */
const pieces = computed<RuledPieces>((previous) =>
  ruledPieces(previous, props.project, { numbers: props.showRulers ?? true, stroking: props.stroking ?? false, idleWalk: (beads, weave) => piecesWhenIdle('rulers', beads, weave) }),
)

/** 11px, 12px on a phone. */
function rulerFontPx(): number {
  return rulerFontAtFull(window.innerWidth <= 743)
}

/** At this zoom: the Frame's numbers hang on the sheet. */
function sheetLookOf(project: Project, ref: FrameRef) {
  const band = (marginSheetPx(project, ref)?.band ?? 0) * props.zoom
  return band ? { sheet: marginForm(band), sheetScale: marginScale(band) } : {}
}
const sheetLook = computed(() => sheetLookOf(frameProject.value, primary.value))

/** Laid out once: the overlay draws the rulers and a press asks them what it selects, so the two cannot disagree.
 * Another Frame's hang on its own sheet, never expanded (the expanded Frame is the primary). */
const rulersIn = (view: SurfaceView, project: Project = props.project, ref: FrameRef = primary.value) => {
  const first = ref === primary.value
  const look = first ? sheetLook.value : sheetLookOf(project, ref)
  const expanded = first ? props.expanded : undefined
  return rulerLayout(project, view, { fontPx: rulerFontPx(), numbers: props.showRulers ?? true, ...look, expanded: !!expanded, expandedFontPx: expanded?.fontPx, pin: expanded?.chrome, pieces: pieces.value }, ref)
}
const rulers = computed(() => rulersIn(surface.value))
const frameRulers = computed(() => rulersIn(frameSurface.value, frameProject.value))

/** One list, so a surface without other Frames never sees them change. */
const NO_OTHERS: LaidFrame[] = []

/** The view a drawing was made for, and how it maps to the screen. */
interface HeldDrawing {
  project: Project
  zoom: number
  scroll: Scroll
  size: Size
  tableView: TableTurnView
  surface: SurfaceView
  rulers: RulerLayout
  others?: LaidFrame[]
}
/** What the shared surface draws outside a twist. */
const liveCanvas = (): HeldDrawing => ({ project: drawnProject.value, zoom: props.zoom, scroll: drawnScroll.value, size: drawnSize.value, tableView: tableView.value, surface: surface.value, rulers: rulers.value, others: laidFrames() })
const frameRulersOf = computed(() => new Map(everyFrame.value.map(({ ref, project, view }) => [ref, ref === primary.value ? frameRulers.value : rulersIn(view, project, ref)])))
/** In the Canvas's grid px: the box that hides the Canvas beads under it. */
function coveredOf({ ref, project, view }: OtherFrame): Region {
  const sheet = ref === primary.value ? sheetGrid.value : marginSheetPx(project, ref)?.sheet
  if (!sheet) return { x: 0, y: 0, width: 0, height: 0 }
  const corners = [view.gridToPoint(sheet.x, sheet.y), view.gridToPoint(sheet.x + sheet.width, sheet.y + sheet.height)].map((point) => surface.value.pointToGrid(point))
  const [left, right] = [Math.min(corners[0]!.x, corners[1]!.x), Math.max(corners[0]!.x, corners[1]!.x)]
  const [top, bottom] = [Math.min(corners[0]!.y, corners[1]!.y), Math.max(corners[0]!.y, corners[1]!.y)]
  return { x: left, y: top, width: right - left, height: bottom - top }
}
/** Each drawing's points carried onto the Canvas's. */
function laidFrames(): LaidFrame[] {
  if (everyFrame.value.length === 0) return NO_OTHERS
  const inHand = props.heldFrame?.frame
  const stacked = inHand ? [...everyFrame.value.filter(({ ref }) => ref !== inHand), ...everyFrame.value.filter(({ ref }) => ref === inHand)] : everyFrame.value
  return stacked.map((each) => {
    const { ref, drawing, project, view } = each
    return {
      ref,
      project,
      scroll: drawing.scroll,
      size: tableView.value.drawn,
      marks: rowMarksOn(project, ref) && rowProgressOn(project, ref),
      theme: canvasBackground.frameThemeOf(ref),
      surface: view,
      rulers: frameRulersOf.value.get(ref)!,
      paper: ref === primary.value ? expandedPaper.value : undefined,
      covered: coveredOf(each),
    }
  })
}
// While two fingers twist the Table the surface keeps the view it last drew, laid by its own transform where the live
// view shows its beads. It draws afresh when the fingers lift and, so a long hold is sharp, after a pause with them
// still.
const live = computed(liveCanvas)
const held = shallowRef<HeldDrawing>()
let holdTimer: ReturnType<typeof setTimeout> | undefined
function hold(): void {
  held.value = live.value
}
watch(() => props.twist, (phase) => {
  clearTimeout(holdTimer)
  if (!phase) held.value = undefined
  else if (!held.value) hold()
})
watch([() => props.orientation, () => props.zoom, () => props.scroll], () => {
  if (props.twist !== 'turning') return
  clearTimeout(holdTimer)
  holdTimer = setTimeout(hold, SETTLE_MS)
})
onBeforeUnmount(() => clearTimeout(holdTimer))
/** The held drawing's while the Table is twisted, else the live one. */
const canvasLayer = (() => {
  const drawing = computed(() => held.value ?? live.value)
  return {
    drawing,
    props: viewProps({ get project() { return drawing.value.project }, get zoom() { return drawing.value.zoom }, get scroll() { return drawing.value.scroll } }),
    size: computed(() => drawing.value.size),
    surface: computed(() => drawing.value.surface),
    rulers: computed(() => drawing.value.rulers),
    others: computed(() => drawing.value.others ?? NO_OTHERS),
  }
})()
const layerSize = canvasLayer.size
const layerSurface = canvasLayer.surface
const primaryLaid = computed(() => canvasLayer.others.value.find((frame) => frame.ref === primary.value))

/** The screen, or the larger square it fills while the Table is turned; a held drawing's box as it was made, laid
 * where the view shows it, eased there as the twist settles. */
function surfaceStyle(holding: HeldDrawing | undefined, live: { surface: SurfaceView; tableView: TableTurnView }) {
  /** Where the box lies before it is turned. */
  const box = ({ drawn, offset }: TableTurnView) => ({ left: `${-offset.x}px`, top: `${-offset.y}px`, width: `${drawn.width}px`, height: `${drawn.height}px` })
  if (holding) {
    const { a, b, c, d, e, f } = twistTransform(holding, live)
    return {
      ...box(holding.tableView),
      transformOrigin: '0 0', transform: `matrix(${a}, ${b}, ${c}, ${d}, ${e}, ${f})`, willChange: 'transform',
      ...(props.twist === 'settling' ? { transition: 'transform var(--duration-base) var(--ease-out)' } : {}),
    }
  }
  const { degrees } = live.tableView
  if (degrees === 0) return undefined
  return { ...box(live.tableView), transform: `rotate(${degrees}deg)` }
}
const drawingStyle = computed(() => surfaceStyle(held.value, { surface: surface.value, tableView: tableView.value }))

watch(
  [surface, () => props.selection, size],
  () => {
    const selected = props.selection
    // Nothing hidden by an expanded Frame has a bar.
    if (!selected || size.value.width === 0 || (props.expanded && selectionLayer(selected) !== primary.value)) {
      emit('selection-anchor', undefined)
      return
    }
    // The Selection bar stands upright over the box the Selection covers on screen, turned or not.
    const box = tableView.value.screenBox(surface.value.areaBox(selectionFrame(selected), selectionLayer(selected)))
    emit('selection-anchor', { box: { left: box.x, top: box.y, width: box.width, height: box.height }, viewport: { ...size.value } })
  },
  { immediate: true, flush: 'post' },
)

/** The view its own drawing is laid through, the Project as that drawing draws it and its margin sheet in the
 * drawing's grid px. */
interface FrameLook {
  ref: FrameId
  view: SurfaceView
  project: Project
  grid: Region | undefined
}
const frameLooks = computed<FrameLook[]>(() => [
  { ref: primary.value, view: frameSurface.value, project: frameProject.value, grid: sheetGrid.value },
  ...otherFrames.value.map(({ ref, view, project }) => ({ ref: ref as FrameId, view, project, grid: marginSheetPx(project, ref)?.sheet })),
])

function sheetOf(look: FrameLook) {
  return sheetIn(look.view, look.grid)
}

const heldLook = computed<HeldFrameLook | undefined>(() => {
  const held = props.heldFrame
  if (!held) return undefined
  const shapes = frameLooks.value.flatMap((look) => {
    const sheet = sheetOf(look)
    const band = (marginSheetPx(look.project, look.ref)?.band ?? 0) * props.zoom
    return sheet ? [{ ref: look.ref, ...sheet, radius: MARGIN_PX.sheetRadius * marginScale(band) }] : []
  })
  const sheet = shapes.find(({ ref }) => ref === held.frame)
  if (!sheet) return undefined
  const taken = shapes.filter((each) => each !== sheet).map((each) => ({ ...each, met: held.met.includes(each.ref) }))
  return { frame: held.frame, sheet, taken, landing: held.landing && landingOf(sheet, held.frame, held.landing) }
})

/** `sheet` as far along as the Frame's centre has to go. */
function landingOf(sheet: SheetShape, ref: FrameId, landing: TablePoint): SheetShape {
  const [from, to] = [props.project, withFrameCentre(props.project, landing, ref)].map((project) => frameCentreIn(project, surface.value, ref))
  return { ...sheet, x: sheet.x + to!.x - from!.x, y: sheet.y + to!.y - from!.y }
}

/** A Canvas Area's box, or the whole Frame's margin sheet (its Frame where no sheet is drawn). */
watch(
  [surface, frameLooks, () => props.mirror?.place, size],
  () => {
    const place = props.mirror?.place
    // The whole-Frame Area is the Frame the Mirror names, as its own surface draws it.
    const look = place?.layer === 'frame' ? frameLooks.value.find((each) => each.ref === placeFrame(props.project, place)) : undefined
    const frame = look && frameById(props.project, look.ref)
    if (!place || size.value.width === 0 || (props.expanded && place.layer === 'canvas') || (place.layer === 'frame' && !frame)) {
      emit('mirror-anchor', undefined)
      return
    }
    const box = place.layer === 'canvas' ? tableView.value.screenBox(surface.value.areaBox(place.area, 'canvas')) : tableView.value.screenBox(sheetOf(look!) ?? look!.view.frameBox(frame!))
    emit('mirror-anchor', { box: { left: box.x, top: box.y, width: box.width, height: box.height }, viewport: { ...size.value } })
  },
  { immediate: true, flush: 'post' },
)

/** In the view's px, the drawing's before the Table turn; none without a Frame. */
function sheetIn(view: SurfaceView, grid: Region | undefined = sheetGrid.value): { x: number; y: number; width: number; height: number } | undefined {
  if (!grid) return undefined
  const corners = [view.gridToPoint(grid.x, grid.y), view.gridToPoint(grid.x + grid.width, grid.y + grid.height)]
  return {
    x: Math.min(corners[0].x, corners[1].x),
    y: Math.min(corners[0].y, corners[1].y),
    width: Math.abs(corners[1].x - corners[0].x),
    height: Math.abs(corners[1].y - corners[0].y),
  }
}

/** On screen; none once the sheet is out of view. */
function anchorOf(look: FrameLook): FrameAnchor | undefined {
  const frame = frameById(props.project, look.ref)
  const grid = marginSheetPx(look.project, look.ref)
  const drawnSheet = sheetOf(look)
  if (!frame || !grid || !drawnSheet || size.value.width === 0) return undefined
  const seen = tableView.value.screenBox(drawnSheet)
  const { width, height } = size.value
  if (seen.x + seen.width <= 0 || seen.y + seen.height <= 0 || seen.x >= width || seen.y >= height) return undefined
  // The sheet's tools are laid out as the Frame's drawing is, before the Table turn, and turn with it (`tilt`).
  const { offset, degrees } = tableView.value
  const unturned = ({ x, y, width, height }: { x: number; y: number; width: number; height: number }) => ({ left: x - offset.x, top: y - offset.y, width, height })
  return {
    box: unturned(look.view.frameBox(frame)),
    sheet: unturned(drawnSheet),
    band: grid.band * props.zoom,
    viewport: { ...size.value },
    origin: unturned(look.view.beadBox({ row: 0, column: 0, rows: 1, columns: 1 }, 'canvas')),
    ...(degrees === 0 ? {} : { tilt: degrees }),
  }
}
const frameAnchors = computed(() => Object.fromEntries(frameLooks.value.flatMap((look) => { const anchor = anchorOf(look); return anchor ? [[look.ref, anchor] as const] : [] })))
const frameAnchor = computed(() => frameAnchors.value[primary.value])
watch(frameAnchor, (anchor) => emit('frame-anchor', anchor), { immediate: true, flush: 'post' })
watch(frameAnchors, (anchors) => emit('frame-anchors', anchors), { immediate: true, flush: 'post' })


const marksShown = computed(() => rowMarksOn(props.project, primary.value) && rowProgressOn(props.project, primary.value))

const marginCue = useMarginCue(props)
const pickChipEl = useTemplateRef<HTMLElement>('pickChipBox')
/** Where a Frame is drawn otherwise than the Canvas its handles are pressed on its own surface; none for the primary
 * while it is drawn as the Canvas is. */
function frameViewOf(frame: FrameId) {
  if (frame === primary.value) return { surface: frameSurface.value, rotation: frameDrawn.value.rotation }
  const other = otherFrames.value.find((each) => each.ref === frame)
  return other && { surface: other.view, rotation: other.drawing.rotation }
}
/** Outside its rows' window, or on the paper under the numbers held at the window's edge, where the beads run on
 * unseen. */
function underSheet({ x, y }: { x: number; y: number }): boolean {
  const chrome = props.expanded?.chrome
  if (!chrome) return false
  const { width, height } = size.value
  if (x < chrome.left || y < chrome.top || x > width - chrome.right || y > height - chrome.bottom) return true
  return frameRulers.value.headers.some((held) => x >= held.x && y >= held.y && x < held.x + held.width && y < held.y + held.height)
}
const pointer = useSurfacePointer({ props, emit, root: rootEl, pickChipEl, size, surface, tableView, frameViewOf, marksShown, refuse: marginCue.refuse, underSheet })
const { handlers, surfaceClass, cursorStyle, penPointer, pickChip, pressMoveHandle, pressAreaGrip, opensToolbox } = pointer
const { t } = useI18n()
const beadColors = useBeadColorsList()
const palette = computed(() => projectPalette(props.project))
const pickedColor = computed(() => (pickChip.value ? palette.value.byHex(pickChip.value.hex) : undefined))
loadCatalogWhen(beadColors, () => !!pickedColor.value?.code)
/** The bead color's code where the Palette holds it with one, else only its hex. */
const pickChipText = computed(() => {
  const color = pickedColor.value
  return color?.code ? colorLabel(t.value, color, beadColors?.catalog.value).text : pickChip.value?.hex
})
const { oncePerFrame } = useFrameScheduler()
// The Row motion's fade and Rotate Frame's turn copy the shared surface.
const rowMotion = useRowMotion({ props, beads: baseEl, fade: fadeEl, view: () => [props.zoom, props.scroll, layerSize.value, props.twist], frame: () => primary.value })
/** What the surface shows of its drawing: all of it, or the expanded rows' window. */
const seenWindow = computed(() => {
  const { left, top, right, bottom } = props.expanded?.chrome ?? { left: 0, top: 0, right: 0, bottom: 0 }
  return { left, top, right: size.value.width - right, bottom: size.value.height - bottom }
})
const { threadOf } = useThreadRun({
  thread: () => props.thread,
  line: ({ frame, path }) => {
    const look = everyFrame.value.find(({ ref }) => ref === frame)
    const needle = frameRulersOf.value.get(frame)?.needle
    return look && needle && threadLine(look.project, frame, look.view, path, needle.scale)
  },
  toScreen: (point) => tableView.value.toScreen(point),
  window: () => seenWindow.value,
  view: () => ({ zoom: props.zoom, scroll: props.scroll }),
  carry: (dx, dy) => emit('carry', dx, dy),
})
const needleAnchors = computed(() =>
  Object.fromEntries(everyFrame.value.flatMap(({ ref }) => {
    const needle = frameRulersOf.value.get(ref)?.needle
    if (!needle || size.value.width === 0) return []
    const { tip, along, scale } = needle
    const half = (NEEDLE_PX.reach * scale) / 2
    const [point, middle] = [tip, { x: tip.x - along.x * half, y: tip.y - along.y * half }].map((at) => tableView.value.toScreen(at)) as [Scroll, Scroll]
    const { left, top, right, bottom } = seenWindow.value
    const anchor: NeedleAnchor = {
      // A phone has no room past the rows' far end: the button moves in over the edge there.
      x: clamp(middle.x, left + NEEDLE_HIT_PX / 2, right - NEEDLE_HIT_PX / 2),
      y: clamp(middle.y, top + NEEDLE_HIT_PX / 2, bottom - NEEDLE_HIT_PX / 2),
      length: NEEDLE_PX.reach * scale,
      scale,
      degrees: (Math.atan2(along.y, along.x) * 180) / Math.PI + tableView.value.degrees,
      seen: point.x >= left && point.x <= right && point.y >= top && point.y <= bottom && !underSheet(point),
    }
    return [[ref, anchor] as const]
  })),
)
watch(needleAnchors, (anchors) => emit('needle-anchors', anchors), { immediate: true, flush: 'post' })
const frameTurn = useFrameTurn({
  turns: () => (props.frameTurned && props.frameTurned !== primary.value ? undefined : props.frameTurns),
  beads: baseEl,
  copy: turnEl,
  frameBox: () => {
    const frame = frameById(props.project, primary.value)
    return frame && (primaryLaid.value?.surface ?? frameSurface.value).frameBox(frame)
  },
  paper: () => theme.value.margin.fill,
  // By value: the Frame's drawing is made anew with the Project (a turn), its size the same.
  view: () => [props.zoom, props.scroll.x, props.scroll.y, layerSize.value.width, layerSize.value.height, props.twist].join(),
})
const showFinished = computed(() => pointer.showFinished.value || rowMotion.finishedRestored.value)
const reference = toRef(() => props.reference)
const { stage: lookFade } = useLookFade({
  look: () => props.replaceLook,
  beads: baseEl, overlay: overlayEl, copy: lookEl, size: layerSize,
  view: () => [props.zoom, props.scroll.x, props.scroll.y, layerSize.value.width, layerSize.value.height, props.twist].join(),
})
/** An outline alone changes no bead, so the beads are not drawn again for it. */
const dimmingLook = computed(() => (props.replaceLook?.dims ? props.replaceLook : undefined))
// One surface holds the Canvas and every Frame: once it is drawn, every bead in view is.
useBeadLayer({ props: canvasLayer.props, canvas: baseEl, standIn: standInEl, size: layerSize, space, theme, frameTheme, showFinished, marksShown, oncePerFrame, onDrawn: () => emit('drawn'), reference, replaceLook: dimmingLook, others: canvasLayer.others })
useCarryLayer({ props: canvasLayer.props, canvas: carryEl, size: layerSize, space, surface: layerSurface, theme, frameTheme, carried: () => props.carriedPiece, oncePerFrame })
watch(layerSurface, (view) => emit('surface-view', view), { immediate: true, flush: 'post' })
const overlayDeps = {
  space, theme, frameTheme, marksShown, oncePerFrame,
  markerAt: pointer.markerAt, framing: pointer.framing, touchInput: pointer.touchInput, hotHandle: pointer.hotHandle, hotFrame: pointer.hotFrame, hotAreaHandle: pointer.hotAreaHandle, marginOpacity: marginCue.opacity,
  rowMotion: rowMotion.rowMotion, rowMotionOf: rowMotion.rowMotionOf, threadOf,
  /** Every layer shares the Table turn. */
  markerIn: (frame: FrameId, marker: { screen: { x: number; y: number } }) => frameLooks.value.some((look) => look.ref === frame) ? tableView.value.toDrawn(marker.screen) : undefined,
}
useSurfaceOverlay({ ...overlayDeps, layer: 'canvas', props: canvasLayer.props, canvas: overlayEl, size: layerSize, surface: layerSurface, rulers: canvasLayer.rulers, others: canvasLayer.others, held: heldLook })

/** In the drawing's px, as the layers draw it. */
const patternDoneAt = computed(() => {
  const frame = frameById(props.project, primary.value)
  const view = primaryLaid.value?.surface ?? frameSurface.value
  const sheet = sheetIn(view)
  if (!frame || !sheet || rowMotion.patternDone.value === undefined) return undefined
  const box = view.frameBox(frame)
  const stars = PATTERN_DONE_STARS.map(({ across, down }) => {
    const at = view.beadToPoint({ row: Math.round(down * (frame.rows - 1)), column: Math.round(across * (frame.columns - 1)) }, frameIdOf(frame))
    return { x: at.x - sheet.x, y: at.y - sheet.y }
  })
  return { id: rowMotion.patternDone.value, sheet, frame: { ...box, x: box.x - sheet.x, y: box.y - sheet.y }, stars }
})

const emptyCanvasStyle = useEmptyCanvasLook({ props: canvasLayer.props, surface: layerSurface, size: layerSize, theme, root: rootEl })

/** In client pixels: the Homepage's tour points its ghost there. */
function beadOnScreen(position: GridPosition): { x: number; y: number } | undefined {
  const box = rootEl.value?.getBoundingClientRect()
  if (!box) return undefined
  const layer = layerAt(props.project, position)
  // A Frame's bead is read in that Frame's own drawing.
  const look = isFrameLayer(layer) ? frameLooks.value.find((each) => each.ref === layer) : undefined
  const view = look ? look.view : surface.value
  // A Canvas position under a Frame is that Frame's cell there, which the Frame's drawing names by its own row and
  // column.
  const own = isFrameLayer(layer) && !position.layer ? cellUnder(props.project, layer, position) : position
  if (!own) return undefined
  // By its layer's geometry, which a Frame turned a quarter lays across; a block's box would not.
  const shown = tableView.value.toScreen(view.beadToPoint({ row: own.row, column: own.column }, layer))
  const zoom = cssZoomOf(rootEl.value)
  return { x: box.left + shown.x * zoom, y: box.top + shown.y * zoom }
}

defineExpose({ rulerLayout: rulers, pressMoveHandle, pressAreaGrip, beadOnScreen, opensToolbox, wheel: handlers.onWheel })

onMounted(() => {
  measure()
  if (typeof ResizeObserver !== 'undefined' && rootEl.value) {
    resizeObserver = new ResizeObserver(measure)
    resizeObserver.observe(rootEl.value)
  }
  window.addEventListener('resize', measure, { passive: true })
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  window.removeEventListener('resize', measure)
})
</script>

<template>
  <div
    ref="rootEl"
    class="project-surface"
    data-testid="project-surface"
    :data-technique="canvasWeave.technique"
    :data-technique-settings="JSON.stringify(canvasWeave.techniqueSettings ?? {})"
    :data-rotation="quarterTurn"
    :data-tilt="tableView.degrees || undefined"
    :data-zoom="zoom"
    :data-scroll-x="scroll.x"
    :data-scroll-y="scroll.y"
    :class="surfaceClass"
    :style="cursorStyle"
    role="img"
    :aria-label="label"
    @pointerdown.capture="handlers.onPress"
    @pointerdown="handlers.onPointerDown"
    @pointermove="handlers.onPointerMove"
    @pointerup="handlers.onPointerEnd"
    @pointercancel="handlers.onPointerCancel"
    @lostpointercapture="handlers.onPointerEnd"
    @pointerleave="handlers.onPointerLeave"
    @wheel="handlers.onWheel"
    @contextmenu.prevent
  >
    <!-- The Canvas and then each Frame with its opaque sheet are painted into one bitmap in layer order, and the
         Table turn is one rotate of the whole stack. -->
    <div class="project-surface__drawing" :style="[drawingStyle, expandedPaper ? { background: theme.margin.fill } : emptyCanvasStyle]" data-testid="project-surface-canvas-layer">
      <!-- What a long pan uncovers, in the draft look, till the beads are drawn sharp. -->
      <canvas ref="standInEl" class="project-surface__canvas" style="visibility: hidden" data-testid="project-surface-stand-in" aria-hidden="true" />
      <canvas ref="baseEl" class="project-surface__canvas" data-testid="project-surface-cells" />
      <canvas ref="carryEl" class="project-surface__canvas" style="display: none" data-testid="project-surface-carry" aria-hidden="true" />
      <!-- The finished passes as they were dimmed, fading out as Pattern done brings them back. -->
      <canvas v-show="rowMotion.fadeOpacity.value > 0" ref="fadeEl" class="project-surface__canvas" :style="{ opacity: rowMotion.fadeOpacity.value }" aria-hidden="true" />
      <!-- The Frame as it was, turning a quarter over the Frame drawn turned. -->
      <canvas v-show="frameTurn.turning.value" ref="turnEl" class="project-surface__canvas" data-testid="project-surface-turn" aria-hidden="true" />
      <canvas ref="overlayEl" class="project-surface__canvas" data-testid="project-surface-overlay" />
      <!-- All as it was before Replace color dimmed the beads, or stopped, fading out over the change. -->
      <canvas v-show="lookFade" ref="lookEl" class="project-surface__canvas" :class="{ 'project-surface__canvas--leaving': lookFade === 'leaving' }" data-testid="project-surface-look" aria-hidden="true" />
      <PatternDone v-if="patternDoneAt" :key="patternDoneAt.id" :sheet="patternDoneAt.sheet" :frame="patternDoneAt.frame" :stars="patternDoneAt.stars" />
    </div>
    <img
      v-if="penPointer"
      class="project-surface__pen-pointer"
      :src="penPointer.url"
      :style="{ left: `${penPointer.x}px`, top: `${penPointer.y}px` }"
      data-testid="pen-pointer"
      alt=""
      aria-hidden="true"
    />
    <span
      v-if="pickChip"
      ref="pickChipBox"
      class="project-surface__pick-chip"
      :class="{ 'project-surface__pick-chip--flip-x': pickChip.flipX, 'project-surface__pick-chip--flip-y': pickChip.flipY }"
      :style="{ left: `${pickChip.x}px`, top: `${pickChip.y}px`, '--pick-color': pickChip.hex }"
      data-testid="pick-chip"
      aria-hidden="true"
    ><span class="project-surface__pick-chip-swatch" />{{ pickChipText }}</span>
  </div>
</template>

<style scoped>
.project-surface {
  position: absolute;
  inset: 0;
  /* Clip, not hidden: a hidden box can still be scrolled, which slides the drawing away from its overlays. */
  overflow: hidden;
  overflow: clip;
  /* Without this the browser may treat a touch/pen drag as scroll/pan instead of delivering pointermove. */
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}

/* The OS pointer is hidden: the overlay draws a bead-shaped marker in its place. */
.project-surface--over-bead {
  cursor: none;
}

/* Wins over the bead marker. */
.project-surface--refused {
  cursor: not-allowed;
}

.project-surface--moving {
  cursor: grab;
}

/* Right of and below the tip, never in the way of the press. */
.project-surface__pen-pointer {
  position: absolute;
  pointer-events: none;
}

.project-surface__pick-chip {
  position: absolute;
  display: flex;
  align-items: center;
  gap: var(--space-6);
  transform: translate(var(--space-16), var(--space-16));
  padding: var(--space-4) var(--space-8) var(--space-4) var(--space-4);
  color: var(--ink);
  font: var(--text-meta-small);
  background: var(--panel);
  border-radius: var(--radius-sm);
  box-shadow: inset 0 0 0 1px var(--swatch-edge);
  white-space: nowrap;
  pointer-events: none;
}

.project-surface__pick-chip--flip-x {
  transform: translate(calc(-100% - var(--space-16)), var(--space-16));
}

.project-surface__pick-chip--flip-y {
  transform: translate(var(--space-16), calc(-100% - var(--space-16)));
}

.project-surface__pick-chip--flip-x.project-surface__pick-chip--flip-y {
  transform: translate(calc(-100% - var(--space-16)), calc(-100% - var(--space-16)));
}

.project-surface__pick-chip-swatch {
  width: var(--space-16);
  height: var(--space-16);
  background: var(--pick-color);
  border-radius: var(--radius-sm);
  box-shadow: inset 0 0 0 1px var(--swatch-edge);
}

.project-surface--dragging {
  cursor: grabbing;
}

/* The surface itself, or, while the Table is turned off a quarter turn, a larger square turned about its middle. */
.project-surface__drawing {
  position: absolute;
  inset: 0;
}

/* The empty Canvas's Position marks reach past the box, so a twist that moves it still covers the surface. The
   drawing hides them. */
.project-surface__drawing::before {
  position: absolute;
  inset: calc(-1 * var(--empty-reach, 0px));
  background: var(--empty-marks, none) var(--empty-marks-at, 0 0) / var(--empty-marks-size, auto) repeat var(--empty-gap, transparent);
  content: '';
  pointer-events: none;
}

.project-surface__canvas {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}

.project-surface__canvas--leaving {
  opacity: 0;
  transition: opacity var(--duration-base) var(--ease-out);
}
</style>
