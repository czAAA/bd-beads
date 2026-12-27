import { computed, onBeforeUnmount, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { pixelRatioOf } from '../../../composables/ui/cssZoom'
import type { FrameId, GridPosition, PreviewCell } from '../../../domain/grid'
import { shownLetters } from '../../../domain/paletteEdits'
import type { Project } from '../../../domain/project'
import type { ReplaceLook } from '../../../domain/replaceColor'
import type { PasteStamp, Selection } from '../../../domain/selection'
import type { ToolCapabilities } from '../../../domain/tool'
import type { ProjectTheme } from '../../../rendering/beadLook'
import { drawLanding, drawTakenPlaces, type HeldFrameLook } from '../../../rendering/heldFrame'
import { renderOverlay, type RowMotion } from '../../../rendering/overlayRenderer'
import type { RulerLayout } from '../../../rendering/rulers'
import type { RowThread } from '../../../rendering/threadRun'
import type { Space } from '../../../rendering/space'
import type { Scroll, SurfaceView, ViewLayer } from '../../../rendering/surfaceView'
import type { Size } from '../../../rendering/cellSize'
import { AREA_SHEET_OUTSET, type HandleId } from '../../../rendering/frameHandles'
import { sizeCanvas, type LaidFrame } from './useSurfaceDrawing'
import { spaceOf } from '../../../rendering/space'
import { beadOrderOn, colorCountsOn, firstFrameId, framesOf } from '../../../domain/layerRecord'
import { isMirrorOn, type MirrorSetting } from '../../../domain/mirror'

// As --duration-fast, redrawn frame by frame; with reduced motion at once.
const MARGIN_FADE_MS = 120
/** How long a refused press shows its cue: the margin's outline, or the not-allowed pointer after a Fill. */
export const REFUSED_PRESS_MS = 1000
const SIZE_FLASH_MS = 1200

export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** `selectionRefusals` counts the Selections refused off the pointer (a Shift+arrow into the margin, a Piece tap
 * there). */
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

export interface SurfaceOverlayDeps {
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
    frameTooltips?: Readonly<Record<string, string>>
    /** The first while the tools say one is and none is named. */
    settingFrames?: readonly FrameId[]
    selectionTooltip?: string
    areaTooltip?: string
    tools: ToolCapabilities
    mirror?: MirrorSetting
    replaceLook?: ReplaceLook
  }
  canvas: Ref<HTMLCanvasElement | undefined>
  size: Ref<Size>
  space: Ref<Space>
  surface: Ref<SurfaceView>
  rulers: Ref<RulerLayout>
  theme: Ref<ProjectTheme>
  /** What a bead the Eraser hovers fades toward on the Frame. */
  frameTheme: Ref<ProjectTheme>
  marksShown: Ref<boolean>
  markerAt: Ref<{ x: number; y: number; layer: ViewLayer; screen: { x: number; y: number } } | undefined>
  /** In a Frame's own drawing, where that is not the Canvas's. */
  markerIn: (frame: FrameId, marker: { screen: { x: number; y: number } }) => { x: number; y: number } | undefined
  framing: Ref<boolean>
  /** A finger's handles are the larger ones. */
  touchInput: Ref<boolean>
  hotHandle: Ref<HandleId | undefined>
  hotFrame: Ref<FrameId | undefined>
  hotAreaHandle: Ref<HandleId | undefined>
  marginOpacity: Ref<number>
  rowMotion: Ref<RowMotion | undefined>
  rowMotionOf: (frame: FrameId) => RowMotion | undefined
  threadOf: (frame: FrameId) => RowThread | undefined
  oncePerFrame: (draw: () => void) => () => void
  /** Each draws its rulers, Row progress, Selection and previews on its own placement. */
  others?: Ref<readonly LaidFrame[]>
  /** A Frame carried by its Move handle, the last of `others`. */
  held: Ref<HeldFrameLook | undefined>
}

