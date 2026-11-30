import { computed, onBeforeUnmount, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { pixelRatioOf } from '../../../composables/ui/cssZoom'
import type { FrameId, GridPosition, PreviewCell } from '../../../domain/grid'
import { shownLetters } from '../../../domain/paletteEdits'
import type { Project } from '../../../domain/project'
import type { PasteStamp, Selection } from '../../../domain/selection'
import type { ToolCapabilities } from '../../../domain/tool'
import type { ProjectTheme } from '../../../rendering/beadLook'
import { renderOverlay, type RowMotion } from '../../../rendering/overlayRenderer'
import type { RulerLayout } from '../../../rendering/rulers'
import type { Space } from '../../../rendering/space'
import type { Scroll, SurfaceView, ViewLayer } from '../../../rendering/surfaceView'
import type { Size } from '../../../rendering/cellSize'
import { AREA_SHEET_OUTSET, type HandleId } from '../../../rendering/frameHandles'
import { sizeCanvas, type LaidFrame } from './useSurfaceDrawing'
import { spaceOf } from '../../../rendering/space'
import { firstFrameId, framesOf } from '../../../domain/layerRecord'
import { isMirrorOn, type MirrorSetting } from '../../../domain/mirror'

// The Frame margin's outline (ticket 276, Frame card): 1s after a refused margin press, faded over --duration-fast,
// redrawn frame by frame; with reduced motion at once. At rest the sheet's own edge marks the margin (ticket 0656).
const MARGIN_FADE_MS = 120
/** How long a refused press shows its cue: the margin's outline, or the not-allowed pointer after a Fill. */
export const REFUSED_PRESS_MS = 1000
const SIZE_FLASH_MS = 1200

/** Whether the person asked for reduced motion: what fades then shows at once, and Row done plays nothing (ticket 0730). */
export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** The Frame margin's outline, as the opacity the overlay draws it at, and the refused press that shows it for a
 * moment: a press on the pointer or a Selection refused off it (a Shift+arrow into the margin, a Piece tap there,
 * ticket 433), counted by `selectionRefusals`. */
export function useMarginCue(props: { project: Project; selectionRefusals?: number }): { opacity: Ref<number>; refuse: () => void } {
  const refusedPress = ref(false)
  let refusedTimer: ReturnType<typeof setTimeout> | undefined
  let fadeFrame: number | undefined
  const opacity = ref(0)
  const wanted = computed(() => framesOf(props.project).length > 0 && refusedPress.value)

  watch(wanted, (shown) => {
    if (fadeFrame !== undefined) cancelAnimationFrame(fadeFrame)
    const target = shown ? 1 : 0
    if (reducedMotion() || typeof requestAnimationFrame !== 'function') {
      opacity.value = target
      return
    }
    const from = opacity.value
    // The fade starts at the first frame's own timestamp: it is not always on performance.now()'s clock.
    let start: number | undefined
    const step = (now: number) => {
      start ??= now
      const done = Math.min(1, (now - start) / MARGIN_FADE_MS)
      opacity.value = from + (target - from) * done
      fadeFrame = done < 1 ? requestAnimationFrame(step) : undefined
    }
    fadeFrame = requestAnimationFrame(step)
  })

  function refuse(): void {
    refusedPress.value = true
    clearTimeout(refusedTimer)
    refusedTimer = setTimeout(() => (refusedPress.value = false), REFUSED_PRESS_MS)
  }

  watch(
    () => props.selectionRefusals,
    (now, before) => {
      if (now !== undefined && now !== before) refuse()
    },
  )

  onBeforeUnmount(() => {
    clearTimeout(refusedTimer)
    if (fadeFrame !== undefined) cancelAnimationFrame(fadeFrame)
  })
  return { opacity, refuse }
}

/** What the overlay draws from: the surface's props, its layout, and what the pointer and the margin cue hold. */
export interface SurfaceOverlayDeps {
  /** Which layer's items this overlay draws (ticket 1187): the Canvas's on its surface, the Frame's on its own. */
  layer: MaybeRefOrGetter<ViewLayer>
  props: {
    project: Project
    zoom: number
    scroll: Scroll
    previewCells?: PreviewCell[]
    previewStamp?: PasteStamp
    previewColor?: string | null
    outlinedCell?: GridPosition
    selection?: Selection
    showRulers?: boolean
    /** The size Tooltip at each Frame's corner, by its id (ticket 1220). */
    frameTooltips?: Readonly<Record<string, string>>
    /** The Frames whose handles are on (ticket 1220): the first while the tools say one is and none is named. */
    settingFrames?: readonly FrameId[]
    /** The sizes beside a hot corner of the Selection and of the Mirror's Canvas Area ("12 × 7 ≈ 1.9 × 1.1 cm"). */
    selectionTooltip?: string
    areaTooltip?: string
    tools: ToolCapabilities
    /** The Mirror (ADR 0082): its Area and Axis lines are drawn while it is on. */
    mirror?: MirrorSetting
  }
  canvas: Ref<HTMLCanvasElement | undefined>
  size: Ref<Size>
  space: Ref<Space>
  surface: Ref<SurfaceView>
  rulers: Ref<RulerLayout>
  theme: Ref<ProjectTheme>
  /** The theme the Frame's own Background draws it in: what a bead the Eraser hovers fades toward there (ticket 1014). */
  frameTheme: Ref<ProjectTheme>
  marksShown: Ref<boolean>
  /** Where the bead-shaped marker stands for the pointer, if anywhere (ticket 353). */
  markerAt: Ref<{ x: number; y: number; layer: ViewLayer; screen: { x: number; y: number } } | undefined>
  /** The marker's place in a Frame's own drawing (ticket 1220), where that is not the Canvas's. */
  markerIn: (frame: FrameId, marker: { screen: { x: number; y: number } }) => { x: number; y: number } | undefined
  /** Whether a Frame gesture is in progress: the size tooltip shows meanwhile. */
  framing: Ref<boolean>
  /** Whether the last pointer was a finger: the Frame's and Selection's handles are the larger ones. */
  touchInput: Ref<boolean>
  /** The Frame's handle under the pointer or being dragged: drawn grown, its corner with the size Tooltip (ticket 0657). */
  hotHandle: Ref<HandleId | undefined>
  /** The Frame that handle belongs to (ticket 1220). */
  hotFrame: Ref<FrameId | undefined>
  /** The handle of the Selection, or else of the Mirror's Canvas Area, under the pointer or dragged (ticket 0807). */
  hotAreaHandle: Ref<HandleId | undefined>
  marginOpacity: Ref<number>
  /** Row done's glints and the marker's glide (ticket 0730), while they play. */
  rowMotion: Ref<RowMotion | undefined>
  /** Another Frame's own (ticket 1220). */
  rowMotionOf: (frame: FrameId) => RowMotion | undefined
  oncePerFrame: (draw: () => void) => () => void
  /** The Frame surface's other Frames (ticket 1219): each one's rulers, Row progress, Selection and previews, on its own
   * placement. Its handles, margin outline, glints and the marker are its own (ticket 1220). */
  others?: Ref<readonly LaidFrame[]>
}

/** Keeps the overlay drawn (overlayRenderer): everything over the beads that comes and goes with a tool or the pointer,
 * redrawn once per frame whenever any of it changes. */
export function useSurfaceOverlay(deps: SurfaceOverlayDeps): void {
  const { layer, props, canvas: canvasEl, size, space, surface, rulers, theme, frameTheme, marksShown, markerAt, framing, touchInput, hotHandle, hotFrame, hotAreaHandle, marginOpacity, rowMotion, rowMotionOf, markerIn, others } = deps

  /** Whether a stepper or a key has just changed the Frame's size: the size tooltip shows then too (ticket 452). */
  const sizeFlash = ref(false)
  let sizeTimer: ReturnType<typeof setTimeout> | undefined
  /** A corner under the pointer shows the size beside it (MarginSheet card). */
  const hotCorner = computed(() => !!hotHandle.value && hotHandle.value.includes('-'))
  const sizeShown = computed(() => framing.value || sizeFlash.value || hotCorner.value)
  /** The Frame's size tooltip follows a size change that did not come from a drag (an edge stepper, a key) for a
   * moment. */
  watch(
    () => framesOf(props.project).map((frame) => `${frame.columns}×${frame.rows}`).join(),
    () => {
      if (!props.tools.settingFrame || framing.value) return
      sizeFlash.value = true
      clearTimeout(sizeTimer)
      sizeTimer = setTimeout(() => (sizeFlash.value = false), SIZE_FLASH_MS)
    },
  )

  /** The hot corner an area shows, with its size beside it: the Selection's while there is one, else the Area's, as
   * the Select tool's handles grab (MarginSheet card, hot corners). */
  function hotArea(tooltip: string | undefined, grabbed: boolean): { hot?: HandleId; tooltip: string } {
    const hot = grabbed ? hotAreaHandle.value : undefined
    return { hot, tooltip: hot?.includes('-') ? (tooltip ?? '') : '' }
  }

  /** What a Frame's handles are drawn with while they are on (ticket 1220): each Frame its own, the hot one grown with its
   * own size beside its corner. */
  function editingOf(frame: ViewLayer) {
    const { tools } = props
    if (!tools.settingFrame || frame === 'canvas' || !(props.settingFrames ?? [firstFrameId(props.project)]).includes(frame)) return undefined
    return { touch: touchInput.value, tooltip: sizeShown.value ? (props.frameTooltips?.[frame] ?? '') : '', hot: hotFrame.value === frame ? hotHandle.value : undefined }
  }

  /** The bead-shaped marker over the pointer, when one shows (ticket 353): on the Canvas's overlay at its own point, on
   * the Frame it is over at its point in that Frame's own drawing, so a turned Frame's is where the pointer is
   * (ticket 1220). */
  function pointerOn(frame?: FrameId) {
    const { tools } = props
    const marker = markerAt.value
    if (!marker || tools.tool || tools.moves || tools.markerHidden || tools.picking || tools.selects) return undefined
    const wanted = frame ?? toValue(layer)
    if (marker.layer !== wanted) return undefined
    const at = wanted === 'canvas' ? marker : markerIn(wanted as FrameId, marker)
    return at && { ...at, layer: marker.layer, color: props.previewColor ?? null }
  }

  /** Draws the overlay: everything over the beads that comes and goes with a tool or the pointer. */
  function drawOverlay(): void {
    const canvas = canvasEl.value
    if (!canvas || size.value.width === 0 || size.value.height === 0) {
      return
    }

    const pixelRatio = pixelRatioOf(canvas)
    const region = { x: props.scroll.x, y: props.scroll.y, width: size.value.width, height: size.value.height }
    sizeCanvas(canvas, region.width, region.height, pixelRatio)
    const context = canvas.getContext('2d')
    const { tools } = props
    if (context) {
      const drawing: Parameters<typeof renderOverlay>[1] = {
        project: props.project,
        space: space.value,
        region,
        zoom: props.zoom,
        pixelRatio,
        theme: theme.value,
        frameTheme: frameTheme.value,
        rowMarks: marksShown.value,
        letters: shownLetters(props.project, toValue(layer) === 'canvas' ? firstFrameId(props.project) : toValue(layer)),
        pointer: pointerOn(),
        // The bead the open Radial toolbox was pressed on keeps the outline, in place of any hover preview (ticket 1076).
        preview: props.outlinedCell ? { cells: [props.outlinedCell], color: null } : !tools.picking && (props.previewStamp || (props.previewCells?.length ?? 0) > 0) ? { cells: props.previewCells ?? [], stamp: props.previewStamp, color: props.previewColor ?? null } : undefined,
        selection: props.selection,
        // In Mirror mode the Selection is the rubber band marking out the Area (ticket 0806).
        marksArea: tools.marksArea,
        marginOutline: marginOpacity.value,
        frameEditing: editingOf(toValue(layer)),
        selectionHandles: tools.selects ? { surface: surface.value, touch: touchInput.value, ...hotArea(props.selectionTooltip, !!props.selection) } : undefined,
        rulers: { layout: rulers.value, surface: surface.value },
        mirror: props.mirror && isMirrorOn(props.mirror) ? props.mirror : undefined,
        mirrorArea: { surface: surface.value, touch: touchInput.value, ...hotArea(props.areaTooltip, !props.selection) },
        rowMotion: rowMotion.value,
        areaSheet: { surface: surface.value, outset: AREA_SHEET_OUTSET },
        layer: toValue(layer),
      }
      // An expanded Frame is all there is (ticket 1291): nothing of the Canvas's own is drawn over its paper.
      if (others?.value.some((frame) => frame.paper)) {
        context.setTransform(1, 0, 0, 1, 0, 0)
        context.clearRect(0, 0, canvas.width, canvas.height)
      } else renderOverlay(context, drawing)
      for (const frame of others?.value ?? []) {
        const laid = {
          ...drawing,
          project: frame.project,
          space: spaceOf(frame.project, true, frame.ref),
          region: { x: frame.scroll.x, y: frame.scroll.y, width: frame.size.width, height: frame.size.height },
          frameTheme: frame.theme,
          rowMarks: frame.marks,
          letters: shownLetters(frame.project, frame.ref),
          pointer: pointerOn(frame.ref as FrameId),
          marginOutline: marginOpacity.value,
          frameEditing: editingOf(frame.ref),
          selectionHandles: drawing.selectionHandles && { ...drawing.selectionHandles, surface: frame.surface },
          rulers: { layout: frame.rulers, surface: frame.surface },
          mirrorArea: drawing.mirrorArea && { ...drawing.mirrorArea, surface: frame.surface },
          rowMotion: rowMotionOf(frame.ref as FrameId),
          areaSheet: drawing.areaSheet && { ...drawing.areaSheet, surface: frame.surface },
          layer: frame.ref,
          over: true,
        }
        renderOverlay(context, laid)
      }
    }
  }

  watch(
    [
      size,
      () => props.project,
      () => props.zoom,
      () => props.scroll,
      () => props.previewCells,
      () => props.previewStamp,
      () => props.previewColor,
      () => props.outlinedCell,
      markerAt,
      () => props.selection,
      () => props.showRulers,
      marksShown,
      () => props.tools.settingFrame,
      sizeShown,
      () => props.tools.moves,
      () => props.tools.markerHidden,
      () => props.tools.selects,
      () => props.tools.marksArea,
      () => props.tools.picking,
      () => props.frameTooltips,
      () => props.settingFrames,
      hotFrame,
      // The other Frames' glints and glides play as they go (a string, so an unchanged one is no change, ticket 1220).
      () => others?.value?.map((frame) => JSON.stringify(rowMotionOf(frame.ref as FrameId) ?? null)).join('|'),
      () => props.selectionTooltip,
      () => props.areaTooltip,
      () => props.mirror,
      marginOpacity,
      rowMotion,
      touchInput,
      hotHandle,
      hotAreaHandle,
      theme,
      frameTheme,
      () => others?.value,
    ],
    deps.oncePerFrame(drawOverlay),
    { flush: 'post' },
  )
  onBeforeUnmount(() => clearTimeout(sizeTimer))
}
