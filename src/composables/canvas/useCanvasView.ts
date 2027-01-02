import { computed, onScopeDispose, readonly, ref, watch, type Ref } from 'vue'
import { beadBounds, type Rect } from '../../domain/canvas'
import { clampZoom, MAX_ZOOM, MIN_ZOOM, stepZoom, type FrameId, type FrameRef, type GridPosition, type Rotation } from '../../domain/grid'
import { frameById, frameIdOf, framesOf, layerOf, orientationOf, firstFrameId } from '../../domain/layerRecord'
import { coversOf } from '../../domain/sheets'
import { NO_INSETS, type Insets } from '../../domain/toolPill'
import { nearestQuarterTurn, settledOrientation, tiltOf, turnedOrientation } from '../../domain/canvasOrientation'
import { placedFrame } from '../../domain/layerWeave'
import type { KeptView } from '../../domain/keptView'
import type { OpeningView } from '../../domain/openingAddress'
import type { Project } from '../../domain/project'
import { DEFAULT_TECHNIQUE } from '../../domain/weave'
import { areaInside, carryAlong, expandedZoom, frameShapeAsSeen, lookAlong, restAlong, runsOn, type ExpandedAxis } from '../../rendering/expandedSheet'
import { currentPassRegion } from '../../rendering/passRegion'
import { frameCentreIn, frameMiddleIn, frameRotation } from '../../rendering/framePin'
import { INTO_VIEW_MS, SNAP_MS } from '../../rendering/gestureView'
import { easeStandard } from '../../rendering/rowMotion'
import { shortestPan } from '../../rendering/shortestPan'
import { visibleBeadsInSpace } from '../../rendering/projectRenderer'
import { OPEN_SPACE } from '../../rendering/space'
import { surfaceView, type Region, type Scroll, type SurfaceView } from '../../rendering/surfaceView'
import { CELL_SIZE_PX, type Size } from '../../rendering/cellSize'
import { drawingScrollOf, originTurnedAbout, tableScrollOf, tableTurnView } from '../../rendering/tableTurnView'
import type { FlowDeps } from '../shell/flowDeps'

/** One step of a two-finger gesture about `anchor`, a point of the viewport. `turn` is left out until the twist
 * engages (the fingers have turned past the threshold); it is 0 on the step it does. */
export interface PinchStep {
  zoom?: number
  pan?: Scroll
  turn?: number
  anchor: Scroll
}

/** Under the fingers, or easing onto the quarter turn it snaps to after they lifted. The surface holds its drawing
 * and turns it whole while either is set. */
export type TwistPhase = 'turning' | 'settling'

const RULER_GUTTER_PX = 28

/** The ruler gutter and a little air. @internal Its test works out the fit zoom with it. */
export const FIT_MARGIN_PX: Size = { width: 64, height: 46 }

/** The air alone, as the sheet's band holds the rulers. */
const SHEET_FIT_MARGIN_PX: Size = { width: FIT_MARGIN_PX.width - RULER_GUTTER_PX, height: FIT_MARGIN_PX.height - RULER_GUTTER_PX }

/** The largest a Frame's bead is drawn at the fit level, bead to bead: Fit zooms a small Frame's sheet past 100% up
 * to this; with no Frame it stops at 100%. @internal Its test works out the fit zoom with it. */
export const LARGEST_FIT_BEAD_PX = 48

/** The expanded fit is worked out in passes: the sheet's numbers, which take room, grow with the bead. */
const EXPANDED_FIT_PASSES = 6
/** How long a wheel or button zoom stays still before it counts as at rest. */
const ZOOM_REST_MS = 150
/** How far past the expanded fit a zoom in may go, as a share of it. */
const EXPANDED_ZOOM_IN_SHARE = 2
/** A button's zoom step beyond the usual ceiling, where `stepZoom` stops. */
const BUTTON_ZOOM_STEP = 1.25

interface FitTarget {
  box: Rect
  margin: Size
}

/** The Margin sheet of every Frame, so each title block is in view, otherwise the box round every bead, otherwise
 * nothing. @internal Its test works out the fit target with it. */
export function fitBox(project: Project): FitTarget | undefined {
  const boxes = coversOf(project).map(({ sheet }) => sheet)
  if (boxes.length > 0) {
    const row = Math.min(...boxes.map((box) => box.row))
    const column = Math.min(...boxes.map((box) => box.column))
    return { box: { row, column, rows: Math.max(...boxes.map((box) => box.row + box.rows)) - row, columns: Math.max(...boxes.map((box) => box.column + box.columns)) - column }, margin: SHEET_FIT_MARGIN_PX }
  }
  const drawn = beadBounds(layerOf(project, 'canvas').beads)
  return drawn && { box: drawn, margin: FIT_MARGIN_PX }
}

