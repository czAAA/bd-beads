import { computed, ref, type Ref } from 'vue'
import { cssZoomOf } from '../ui/cssZoom'
import { NO_INSETS, pillInsets, type Insets, type PillPosition, type PillRect } from '../../domain/toolPill'
import type { Size } from '../../rendering/cellSize'
import type { Region } from '../../rendering/surfaceView'
import { MARGIN_PX } from '../../rendering/marginSizes'
import { useElementSize } from '../ui/useElementSize'
import { useCanvasView, type CanvasViewOptions } from './useCanvasView'
import { useFrameExpand } from './useFrameExpand'
import type { FlowDeps } from '../shell/flowDeps'

export interface CanvasFramingDeps extends Pick<FlowDeps, 'currentProject'> {
  keepTwist?: CanvasViewOptions['keepTwist']
  /** The view a Project opens at this once, in place of its fit: the address's or a reload's. */
  opening?: CanvasViewOptions['opening']
  /** Under bp-tablet. */
  compact?: Ref<boolean>
  touch?: Ref<boolean>
  /** A touch device with a phone's window. */
  phone?: Ref<boolean>
}

export function useCanvasFraming(deps: CanvasFramingDeps) {
  const canvasAreaEl = ref<HTMLElement | null>(null)
  const { width, height } = useElementSize(canvasAreaEl)
  const viewport = computed(() => ({ width: width.value, height: height.value }))
  /** What the Tool pill takes from the edge it docks to, kept while it is away. */
  const toolPillCover = ref<Insets>(NO_INSETS)

  /** Set once it is made below. */
  let expandedRoom: CanvasViewOptions['expanded'] = () => undefined
  const { zoom, scroll, placed, zoomIn, zoomOut, setZoom, resetZoom, panBy, carryBy, scrollBy, centreOn, bringIntoView, putBack, visibleCentre, keptView, canvasOnScreen, isAtFit, orientation, twistPhase, turnCanvas, pinchStep, endTwist, fit, showView, followPass } = useCanvasView(deps.currentProject, viewport, { keepTwist: deps.keepTwist, covered: () => toolPillCover.value, opening: deps.opening, expanded: () => expandedRoom?.(), expandedFrame: () => frameExpand.expandedFrame.value, expandedFitPitches: () => frameExpand.fitPitches(), expandedMostPitch: () => (frameExpand.phone.value ? MARGIN_PX.expanded.phone.mostPitch : undefined), expandedMiddle: () => frameExpand.middle.value, fitted: (pitch, at) => frameExpand.fitted(pitch, at) })
  const frameExpand = useFrameExpand({ currentProject: deps.currentProject, viewport, zoom, scroll, isAtFit, orientation, compact: deps.compact ?? ref(false), touch: deps.touch, phone: deps.phone, fit, showView, followPass })
  expandedRoom = () => (frameExpand.expanded.value ? frameExpand.room : undefined)

  const zoomPercent = computed(() => Math.round(zoom.value * 100))

  const stripZoomPercent = computed(() => (deps.currentProject() ? zoomPercent.value : undefined))

  function bindCanvasArea(el: unknown) {
    canvasAreaEl.value = el instanceof HTMLElement ? el : null
  }

  function areaOnScreen(): Region | undefined {
    const box = canvasAreaEl.value?.getBoundingClientRect()
    return box && box.width > 0 && box.height > 0 ? { x: box.left, y: box.top, width: box.width, height: box.height } : undefined
  }

  /** The CSS zoom the drawing area is drawn at: 1 in the editor, more in the Homepage's grown demo. */
  function areaZoom(): number {
    return cssZoomOf(canvasAreaEl.value)
  }

  /** `area` is the drawing area's size at the moment the pill was measured. */
  function onToolPillPlaced(rect: PillRect | undefined, area: Size, position: PillPosition) {
    if (rect) toolPillCover.value = pillInsets(rect, area, position)
  }

  return {
    bindCanvasArea,
    canvasViewport: viewport,
    zoom,
    scroll,
    viewPlaced: placed,
    zoomIn,
    zoomOut,
    setZoom,
    resetZoom,
    panBy,
    carryBy,
    scrollBy,
    centreOn,
    bringIntoView,
    /** Takes back a move `bringIntoView` made, unless the view was moved since. */
    putBack,
    areaOnScreen,
    areaZoom,
    visibleCentre,
    /** None while the view follows the fit. */
    keptView,
    canvasOnScreen,
    isAtFit,
    orientation,
    twistPhase,
    turnCanvas,
    pinchStep,
    endTwist,
    zoomPercent,
    stripZoomPercent,
    onToolPillPlaced,
    frameExpanded: frameExpand.expanded,
    expandedFrame: frameExpand.expandedFrame,
    expandedContent: frameExpand.content,
    toggleFrameExpand: frameExpand.toggle,
    collapseFrame: frameExpand.collapse,
    onExpandedMeasured: frameExpand.measured,
    onExpandedParts: frameExpand.measuredParts,
  }
}
