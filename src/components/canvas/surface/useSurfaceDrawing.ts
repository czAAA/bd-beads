import { onBeforeUnmount, watch, type Ref } from 'vue'
import { pixelRatioOf } from '../../../composables/ui/cssZoom'
import { changedRows } from '../../../domain/canvas'
import { beadTotal } from '../../../domain/openingLimits'
import { beadsOfLayer, frameIdOf, framesOf, layerOf } from '../../../domain/layerRecord'
import type { FrameRef } from '../../../domain/grid'
import { draftCost } from '../../../domain/weave'
import { shownLetters } from '../../../domain/paletteEdits'
import type { LayerFields, Project } from '../../../domain/project'
import type { ReplaceLook } from '../../../domain/replaceColor'
import type { ProjectTheme } from '../../../rendering/beadLook'
import { beadsToDraw, bitmapBox, coversArea, gestureTransform, mayRedrawMidGesture, SETTLE_MS, GESTURE_BEAD_LIMIT, type View } from '../../../rendering/gestureView'
import { draftPixelRatio, drawsDraft } from '../../../rendering/draftRenderer'
import { canvasBoxOnSurface, canvasRowsOnSurface, renderProject, type RenderInput, type ExpandedPaper } from '../../../rendering/projectRenderer'
import type { DrawnReference } from '../../../rendering/referenceImage'
import { sameCrop } from '../../../domain/referenceImage'
import type { Space } from '../../../rendering/space'
import type { Region, Scroll, SurfaceView } from '../../../rendering/surfaceView'
import type { RulerLayout } from '../../../rendering/rulers'
import { drawPlaced, placementOf } from '../../../rendering/placedDrawing'
import { spaceOf } from '../../../rendering/space'
import type { Size } from '../../../rendering/cellSize'

/** In ms: far longer than an animation frame takes to come, short enough that the wait is hardly seen. @internal The
 * tests wait it out. */
export const FRAME_WAIT_MS = 250

interface Wait {
  frame?: number
  timer: ReturnType<typeof setTimeout>
}

/** Runs once at the next animation frame, or at once without frames. A frame not come after FRAME_WAIT_MS is waited
 * for no longer: a browser may drop it, and the draw left waiting would hold back every draw after it. */
export function useFrameScheduler(): { oncePerFrame: (draw: () => void) => () => void } {
  const waits = new Set<() => void>()
  onBeforeUnmount(() => waits.forEach((drop) => drop()))

  function oncePerFrame(draw: () => void): () => void {
    let waiting: Wait | undefined
    function drop(): void {
      if (!waiting) return
      if (waiting.frame !== undefined) cancelAnimationFrame(waiting.frame)
      clearTimeout(waiting.timer)
      waiting = undefined
      waits.delete(drop)
    }
    function run(): void {
      if (!waiting) return
      drop()
      draw()
    }
    return () => {
      if (typeof requestAnimationFrame !== 'function') {
        draw()
        return
      }
      if (waiting) {
        return
      }
      // The wait is set before the frame is asked for: a frame given at once finds it and ends it.
      const asked: Wait = { timer: setTimeout(run, FRAME_WAIT_MS) }
      waiting = asked
      waits.add(drop)
      asked.frame = requestAnimationFrame(run)
    }
  }
  return { oncePerFrame }
}

/** Leaves a canvas already that size alone, its drawing with it. Returns whether it had to change. */
export function sizeCanvas(canvas: HTMLCanvasElement, width: number, height: number, pixelRatio: number): boolean {
  const bitmapWidth = Math.max(1, Math.round(width * pixelRatio))
  const bitmapHeight = Math.max(1, Math.round(height * pixelRatio))
  if (canvas.width === bitmapWidth && canvas.height === bitmapHeight) {
    return false
  }
  canvas.width = bitmapWidth
  canvas.height = bitmapHeight
  return true
}

/** The drawing area's whole box, or past it in the draft look. */
function placeCanvas(canvas: HTMLCanvasElement, box: Region): void {
  const whole = box.x === 0 && box.y === 0
  canvas.style.left = whole ? '' : `${box.x}px`
  canvas.style.top = whole ? '' : `${box.y}px`
  canvas.style.width = whole ? '' : `${box.width}px`
  canvas.style.height = whole ? '' : `${box.height}px`
}

/** Laid onto the shared surface by a shift, every layer turning with the Table. One surface holds the Canvas and
 * every Frame, so the canvases and their memory do not grow with them. */