/** A move `bringIntoView` made, for `putBack`: the scroll it went to, at which zoom, and the scroll it goes back to. */
export interface ViewMove {
  back: Scroll
  to: Scroll
  zoom: number
  atFit: boolean
}

const PHONE_MIN_ZOOM = 0.01

export interface CanvasViewOptions {
  keepTwist?: (orientation: number) => void
  /** What lies over the drawing area's edges (the Tool pill): a fit leaves it clear. */
  covered?: () => Insets
  /** Taken by the first fit the view makes once measured, if it is that Project's. */
  opening?: { project: string; view: OpeningView | KeptView }
  /** The room the expanded Frame's rails, Row progress and numbers take from each side of the drawing area, past its
   * beads, at a zoom and the bead pitch it makes. Undefined while no Frame is expanded. */
  expanded?: () => ((zoom: number, pitch: number) => Insets) | undefined
  /** In px a bead on screen: the expanded fit is the whole Frame from `least` up, else it opens at `reading`. */
  expandedFitPitches?: () => { least: number; reading: number }
  /** The largest bead pitch on screen the expanded fit goes to, in px; a phone's sheet has one. */
  expandedMostPitch?: () => number | undefined
  expandedFrame?: () => FrameId | undefined
  /** In px across the viewport: where the expanded Frame's middle stands while its room lets it, else its room's. */
  expandedMiddle?: () => number | undefined
  /** Hands out the expanded fit's bead pitch on screen, in px: the sheet's numbers grow with it. */
  fitted?: (pitch: number, zoom: number) => void
}

export interface ShownView {
  zoom: number
  scroll: Scroll
}