export function useSurfaceOverlay(deps: SurfaceOverlayDeps): void {
  const { layer, props, canvas: canvasEl, size, space, surface, rulers, theme, frameTheme, marksShown, markerAt, framing, touchInput, hotHandle, hotFrame, hotAreaHandle, marginOpacity, rowMotion, rowMotionOf, threadOf, markerIn, others, held } = deps

  /** A stepper or a key has just changed the Frame's size: the size tooltip shows then too. */
  const sizeFlash = ref(false)
  let sizeTimer: ReturnType<typeof setTimeout> | undefined
  const hotCorner = computed(() => !!hotHandle.value && hotHandle.value.includes('-'))
  const sizeShown = computed(() => framing.value || sizeFlash.value || hotCorner.value)
  /** For a moment, when the size change did not come from a drag. */
  watch(
    () => framesOf(props.project).map((frame) => `${frame.columns}×${frame.rows}`).join(),
    () => {
      if (!props.tools.settingFrame || framing.value) return
      sizeFlash.value = true
      clearTimeout(sizeTimer)
      sizeTimer = setTimeout(() => (sizeFlash.value = false), SIZE_FLASH_MS)
    },
  )

  /** The Selection's while there is one, else the Area's, as the Select tool's handles grab. */
  function hotArea(tooltip: string | undefined, grabbed: boolean): { hot?: HandleId; tooltip: string } {
    const hot = grabbed ? hotAreaHandle.value : undefined
    return { hot, tooltip: hot?.includes('-') ? (tooltip ?? '') : '' }
  }

  function editingOf(frame: ViewLayer) {
    const { tools } = props
    if (!tools.settingFrame || frame === 'canvas' || !(props.settingFrames ?? [firstFrameId(props.project)]).includes(frame)) return undefined
    return { touch: touchInput.value, tooltip: sizeShown.value ? (props.frameTooltips?.[frame] ?? '') : '', hot: hotFrame.value === frame ? hotHandle.value : undefined }
  }

  /** On the Frame the pointer is over, at its point in that Frame's own drawing, so a turned Frame's is where the
   * pointer is. */
  function pointerOn(frame?: FrameId) {
    const { tools } = props
    const marker = markerAt.value
    if (!marker || tools.tool || tools.moves || tools.markerHidden || tools.picking || tools.selects) return undefined
    const wanted = frame ?? toValue(layer)
    if (marker.layer !== wanted) return undefined
    const at = wanted === 'canvas' ? marker : markerIn(wanted as FrameId, marker)
    return at && { ...at, layer: marker.layer, color: props.previewColor ?? null }
  }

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
      const on = toValue(layer)
      const ofFrame = on === 'canvas' ? firstFrameId(props.project) : on
      const drawing: Parameters<typeof renderOverlay>[1] = {
        project: props.project,
        space: space.value,
        region,
        zoom: props.zoom,
        pixelRatio,
        theme: theme.value,
        frameTheme: frameTheme.value,
        rowMarks: marksShown.value,
        letters: shownLetters(props.project, ofFrame),
        counts: colorCountsOn(props.project, ofFrame),
        order: beadOrderOn(props.project, ofFrame),
        pointer: pointerOn(),
        // The bead the open Radial toolbox was pressed on keeps the outline, in place of any hover preview.
        preview: props.outlinedCell ? { cells: [props.outlinedCell], color: null } : !tools.picking && (props.previewStamp || (props.previewCells?.length ?? 0) > 0) ? { cells: props.previewCells ?? [], stamp: props.previewStamp, color: props.previewColor ?? null } : undefined,
        selection: props.selection,
        // In Mirror mode the Selection is the rubber band marking out the Area.
        marksArea: tools.marksArea,
        marginOutline: marginOpacity.value,
        frameEditing: editingOf(toValue(layer)),
        selectionHandles: tools.selects ? { surface: surface.value, touch: touchInput.value, ...hotArea(props.selectionTooltip, !!props.selection) } : undefined,
        rulers: { layout: rulers.value, surface: surface.value },
        mirror: props.mirror && isMirrorOn(props.mirror) ? props.mirror : undefined,
        mirrorArea: { surface: surface.value, touch: touchInput.value, ...hotArea(props.areaTooltip, !props.selection) },
        rowMotion: rowMotion.value,
        areaSheet: { surface: surface.value, outset: AREA_SHEET_OUTSET },
        replaceLook: props.replaceLook,
        covered: others?.value.map((frame) => frame.covered),
        layer: toValue(layer),
      }
      // An expanded Frame is all there is: nothing of the Canvas's own is drawn over its paper.
      if (others?.value.some((frame) => frame.paper)) {
        context.setTransform(1, 0, 0, 1, 0, 0)
        context.clearRect(0, 0, canvas.width, canvas.height)
      } else renderOverlay(context, drawing)
      for (const frame of others?.value ?? []) {
        if (held.value?.frame === frame.ref) drawTakenPlaces(context, held.value, pixelRatio, theme.value)
        const laid = {
          ...drawing,
          project: frame.project,
          space: spaceOf(frame.project, true, frame.ref),
          region: { x: frame.scroll.x, y: frame.scroll.y, width: frame.size.width, height: frame.size.height },
          frameTheme: frame.theme,
          rowMarks: frame.marks,
          letters: shownLetters(frame.project, frame.ref),
          counts: colorCountsOn(frame.project, frame.ref),
          order: beadOrderOn(frame.project, frame.ref),
          pointer: pointerOn(frame.ref as FrameId),
          marginOutline: marginOpacity.value,
          frameEditing: editingOf(frame.ref),
          selectionHandles: drawing.selectionHandles && { ...drawing.selectionHandles, surface: frame.surface },
          rulers: { layout: frame.rulers, surface: frame.surface },
          mirrorArea: drawing.mirrorArea && { ...drawing.mirrorArea, surface: frame.surface },
          rowMotion: rowMotionOf(frame.ref as FrameId),
          thread: threadOf(frame.ref as FrameId),
          areaSheet: drawing.areaSheet && { ...drawing.areaSheet, surface: frame.surface },
          layer: frame.ref,
          over: true,
        }
        renderOverlay(context, laid)
      }
      if (held.value?.landing) drawLanding(context, held.value.landing, pixelRatio, theme.value)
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
      // A string, so an unchanged glint or glide is no change.
      () => others?.value?.map((frame) => JSON.stringify(rowMotionOf(frame.ref as FrameId) ?? null)).join('|'),
      () => others?.value?.map((frame) => threadOf(frame.ref as FrameId)?.share).join('|'),
      () => props.selectionTooltip,
      () => props.areaTooltip,
      () => props.mirror,
      () => props.replaceLook,
      marginOpacity,
      rowMotion,
      touchInput,
      hotHandle,
      hotAreaHandle,
      theme,
      frameTheme,
      () => others?.value,
      held,
    ],
    deps.oncePerFrame(drawOverlay),
    { flush: 'post' },
  )
  onBeforeUnmount(() => clearTimeout(sizeTimer))
}