export interface LaidFrame {
  ref: FrameRef
  project: Project
  scroll: Scroll
  size: Size
  marks: boolean
  theme: ProjectTheme
  /** The view its own drawing lays it out in, and its rulers there. */
  surface: SurfaceView
  rulers: RulerLayout
  paper?: ExpandedPaper
  /** Its sheet's box in the Canvas's grid px: what hides the Canvas beads under it. */
  covered: Region
}

export interface BeadLayerDeps {
  props: { project: Project; zoom: number; scroll: Scroll }
  canvas: Ref<HTMLCanvasElement | undefined>
  /** A pan in the full look draws what it uncovers here, under the beads' canvas, in the draft look. */
  standIn: Ref<HTMLCanvasElement | undefined>
  size: Ref<Size>
  space: Ref<Space>
  theme: Ref<ProjectTheme>
  frameTheme: Ref<ProjectTheme>
  showFinished: Ref<boolean>
  marksShown: Ref<boolean>
  oncePerFrame: (draw: () => void) => () => void
  onDrawn?: () => void
  reference: Ref<DrawnReference | undefined>
  /** Only while it dims: another changes no bead. */
  replaceLook?: Ref<ReplaceLook | undefined>
  /** Each drawn over the Canvas in layer order, on its own placement. */
  others?: Ref<readonly LaidFrame[]>
}

/** By value: a new object comes with every edit of the Project, so a stroke still redraws only its rows. */
function sameReference(a: DrawnReference | undefined, b: DrawnReference | undefined): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return a.image === b.image && a.opacity === b.opacity && a.height === b.height && a.over === b.over && sameFields(a.place, b.place) && sameCrop(a.crop, b.crop)
}

/** Whether two Projects differ only in the colors of their beads (`updatedAt` and `savedAt` are not drawn). Any
 * other difference, even one added later, can change how a bead is drawn, so it repaints it all. */
function sameDrawing(a: Project, b: Project): boolean {
  const { layers: layersA, updatedAt: _u, savedAt: _s, ...restA } = a
  const { layers: layersB, updatedAt: _v, savedAt: _t, ...restB } = b
  return sameFields(restA, restB) && layersA.length === layersB.length && layersA.every((layer, index) => sameFields(unpainted(layer), unpainted(layersB[index]!)))
}

/** What is left is what decides how a bead is drawn. */
function unpainted({ beads: _beads, ...layer }: LayerFields & { centre?: unknown }): object {
  const { centre: _centre, ...drawn } = layer
  return drawn
}

/** Comparing objects one level deep (a row progress is replaced whole). */
function sameFields(a: object, b: object): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  const field = (record: object, key: string) => (record as Record<string, unknown>)[key]
  return [...keys].every((key) => {
    const x = field(a, key)
    const y = field(b, key)
    if (x === y) {
      return true
    }
    return typeof x === 'object' && typeof y === 'object' && x !== null && y !== null && !Array.isArray(x) && !Array.isArray(y) && Object.keys({ ...x, ...y }).every((inner) => field(x, inner) === field(y, inner))
  })
}

/** Drawn alike but for their beads, which a draw then redraws that Frame alone for. */
function sameOthers(before: readonly LaidFrame[], after: readonly LaidFrame[]): boolean {
  return (
    before.length === after.length &&
    before.every((was, at) => {
      const now = after[at]!
      return was.ref === now.ref && was.marks === now.marks && was.theme === now.theme && sameFields(was.scroll, now.scroll) && sameFields(was.size, now.size) && sameFields(was.covered, now.covered) && JSON.stringify(was.paper ?? null) === JSON.stringify(now.paper ?? null) && sameDrawing(was.project, now.project)
    })
  )
}

type Band = { first: number; last: number }
type Bands = { rows: Band[] }

/** Past this many changed rows, drawing them one band at a time costs more than drawing the lot. */
const MOST_ROWS_WORTH_A_BAND = 40

// Empty when nothing changed; undefined when so much did (Undo, Fill) that drawing all again is cheaper. A Frame's own
// surface draws all again: its rows are no lines of the Canvas.
function changedBands(before: Project, after: Project): Bands | undefined {
  const changed = changedRows(layerOf(before, 'canvas').beads, layerOf(after, 'canvas').beads).sort((x, y) => x - y)
  const rows = bandsOf(changed)
  return rows && { rows }
}