// Where the Canvas is looked at from (ADR 0026): zoom and scroll over an endless field. A twist turns it live and the
// Project keeps where it settles; a point on screen is turned back by the Table turn first.
export function useCanvasView(
  currentProject: FlowDeps['currentProject'],
  viewport: Ref<Size>,
  options: CanvasViewOptions = {},
) {
  const zoom = ref(1)
  /** Where the drawing's quarter turn is looked at from, before the Table turn. */
  const scroll = ref<Scroll>({ x: 0, y: 0 })
  /** Where the Canvas's origin lies on the table, in grid px at zoom 1 along the screen's axes: a twist swings it
   * round the fingers, so the view's scroll over the table stays. */
  const canvasOrigin = ref<Scroll>({ x: 0, y: 0 })
  const isAtFit = ref(true)
  /** Before the view is set for its measured area, zoom and scroll are stand-ins that nothing laid over the drawing
   * should be put at. */
  const placed = ref(false)
  let opening = options.opening
  /** The Canvas's orientation while two fingers twist it, before the Project keeps where it settles. */
  const twisting = ref<number>()
  const twistPhase = ref<TwistPhase>()
  let snapTimer: ReturnType<typeof setTimeout> | undefined
  /** The orientation this view just handed the Project, which it already shows: no refit for it. */
  let settledAt: number | undefined
  let glide: number | undefined
  let gliding: Scroll | undefined
  /** Where `glideView` takes the view, while it does: a move by hand finishes the glide at once. */
  let glidingView: ShownView | undefined
  /** The zoom ceiling is counted from it while expanded. */
  let expandedFitZoom: number | undefined
  /** A zoom out of an expanded Frame stops here. */
  let expandedWholeZoom: number | undefined
  let restTimer: ReturnType<typeof setTimeout> | undefined
  /** Two fingers are still down on an expanded Frame: its zoom comes to rest once they lift. */
  let pinching = false
  /** The way the expanded Frame's rows run on past its room at its fit: none while the whole Frame is in it. */
  let rowsAxis: 'x' | 'y' | undefined
  /** Where along that way the room's middle looks, 0 to 1 of the Frame, kept through a refit. */
  let lookingAt: number | undefined

  const orientation = computed(() => twisting.value ?? orientationOf(currentProject()) ?? 0)
  /** The screen as the Table turn lays the drawing off its quarter turn. */
  const tableView = computed(() => tableTurnView(viewport.value, tiltOf(orientation.value)))
  /** Pan and zoom move it, a turn of the Canvas never does. */
  const tableScroll = computed(() => tableScrollOf(scroll.value, viewport.value, { orientation: orientation.value, origin: canvasOrigin.value, zoom: zoom.value }))

  /** The drawing's scroll once the Canvas turns about `anchor` (a point of the viewport): the table scroll stays, so
   * the bead under the anchor stays there. */
  function turnedAbout(drawing: Scroll, from: number, to: number, anchor: Scroll = { x: viewport.value.width / 2, y: viewport.value.height / 2 }): Scroll {
    const place = { orientation: from, origin: canvasOrigin.value, zoom: zoom.value }
    const table = tableScrollOf(drawing, viewport.value, place)
    canvasOrigin.value = originTurnedAbout(place.origin, { by: to - from, anchor, table, zoom: zoom.value })
    return drawingScrollOf(table, viewport.value, { ...place, orientation: to, origin: canvasOrigin.value })
  }

  function surfaceOf(project: Project | undefined, at: Scroll = scroll.value, area: Size = viewport.value, atZoom: number = zoom.value, ref: FrameRef = firstFrameId(project), rotation: Rotation = nearestQuarterTurn(orientation.value)): SurfaceView {
    const { technique, techniqueSettings, cell } = project ? layerOf(project, 'canvas').weave : { technique: DEFAULT_TECHNIQUE }
    return surfaceView({ space: OPEN_SPACE, technique, techniqueSettings, cell, frame: project && placedFrame(project, ref), frameLayer: ref, rotation, zoom: atZoom, scroll: at, viewport: area })
  }

  /** The view a Frame's rows are found in: its own drawing, its centre where the Frame lies on the Canvas as it
   * stands, as the surface pins it. */
  function frameViewOf(project: Project, ref: FrameRef): SurfaceView {
    const canvas = surfaceOf(project, scroll.value, viewport.value, zoom.value, ref)
    const own = (at: Scroll) => surfaceOf(project, at, viewport.value, zoom.value, ref, frameRotation(project, ref))
    const centre = frameCentreIn(project, canvas, ref)
    const middle = frameMiddleIn(project, own({ x: 0, y: 0 }), ref)
    return own({ x: middle.x - centre.x, y: middle.y - centre.y })
  }

  /** The part of the viewport a fit uses: all of it less what lies over its edges, while that leaves any; and where
   * its top-left corner is. */
  function fitRoom(also: Insets = NO_INSETS): { area: Size; corner: Scroll } {
    const pill = options.covered?.() ?? NO_INSETS
    const clear = { top: Math.max(pill.top, also.top), right: Math.max(pill.right, also.right), bottom: Math.max(pill.bottom, also.bottom), left: Math.max(pill.left, also.left) }
    const area = { width: viewport.value.width - clear.left - clear.right, height: viewport.value.height - clear.top - clear.bottom }
    return area.width > 0 && area.height > 0 ? { area, corner: { x: clear.left, y: clear.top } } : { area: viewport.value, corner: { x: 0, y: 0 } }
  }

  /** The Frame's bead's longer step at zoom 1, in px. */
  function pitchAtFull(surface: SurfaceView, frame: FrameRef): number {
    const { column, row } = surface.beadStep(frame)
    return Math.max(Math.hypot(column.x, column.y), Math.hypot(row.x, row.y)) / surface.zoom
  }

  /** Never under 100%, so a Frame whose beads are larger than LARGEST_FIT_BEAD_PX may still fit at full size. */
  function frameFitCeiling(surface: SurfaceView, frame: FrameRef): number {
    const stepAtFull = pitchAtFull(surface, frame)
    // To a whole percent, so the step worked out at another zoom doesn't round the ceiling down a percent.
    return Math.max(1, Math.round((LARGEST_FIT_BEAD_PX / stepAtFull) * 100) / 100)
  }

  /** While the Frame is expanded, as far past its fit as a zoom in may go: the fit of a small Frame reaches past
   * 400%. */
  function limitZoom(value: number): number {
    const ceiling = options.expanded?.() && expandedFitZoom !== undefined ? Math.max(MAX_ZOOM, expandedFitZoom * EXPANDED_ZOOM_IN_SHARE) : MAX_ZOOM
    // Out as far as the whole Frame, whatever the fit opened at.
    const floor = !options.expanded?.() || expandedFitZoom === undefined ? MIN_ZOOM : Math.min(expandedFitZoom, expandedWholeZoom ?? expandedFitZoom)
    return Math.max(floor, Math.min(ceiling, value))
  }

  function stepFrom(direction: 1 | -1): number {
    if (direction === 1 && zoom.value >= MAX_ZOOM) return zoom.value * BUTTON_ZOOM_STEP
    if (direction === -1 && zoom.value > MAX_ZOOM) return zoom.value / BUTTON_ZOOM_STEP
    return stepZoom(zoom.value, direction)
  }

  /** Where the fit would put it along a way the expanded Frame fits its room; along one it runs past, no gap is left
   * at either end. */
  function settleExpandedZoom(): void {
    if (pinching) return
    const axes = shownAxes()
    if (!axes) return
    const move = { x: restAlong(axes.x), y: restAlong(axes.y) }
    if (Math.abs(move.x) < 0.5 && Math.abs(move.y) < 0.5) return
    glideTo({ x: scroll.value.x - move.x, y: scroll.value.y - move.y }, false)
  }

  function restSoon(wait: number): void {
    clearTimeout(restTimer)
    if (options.expanded?.()) restTimer = setTimeout(settleExpandedZoom, wait)
  }

  function measured(): boolean {
    return viewport.value.width > 0 && viewport.value.height > 0
  }

  /** What the Tool pill covers on the Canvas is left out: its place is the sheet's to count. */
  function expandedAt(project: Project, sheetRoom: (zoom: number, pitch: number) => Insets) {
    const frame = options.expandedFrame?.() ?? firstFrameId(project)
    if (!frameById(project, frame)) return undefined
    const shape = frameShapeAsSeen(project, frame)
    const full = pitchAtFull(surfaceOf(project, scroll.value, viewport.value, zoom.value, frame), frame)
    const room = (at: number): Insets => sheetRoom(at, full * at)
    return { frame, shape, full, room }
  }

  /** A Frame may lie between the Canvas's beads, so it goes by its own centre and size. */
  function beadsAlong(project: Project, { frame, shape }: { frame: FrameId; shape: Size }, way: 'x' | 'y', at: Scroll, atZoom: number): { start: number; length: number } {
    const length = atZoom * (way === 'x' ? shape.width : shape.height)
    return { start: frameCentreIn(project, surfaceOf(project, at, viewport.value, atZoom), frame)[way] - length / 2, length }
  }

  function axisOf(project: Project, seen: { frame: FrameId; shape: Size }, insets: Insets, way: 'x' | 'y', at: Scroll, atZoom: number): ExpandedAxis {
    const beads = beadsAlong(project, seen, way, at, atZoom)
    return way === 'x'
      ? { ...beads, room: { start: insets.left, end: viewport.value.width - insets.right }, middle: options.expandedMiddle?.() }
      : { ...beads, room: { start: insets.top, end: viewport.value.height - insets.bottom } }
  }

  /** 0 to 1: where the current pass stands, the first before a row is done. The start along a way the passes run. */
  function passAlong(project: Project, seen: { frame: FrameId; shape: Size }, way: 'x' | 'y', atZoom: number): number {
    const pass = currentPassRegion(project, surfaceOf(project, scroll.value, viewport.value, atZoom, seen.frame), seen.frame)
    if (!pass) return 0
    const { start, length: whole } = beadsAlong(project, seen, way, scroll.value, atZoom)
    const [from, length] = way === 'x' ? [pass.x, pass.width] : [pass.y, pass.height]
    return length > whole / 2 ? 0 : (from + length / 2 - start) / whole
  }

  /** The whole expanded Frame as large as the room allows, or, where that draws its beads smaller than they are
   * woven by, at a reading size with its rows running on the longer way. */
  function expandedFit(project: Project, sheetRoom: (zoom: number, pitch: number) => Insets): ShownView | undefined {
    const expanded = expandedAt(project, sheetRoom)
    if (!expanded) return undefined
    const { frame, shape, full, room } = expanded
    const zooms = (insets: Insets) => {
      const area = areaInside(viewport.value, insets)
      return { across: area.width / shape.width, down: area.height / shape.height }
    }
    // The Frame's own two sides, not the room's: the short one caps the reading size.
    const wide = shape.width >= shape.height
    const { least, reading } = options.expandedFitPitches?.() ?? { least: 0, reading: 0 }
    const most = (options.expandedMostPitch?.() ?? Infinity) / full
    // A phone, and a zoom out to the whole Frame, show it however long it is, past the usual floor.
    const rounded = (wanted: number, floor: number) => (Number.isFinite(wanted) ? Math.max(floor, Math.floor(wanted * 100) / 100) : 1)
    const floor = options.expandedMostPitch?.() === undefined ? MIN_ZOOM : PHONE_MIN_ZOOM
    const wantedAt = (insets: Insets) => {
      const { across, down } = zooms(insets)
      const wanted = Math.min(expandedZoom({ across, down, wide, least: least / full, reading: reading / full }), most)
      return rounded(wanted, Math.min(floor, rounded(Math.min(across, down), PHONE_MIN_ZOOM)))
    }
    let at = 1
    let before = at
    let insets = room(at)
    for (let pass = 0; pass < EXPANDED_FIT_PASSES; pass += 1) {
      before = at
      at = wantedAt(insets)
      if (at === before) break
      insets = room(at)
    }
    // A fit that keeps flipping between two sizes takes the smaller, which fits.
    if (at !== before) {
      at = Math.min(at, before)
      insets = room(at)
    }
    options.fitted?.(full * at, at)
    expandedFitZoom = at
    const { across, down } = zooms(insets)
    expandedWholeZoom = rounded(Math.min(across, down), PHONE_MIN_ZOOM)
    const centre = frameCentreIn(project, surfaceOf(project, { x: 0, y: 0 }, viewport.value, at), frame)
    const area = areaInside(viewport.value, insets)
    const to = { x: centre.x - insets.left - area.width / 2, y: centre.y - insets.top - area.height / 2 }
    const along = (way: 'x' | 'y') => axisOf(project, expanded, insets, way, to, at)
    for (const way of ['x', 'y'] as const) to[way] -= restAlong(along(way))
    rowsAxis = (['y', 'x'] as const).find((way) => runsOn(along(way)))
    if (rowsAxis) {
      lookingAt ??= passAlong(project, expanded, rowsAxis, at)
      to[rowsAxis] -= lookAlong(along(rowsAxis), lookingAt)
    }
    return { zoom: at, scroll: to }
  }

  /** Row done keeps the current pass in view: along a way it left the room, it is brought to the middle. */
  function followPass(): void {
    const project = currentProject()
    const ref = options.expandedFrame?.()
    landGlide()
    const axes = shownAxes()
    if (!project || !ref || !axes) return
    const pass = currentPassRegion(project, surfaceOf(project, scroll.value, viewport.value, zoom.value, ref), ref)
    if (!pass) return
    const move = { x: 0, y: 0 }
    for (const way of ['x', 'y'] as const) {
      const axis = axes[way]
      const start = way === 'x' ? pass.x : pass.y
      const length = way === 'x' ? pass.width : pass.height
      // A pass longer than the room runs along this way: nothing to bring in.
      if (!runsOn(axis) || length >= axis.room.end - axis.room.start || (start >= axis.room.start && start + length <= axis.room.end)) continue
      const at = (start + length / 2 - axis.start) / axis.length
      move[way] = lookAlong(axis, at)
      if (way === rowsAxis) lookingAt = at
    }
    if (move.x !== 0 || move.y !== 0) glideTo({ x: scroll.value.x - move.x, y: scroll.value.y - move.y }, false)
  }

  function fit({ glide = false, afresh = false }: { glide?: boolean; afresh?: boolean } = {}): void {
    stopGlide()
    if (afresh) lookingAt = undefined
    const project = currentProject()
    if (!project) {
      return
    }
    const room = options.expanded?.()
    const expanded = room && measured() ? expandedFit(project, room) : undefined
    if (expanded) {
      opening = undefined
      isAtFit.value = true
      glideView(expanded, !glide)
      return
    }
    const target = fitBox(project)
    if (!measured()) {
      // Nothing to fit to until the drawing area has a size: look at the origin at 100% and fit when it is measured.
      zoom.value = clampZoom(1)
      scroll.value = { x: 0, y: 0 }
    } else if (opening?.project === project.id) {
      // In the middle of the whole drawing area, not of the room the Tool pill leaves, as the middle of the view is
      // counted.
      const { view } = opening
      zoom.value = clampZoom(view.zoom)
      scroll.value = 'at' in view ? surfaceOf(project).scrollToCentre({ ...view.at, rows: 1, columns: 1 }, 'canvas') : scrollAround(view.middle)
      opening = undefined
      isAtFit.value = false
      return
    } else {
      opening = undefined
      const { area, corner } = fitRoom()
      const surface = surfaceOf(project, scroll.value, area)
      // Every Frame's sheet is in view, so the one with the largest beads sets how far it may zoom in.
      const ceilings = framesOf(project).map((frame) => frameFitCeiling(surface, frameIdOf(frame)))
      const most = ceilings.length > 0 ? Math.min(...ceilings) : 1
      zoom.value = clampZoom(target ? surface.zoomToFit(target.box, target.margin, 'canvas', most) : 1)
      const centred = surfaceOf(project, scroll.value, area).scrollToCentre(target?.box, 'canvas')
      scroll.value = { x: centred.x - corner.x, y: centred.y - corner.y }
    }
    isAtFit.value = true
  }

  /** `middle` is in the drawing's pixels at the zoom. */
  function scrollAround(middle: Scroll): Scroll {
    return { x: middle.x - viewport.value.width / 2, y: middle.y - viewport.value.height / 2 }
  }

  /** None while it follows the fit, which a reload makes anew for the window as it is then, or before the area is
   * measured. */
  function keptView(): KeptView | undefined {
    if (isAtFit.value || !measured()) return undefined
    const at = gliding ?? scroll.value
    return { zoom: zoom.value, middle: { x: at.x + viewport.value.width / 2, y: at.y + viewport.value.height / 2 } }
  }

  /** By hand (a drag, the Hand tool, a wheel): the content follows the pointer, so the scroll goes the other way. */
  function panBy(dx: number, dy: number): void {
    if (options.expanded?.()) scrollInside({ x: dx, y: dy })
    else carryBy(dx, dy)
  }

  /** In the drawing before the Table turn; none while no Frame is expanded. */
  function shownAxes(): { x: ExpandedAxis; y: ExpandedAxis } | undefined {
    const project = currentProject()
    const room = options.expanded?.()
    const expanded = project && room && expandedAt(project, room)
    if (!project || !expanded) return undefined
    const insets = expanded.room(zoom.value)
    const along = (way: 'x' | 'y') => axisOf(project, expanded, insets, way, scroll.value, zoom.value)
    return { x: along('x'), y: along('y') }
  }

  /** No further than the Frame's ends reaching its room's: nowhere along a way it fits whole. Where its rows then
   * are is kept for the next fit. */
  function scrollInside(by: Scroll): void {
    // A glide under way lands first, so the Frame is carried from where it is going.
    landGlide()
    const axes = shownAxes()
    if (!axes) return
    const across = tableView.value.unturned(by)
    const carried = { x: carryAlong(axes.x, across.x), y: carryAlong(axes.y, across.y) }
    if (carried.x === 0 && carried.y === 0) return
    scroll.value = { x: scroll.value.x - carried.x, y: scroll.value.y - carried.y }
    if (!rowsAxis || carried[rowsAxis] === 0) return
    const axis = axes[rowsAxis]
    lookingAt = ((axis.room.start + axis.room.end) / 2 - (axis.start + carried[rowsAxis])) / axis.length
  }

  /** With no bounds, an expanded Frame's room included: the edge scroll of a drag, and `panBy` while no Frame is
   * expanded. */
  function carryBy(dx: number, dy: number): void {
    stopGlide()
    const across = tableView.value.unturned({ x: dx, y: dy })
    scroll.value = { x: scroll.value.x - across.x, y: scroll.value.y - across.y }
    isAtFit.value = false
  }

  /** In the direction the content moves away from (the wheel's own sign). */
  function scrollBy(dx: number, dy: number): void {
    panBy(-dx, -dy)
  }

  function centreOn(box: Rect): void {
    stopGlide()
    const project = currentProject()
    if (!project) {
      return
    }
    scroll.value = surfaceOf(project).scrollToCentre(box, 'canvas')
    isAtFit.value = false
  }

  function stopGlide(): void {
    if (glide !== undefined) cancelAnimationFrame(glide)
    glide = undefined
    gliding = undefined
    glidingView = undefined
  }

  function landGlide(): void {
    const zooming = glidingView
    const to = zooming?.scroll ?? gliding
    stopGlide()
    if (zooming) zoom.value = zooming.zoom
    if (to) scroll.value = to
  }

  function glideView(to: ShownView, jump: boolean): void {
    stopGlide()
    const from = { zoom: zoom.value, scroll: scroll.value }
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    if (jump || still || typeof requestAnimationFrame !== 'function' || (from.zoom === to.zoom && from.scroll.x === to.scroll.x && from.scroll.y === to.scroll.y)) {
      zoom.value = to.zoom
      scroll.value = to.scroll
      return
    }
    gliding = to.scroll
    glidingView = to
    let start: number | undefined
    const step = (time: number) => {
      start ??= time
      const eased = easeStandard(Math.min(1, (time - start) / INTO_VIEW_MS))
      const done = eased >= 1
      zoom.value = done ? to.zoom : from.zoom + (to.zoom - from.zoom) * eased
      scroll.value = done ? to.scroll : { x: from.scroll.x + (to.scroll.x - from.scroll.x) * eased, y: from.scroll.y + (to.scroll.y - from.scroll.y) * eased }
      if (!done) glide = requestAnimationFrame(step)
      else {
        glide = gliding = undefined
        glidingView = undefined
      }
    }
    glide = requestAnimationFrame(step)
  }

  function showView(view: ShownView & { atFit: boolean }): void {
    glideView(view, false)
    isAtFit.value = view.atFit
  }

  function glideTo(to: Scroll, jump: boolean): void {
    stopGlide()
    const from = scroll.value
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    if (jump || still || typeof requestAnimationFrame !== 'function') {
      scroll.value = to
      return
    }
    gliding = to
    // The first frame's own time starts it: rAF's clock is not always performance.now()'s.
    let start: number | undefined
    const step = (time: number) => {
      start ??= time
      const eased = easeStandard(Math.min(1, (time - start) / INTO_VIEW_MS))
      // It lands on `to` itself, so `putBack` finds the view where the move left it.
      scroll.value = eased < 1 ? { x: from.x + (to.x - from.x) * eased, y: from.y + (to.y - from.y) * eased } : to
      if (eased < 1) glide = requestAnimationFrame(step)
      else glide = gliding = undefined
    }
    glide = requestAnimationFrame(step)
  }

  /** Pans the shortest way that brings what `locate` finds (in `frame`'s view when named) into the room the Tool
   * pill and `clear` leave, zoom untouched. In the room, or out by `slack` px at most, or nothing found: no move,
   * the view still following the fit. */
  function bringIntoView(locate: (surface: SurfaceView) => Region | undefined, { jump = false, clear = NO_INSETS, slack = 0, frame }: { jump?: boolean; clear?: Insets; slack?: number; frame?: FrameRef } = {}): ViewMove | undefined {
    const project = currentProject()
    const found = project && measured() ? locate(frame ? frameViewOf(project, frame) : surfaceOf(project)) : undefined
    if (!found) return undefined
    const { offset, screenBox } = tableView.value
    const shown = screenBox({ ...found, x: found.x + offset.x, y: found.y + offset.y })
    const move = panInto(shown, clear)
    if (Math.abs(move.x) <= slack && Math.abs(move.y) <= slack) return undefined
    const before = scroll.value
    const to = scrollAfter(before, move)
    // Back where it was, or, where the move brought the part into view, only as far as keeps it there.
    const back = scrollAfter(before, panInto(shown))
    const made = { back, to, zoom: zoom.value, atFit: isAtFit.value && back.x === before.x && back.y === before.y }
    isAtFit.value = false
    glideTo(to, jump)
    return made
  }

  function panInto(shown: Region, clear: Insets = NO_INSETS): Scroll {
    const { area, corner } = fitRoom(clear)
    return shortestPan(shown, { ...corner, ...area })
  }

  /** The content follows the pan, so the scroll goes the other way. */
  function scrollAfter(from: Scroll, pan: Scroll): Scroll {
    const across = tableView.value.unturned(pan)
    return { x: from.x - across.x, y: from.y - across.y }
  }

  /** Only while the view is still where the move took it (or on its way there): one the person has moved or zoomed
   * since stays. */
  function putBack(move: ViewMove): void {
    const there = scroll.value.x === move.to.x && scroll.value.y === move.to.y
    const onTheWay = gliding !== undefined && gliding.x === move.to.x && gliding.y === move.to.y
    if (zoom.value !== move.zoom || !(there || onTheWay)) return
    glideTo(move.back, false)
    isAtFit.value = move.atFit
  }

  function cellAt(point: Scroll): GridPosition | undefined {
    const project = currentProject()
    if (!project || !measured()) {
      return undefined
    }
    return surfaceOf(project).pointToCell(tableView.value.toView(point), 'canvas')
  }

  function visibleCentre(): GridPosition | undefined {
    return cellAt({ x: viewport.value.width / 2, y: viewport.value.height / 2 })
  }

  /** The block the renderer counts as in view, its larger square while the Table is turned; nothing until the area
   * is measured. */
  function canvasOnScreen(): Rect | undefined {
    const project = currentProject()
    if (!project || !measured()) {
      return undefined
    }
    const { offset, drawn } = tableView.value
    const region = { x: scroll.value.x - offset.x, y: scroll.value.y - offset.y, width: drawn.width, height: drawn.height }
    const seen = visibleBeadsInSpace(layerOf(project, 'canvas').weave, OPEN_SPACE, region, zoom.value, nearestQuarterTurn(orientation.value))
    // Offset rows reach half a bead further one way than the next: the block takes both in.
    const spans = [seen.columnsOf(seen.firstRow), seen.columnsOf(seen.firstRow + 1)]
    const first = Math.min(...spans.map((span) => span.first))
    const last = Math.max(...spans.map((span) => span.last))
    return { row: seen.firstRow, column: first, rows: seen.lastRow - seen.firstRow + 1, columns: last - first + 1 }
  }

  /** In one move of the view: the bead under the fingers follows them, their spread zooms about it and an engaged
   * twist turns about it. An expanded Frame zooms and scrolls inside its room, and does not twist. */
  function pinchStep({ zoom: toZoom, pan, turn, anchor }: PinchStep): void {
    const held = !!options.expanded?.()
    if (held) landGlide()
    else stopGlide()
    let at = scroll.value
    const next = toZoom === undefined ? zoom.value : limitZoom(toZoom)
    if (next !== zoom.value) {
      if (held) pinching = true
      // The spread zooms about where the fingers were before this step's move, which the move then carries along.
      const was = pan ? { x: anchor.x - pan.x, y: anchor.y - pan.y } : anchor
      at = surfaceOf(currentProject(), at).scrollAfterZoom(tableView.value.toView(was), next)
      zoom.value = next
      isAtFit.value = false
    }
    if (held) {
      scroll.value = at
      if (pan) scrollInside(pan)
      return
    }
    if (pan) at = scrollAfter(at, pan)
    if (turn !== undefined) {
      const from = orientation.value
      const to = turnedOrientation(from, turn)
      at = turnedAbout(at, from, to, anchor)
      clearTimeout(snapTimer)
      twisting.value = to
      twistPhase.value = 'turning'
    }
    scroll.value = at
    isAtFit.value = false
  }

  /** The twist eases onto a quarter turn within about 10° of it, and the Project keeps the angle once it has come to
   * rest. */
  function endTwist(anchor?: Scroll): void {
    if (pinching) {
      pinching = false
      restSoon(0)
    }
    const from = twisting.value
    if (from === undefined) {
      return
    }
    const to = settledOrientation(from)
    scroll.value = turnedAbout(scroll.value, from, to, anchor)
    if (to === from) {
      settleTwist(to)
      return
    }
    twisting.value = to
    twistPhase.value = 'settling'
    snapTimer = setTimeout(() => settleTwist(to), SNAP_MS)
  }

  function settleTwist(to: number): void {
    twisting.value = undefined
    twistPhase.value = undefined
    const turned = to !== orientationOf(currentProject())
    if (turned) settledAt = to
    if (turned) options.keepTwist?.(to)
  }

  /** About the middle of the drawing area, the view's scroll over the table kept. Returns how far the Canvas's
   * origin moved on the table, in its bead widths, for the Project to keep with the new angle. No refit. */
  function turnCanvas(to: number): Scroll {
    const before = { ...canvasOrigin.value }
    stopGlide()
    scroll.value = turnedAbout(scroll.value, orientation.value, to)
    // An expanded Frame is fitted anew once the Project keeps the turn.
    if (options.expanded?.()) lookingAt = undefined
    else if (to !== orientation.value) settledAt = to
    return { x: (canvasOrigin.value.x - before.x) / CELL_SIZE_PX, y: (canvasOrigin.value.y - before.y) / CELL_SIZE_PX }
  }

  function setZoom(value: number, anchor?: Scroll): void {
    const next = limitZoom(value)
    if (next === zoom.value) {
      return
    }
    stopGlide()
    const at = anchor ? tableView.value.toView(anchor) : { x: viewport.value.width / 2, y: viewport.value.height / 2 }
    // Keeping a point still under a zoom does not depend on what is drawn, so a Project is not needed.
    scroll.value = surfaceOf(currentProject()).scrollAfterZoom(at, next)
    zoom.value = next
    isAtFit.value = false
    restSoon(ZOOM_REST_MS)
  }

  function refit(): void {
    if (measured()) {
      fit()
    } else {
      isAtFit.value = true
    }
  }

  // Two watches, not one getter returning an array: a fresh array is "changed" on every edit, which refit the view on
  // every bead drawn.
  onScopeDispose(() => {
    clearTimeout(snapTimer)
    clearTimeout(restTimer)
    stopGlide()
  })
  watch(() => currentProject()?.id, () => {
    clearTimeout(snapTimer)
    twisting.value = undefined
    twistPhase.value = undefined
    refit()
  })
  watch(() => orientationOf(currentProject()), (turned) => {
    const twisted = turned === settledAt
    settledAt = undefined
    if (!twisted) refit()
  })

  // A pill moved to another edge, or grown, moves the fit as a new size of the area does.
  const coveredKey = () => Object.values(options.covered?.() ?? NO_INSETS).join()
  watch([viewport, coveredKey], () => {
    if (!measured()) {
      return
    }
    if (isAtFit.value) {
      fit()
    } else {
      zoom.value = limitZoom(zoom.value)
    }
    placed.value = true
  })

  return {
    zoom,
    scroll,
    placed: readonly(placed),
    zoomPercent: computed(() => Math.round(zoom.value * 100)),
    zoomIn: (anchor?: Scroll) => setZoom(stepFrom(1), anchor),
    zoomOut: (anchor?: Scroll) => setZoom(stepFrom(-1), anchor),
    setZoom,
    resetZoom: (how?: { afresh?: boolean }) => fit(how),
    fit,
    showView,
    followPass,
    panBy,
    carryBy,
    scrollBy,
    centreOn,
    bringIntoView,
    putBack,
    visibleCentre,
    keptView,
    canvasOnScreen,
    cellAt,
    isAtFit,
    orientation,
    tableScroll,
    twistPhase,
    turnCanvas,
    pinchStep,
    endTwist,
  }
}