/** Lines within two apart share a band, as neighbours are drawn anyway; undefined past as many as bands pay for. */
function bandsOf(lines: readonly number[]): Band[] | undefined {
  if (lines.length > MOST_ROWS_WORTH_A_BAND) {
    return undefined
  }
  const bands: Band[] = []
  for (const line of lines) {
    const band = bands.at(-1)
    if (band && line - band.last <= 2) {
      band.last = line
    } else {
      bands.push({ first: line, last: line })
    }
  }
  return bands
}

/** Counted once per set of beads, an edit's from the last by the rows it changed, and known from decoding for a
 * layer just opened. */
function storedBeads(project: Project): number {
  return framesOf(project).reduce((total, frame) => total + beadTotal(frame.beads), beadTotal(layerOf(project, 'canvas').beads))
}

/** In square beads, by its costlier layer (a rounded bead is three). */
function beadCost(project: Project): number {
  return Math.max(draftCost(layerOf(project, 'canvas').weave.technique), ...framesOf(project).map((frame) => draftCost(layerOf(project, frameIdOf(frame))!.weave.technique)))
}

/** Every one is drawn, painted or not. */
function framePositions(project: Project): number {
  return framesOf(project).reduce((total, frame) => total + frame.columns * frame.rows, 0)
}

/** Once per frame, only the rows an edit changed when nothing else did, and, while a very large piece is panned or
 * zoomed, the drawn bitmap moved instead (ADR 0018, 0026). */
export function useBeadLayer({ props, canvas: canvasEl, standIn: standInEl, size, space, theme, frameTheme, showFinished, marksShown, oncePerFrame, onDrawn, reference, replaceLook, others }: BeadLayerDeps): void {
  let drawn: { project: Project; zoom: number; scroll: Scroll; box: Region; width: number; height: number; pixelRatio: number; theme: ProjectTheme; frameTheme: ProjectTheme; showFinished: boolean; rowMarks: boolean; reference: DrawnReference | undefined; replaceLook: ReplaceLook | undefined; others: readonly LaidFrame[] } | undefined

  /** `Region` is a rectangle of the surface in its device px. */
  type Redraw = 'all' | Region

  /** The Canvas under an expanded Frame is not drawn. */
  const canvasHidden = () => !!others?.value.some((frame) => frame.paper)

  /** All of them, or the part `redraw` names of each. Each clears only round its own sheet, so the rest stay as
   * drawn. */
  function drawFrames(context: CanvasRenderingContext2D, drawing: RenderInput, box: Region, draft: boolean, redraw?: (frame: LaidFrame) => Redraw | undefined): void {
    for (const frame of others?.value ?? []) {
      const part = redraw ? redraw(frame) : 'all'
      if (!part) continue
      const own = bitmapBox(frame.size, draft, drawing.pixelRatio!)
      const region = { x: frame.scroll.x + own.x, y: frame.scroll.y + own.y, width: own.width, height: own.height }
      const placement = placementOf(drawing.pixelRatio!, own, box)
      // In the Frame's own device px: every layer shares the Table turn, so the placement is a shift.
      const within = part === 'all' ? undefined : { ...part, x: part.x - placement.e, y: part.y - placement.f }
      const laid = { ...drawing, project: frame.project, space: spaceOf(frame.project, true, frame.ref), region, frameTheme: frame.theme, rowMarks: frame.marks, letters: shownLetters(frame.project, frame.ref), canvasLetters: undefined, expandedPaper: frame.paper, layer: frame.ref, alone: true, rows: undefined, columns: undefined, covered: undefined, within }
      drawPlaced(context, placement, () => renderProject(context, laid))
    }
  }

  function overlap(a: Region, b: Region): boolean {
    return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
  }

  /** When an edit changed only some rows of what is already drawn, just those. */
  function drawCells(): void {
    const canvas = canvasEl.value
    if (!canvas || size.value.width === 0 || size.value.height === 0) {
      return
    }

    const pixelRatio = pixelRatioOf(canvasEl.value)
    // In the draft look the bitmap reaches past the drawing area, so a pan or pinch uncovers none of it.
    const box = bitmapBox(size.value, drawsDraft(props.zoom * pixelRatio), pixelRatio)
    placeCanvas(canvas, box)
    const region = { x: props.scroll.x + box.x, y: props.scroll.y + box.y, width: box.width, height: box.height }
    const project = props.project
    const canvasLetters = shownLetters(project, 'canvas')
    const resized = sizeCanvas(canvas, region.width, region.height, pixelRatio)
    const context = canvas.getContext('2d')
    if (!context) {
      return
    }

    const before = drawn
    drawn = { project, zoom: props.zoom, scroll: { ...props.scroll }, box, width: size.value.width, height: size.value.height, pixelRatio, theme: theme.value, frameTheme: frameTheme.value, showFinished: showFinished.value, rowMarks: marksShown.value, reference: reference.value, replaceLook: replaceLook?.value, others: others?.value ?? [] }
    const bands =
      !resized &&
      before &&
      before.zoom === props.zoom &&
      before.scroll.x === props.scroll.x &&
      before.scroll.y === props.scroll.y &&
      before.width === size.value.width &&
      before.height === size.value.height &&
      before.pixelRatio === pixelRatio &&
      before.theme === theme.value &&
      before.frameTheme === frameTheme.value &&
      before.showFinished === showFinished.value &&
      before.rowMarks === marksShown.value &&
      sameReference(before.reference, reference.value) &&
      before.replaceLook === replaceLook?.value &&
      sameOthers(before.others, drawn.others)
        ? sameDrawing(before.project, project)
          ? changedBands(before.project, project)
          : undefined
        : undefined
    const drawing = { project, space: space.value, region, zoom: props.zoom, pixelRatio, theme: theme.value, frameTheme: frameTheme.value, showFinished: showFinished.value, rowMarks: marksShown.value, canvasLetters, draftWhenSmall: true, opaque: true, reference: reference.value, replaceLook: replaceLook?.value, layer: 'canvas' as const, canvasHidden: canvasHidden(), covered: (others?.value ?? []).map((frame) => frame.covered) }
    const draft = drawsDraft(props.zoom * pixelRatio)

    if (bands === undefined) {
      renderProject(context, drawing)
      drawFrames(context, drawing, box, draft)
      onDrawn?.()
      return
    }
    // A change on one layer redraws a rectangle of the shared bitmap with every layer over it, in layer order.
    const bandRects = bands.rows.map((rows) => {
      renderProject(context, { ...drawing, rows })
      return canvasRowsOnSurface(drawing, rows)
    })
    const was = new Map(before!.others.map((frame) => [frame.ref, frame]))
    drawFrames(context, drawing, box, draft, (frame) => {
      const sheet = canvasBoxOnSurface(drawing, frame.covered)
      const parts = bandRects.filter((rect) => overlap(rect, sheet))
      // A Frame whose own beads changed is drawn again whole: a rectangle of its changed rows would miss beads of a
      // Frame turned or leaning apart from the Canvas.
      if (beadsOfLayer(frame.project, frame.ref) !== beadsOfLayer(was.get(frame.ref)!.project, frame.ref)) return 'all'
      return parts.length > 0 ? unionOf(parts) : undefined
    })
  }

  function unionOf(boxes: readonly Region[]): Region {
    const [left, top] = [Math.min(...boxes.map((box) => box.x)), Math.min(...boxes.map((box) => box.y))]
    const [right, bottom] = [Math.max(...boxes.map((box) => box.x + box.width)), Math.max(...boxes.map((box) => box.y + box.height))]
    return { x: left, y: top, width: right - left, height: bottom - top }
  }

  let settleTimer: ReturnType<typeof setTimeout> | undefined
  /** In ms: what a moving view may spend drawing. */
  const lastDraw = { cells: { at: Number.NEGATIVE_INFINITY, ms: 0 }, standIn: { at: Number.NEGATIVE_INFINITY, ms: 0 } }
  let standInView: { zoom: number; scroll: Scroll; box: Region } | undefined

  function timed(which: keyof typeof lastDraw, draw: () => void): void {
    const start = performance.now()
    draw()
    const end = performance.now()
    lastDraw[which] = { at: end, ms: end - start }
  }

  /** Half a drawing area past the view, in the draft look, at a density low enough that it is cheap at any zoom:
   * what a pan shows where it uncovers beads the full look has not drawn yet. */
  function drawStandIn(): void {
    const canvas = standInEl.value
    const context = canvas?.getContext('2d')
    if (!canvas || !context) {
      return
    }
    const pixelRatio = draftPixelRatio(props.zoom)
    const box = bitmapBox(size.value, true, pixelRatio)
    placeCanvas(canvas, box)
    const region = { x: props.scroll.x + box.x, y: props.scroll.y + box.y, width: box.width, height: box.height }
    sizeCanvas(canvas, region.width, region.height, pixelRatio)
    const drawing = { project: props.project, space: space.value, region, zoom: props.zoom, pixelRatio, theme: theme.value, frameTheme: frameTheme.value, showFinished: showFinished.value, rowMarks: marksShown.value, draftWhenSmall: true, positionMarks: !!reference.value, reference: reference.value, replaceLook: replaceLook?.value, layer: 'canvas' as const, canvasHidden: canvasHidden() }
    renderProject(context, drawing)
    drawFrames(context, drawing, box, true)
    canvas.style.transform = ''
    canvas.style.visibility = 'visible'
    standInView = { zoom: props.zoom, scroll: { ...props.scroll }, box }
  }

  /** How a bitmap drawn for one view lies in the view now, and whether it still covers the drawing area. */
  function placed(drawnFor: View & { box: Region }): { move: { scale: number; x: number; y: number }; covers: boolean } {
    const move = gestureTransform(drawnFor, { zoom: props.zoom, scroll: props.scroll }, drawnFor.box)
    return { move, covers: coversArea(drawnFor.box, move, size.value) }
  }

  function move(canvas: HTMLCanvasElement, { scale, x, y }: { scale: number; x: number; y: number }): void {
    canvas.style.transformOrigin = '0 0'
    canvas.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
  }

  /** Back to showing exactly what was drawn on the beads' canvas, the stand-in hidden. */
  function clearMove(): void {
    clearTimeout(settleTimer)
    settleTimer = undefined
    if (canvasEl.value) canvasEl.value.style.transform = ''
    if (standInView && standInEl.value) standInEl.value.style.visibility = 'hidden'
    standInView = undefined
  }

  // While a very large piece is panned or zoomed the bitmap is moved, and drawn sharp after SETTLE_MS still. What a
  // move uncovers is drawn as often as its cost allows. Other changes (edit, theme, resize) draw at once.
  function drawCellsOrMove(): void {
    const before = drawn
    const canvas = canvasEl.value
    const project = props.project
    const pixelRatio = pixelRatioOf(canvasEl.value)
    const onlyViewMoved =
      before &&
      canvas &&
      before.project === project &&
      before.width === size.value.width &&
      before.height === size.value.height &&
      before.pixelRatio === pixelRatio &&
      before.theme === theme.value &&
      before.frameTheme === frameTheme.value &&
      before.showFinished === showFinished.value &&
      before.rowMarks === marksShown.value &&
      sameReference(before.reference, reference.value) &&
      before.replaceLook === replaceLook?.value &&
      props.zoom > 0 &&
      before.zoom > 0
    // The draft look moves its image too: a live redraw is sharp but held about 40 fps, a move keeps 60.
    const heavy =
      onlyViewMoved &&
      beadsToDraw(storedBeads(project), framePositions(project), size.value, props.zoom, beadCost(project)) > GESTURE_BEAD_LIMIT
    if (!heavy || !before) {
      clearMove()
      timed('cells', drawCells)
      return
    }

    const cells = placed(before)
    const draft = drawsDraft(props.zoom * pixelRatio)
    if (!cells.covers && draft && mayRedrawMidGesture(performance.now(), lastDraw.cells)) {
      clearMove()
      timed('cells', drawCells)
      return
    }
    if (!cells.covers && !draft && !(standInView && placed(standInView).covers) && mayRedrawMidGesture(performance.now(), lastDraw.standIn)) {
      timed('standIn', drawStandIn)
    }
    move(canvas!, cells.move)
    if (standInView && standInEl.value) move(standInEl.value, placed(standInView).move)
    clearTimeout(settleTimer)
    settleTimer = setTimeout(() => {
      clearMove()
      timed('cells', drawCells)
    }, SETTLE_MS)
  }

  // The Project is replaced whole by every edit, so its identity is all that needs watching: a deep watch would make
  // the draw depend on every bead's property.
  watch([size, () => props.project, () => props.zoom, () => props.scroll, theme, frameTheme, showFinished, marksShown, reference, () => replaceLook?.value, () => others?.value], oncePerFrame(drawCellsOrMove), { flush: 'post' })
  onBeforeUnmount(() => clearTimeout(settleTimer))
}
