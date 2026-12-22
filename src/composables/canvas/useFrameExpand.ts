import { computed, ref, watch, type Ref } from 'vue'
import type { FrameId } from '../../domain/grid'
import { firstFrameId, frameById } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { NO_INSETS, sameInsets, type Insets } from '../../domain/toolPill'
import type { Size } from '../../rendering/cellSize'
import { expandedSides, frameShapeAsSeen, phoneLayout, tabletLayout, tabletSheet, type ExpandedContent } from '../../rendering/expandedSheet'
import { expandedNumberPx, frameOutsetPx } from '../../rendering/rulerScale'
import { frameNumberBands } from '../../rendering/rulers'
import { MARGIN_PX } from '../../rendering/marginSizes'
import { cellSizePx } from '../../rendering/cellSize'
import { canvasWeave } from '../../domain/layerWeave'
import type { ShownView } from './useCanvasView'
import type { FlowDeps } from '../shell/flowDeps'

/** What Expand the Frame works the view through (`useCanvasView`). */
export interface FrameExpandDeps extends Pick<FlowDeps, 'currentProject'> {
  viewport: Ref<Size>
  zoom: Ref<number>
  scroll: Ref<{ x: number; y: number }>
  isAtFit: Ref<boolean>
  /** The Canvas's turn as shown. */
  orientation: Ref<number>
  /** Under bp-tablet: the smaller inset (MarginSheet card). */
  compact: Ref<boolean>
  /** Led by touch: a drawing area wide enough then takes a tablet's sheet (ticket 1277). */
  touch?: Ref<boolean>
  /** A touch device whose window is a phone's (ticket 1290): the Frame takes a phone's sheet, either way up. */
  phone?: Ref<boolean>
  fit: (options?: { glide?: boolean; afresh?: boolean }) => void
  showView: (view: ShownView & { atFit: boolean }) => void
}

/** Expand the Frame (MarginSheet card; tickets 1168, 1169, 1260): the Frame's rows fitted between the sheet's rails and
 * over Row progress, the view before it kept to go back to. Only Back to the Canvas and Escape leave it; no zoom, pan or
 * turn does. Not saved: another Project, a reload or the Frame removed ends it too, the last putting the view back. */
export function useFrameExpand(deps: FrameExpandDeps) {
  /** The Frame expanded, with the Project it is in (ticket 1220): another Project open is not, and the Frames beside it
   * stay as they were. */
  const expandedFor = ref<{ project: string; frame: FrameId }>()
  /** What the rails and Row progress take from the drawing area's sides, with the Tool pill's place (`chrome`) and
   * without it (`round`), as they last measured themselves. */
  const taken = ref({ chrome: NO_INSETS, round: NO_INSETS })
  /** The bead pitch on screen of the last expanded fit, in px: the numbers' size follows it and stays while zooming
   * (ticket 1194). */
  const fitPitch = ref(0)
  /** The zoom of the last expanded fit: a phone's view is zoomed in only past it, not merely moved (ticket 1290). */
  const fitZoom = ref(0)
  let before: (ShownView & { atFit: boolean; orientation: number }) | undefined

  /** The Frame expanded, none while none is. */
  const expandedFrame = computed<FrameId | undefined>(() => {
    const project = deps.currentProject()
    const held = expandedFor.value
    return project && held?.project === project.id && frameById(project, held.frame) ? held.frame : undefined
  })
  const expanded = computed(() => expandedFrame.value !== undefined)

  /** How a phone's sheet lies (ticket 1290), none on another or unexpanded. */
  const phone = computed(() => {
    const project = deps.currentProject()
    const frame = expandedFrame.value
    if (!project || !frame || !deps.phone?.value) return undefined
    const weave = canvasWeave(project)
    const cell = cellSizePx(weave.technique, weave.cell)
    const most = MARGIN_PX.expanded.phone.mostPitch / Math.max(cell.width, cell.height)
    const zoomed = !deps.isAtFit.value && deps.zoom.value > fitZoom.value
    return phoneLayout(frameShapeAsSeen(project, frame), deps.viewport.value, most, zoomed)
  })

  /** How a tablet's sheet lies (ticket 1277), none on another or unexpanded: decided here once, for the fit, the sheet
   * and the pill. */
  const tablet = computed(() => {
    const project = deps.currentProject()
    const frame = expandedFrame.value
    if (!project || !frame || deps.phone?.value || !tabletSheet(deps.viewport.value.width, deps.touch?.value ?? false)) return undefined
    return tabletLayout(frameShapeAsSeen(project, frame), deps.viewport.value)
  })

  /** What the expanded Frame lies in, while it is: the sheet is drawn and the view fitted from it. */
  const content = computed<ExpandedContent | undefined>(() => {
    const project = deps.currentProject()
    return expanded.value && project ? contentAt(project, expandedNumberPx(fitPitch.value)) : undefined
  })

  /** What the expanded Frame lies in with its numbers at a size. */
  function contentAt(project: Project, fontPx: number): ExpandedContent {
    return { compact: !!phone.value || deps.compact.value, tablet: tablet.value, phone: phone.value, ...taken.value, fontPx, numbers: frameNumberBands(project, fontPx, expandedFrame.value ?? firstFrameId(project)) }
  }

  /** The room taken from each side of the drawing area, past the Frame's beads, at a zoom and the bead pitch it makes:
   * the rails, Row progress, the Tool pill's place and the numbers, what a fit leaves clear. */
  function room(zoom: number, pitch: number): Insets {
    const { chrome, ...content } = contentAt(deps.currentProject()!, expandedNumberPx(pitch))
    const sides = expandedSides(content)
    const past = frameOutsetPx(zoom)
    return { top: chrome.top + sides.top + past, right: chrome.right + sides.right + past, bottom: chrome.bottom + sides.bottom + past, left: chrome.left + sides.left + past }
  }

  /** Expand the Frame whose sheet asked, or Back to the Canvas: whether it is now expanded. Pressed on another Frame's
   * sheet while one is expanded, it goes back first and that Frame is the one expanded. */
  function toggle(frame: FrameId = firstFrameId(deps.currentProject())): boolean {
    const project = deps.currentProject()
    if (expandedFrame.value === frame) {
      collapse()
      return false
    }
    if (!project || !frameById(project, frame)) return false
    // Another Frame's expand takes the view over from the one before it, which kept the Canvas's own to go back to.
    before ??= { zoom: deps.zoom.value, scroll: { ...deps.scroll.value }, atFit: deps.isAtFit.value, orientation: deps.orientation.value }
    expandedFor.value = { project: project.id, frame }
    deps.fit({ glide: true, afresh: true })
    return true
  }

  /** Back to the Canvas, the view as it was before the press; Escape's, when nothing else took it. Whether it was
   * expanded. */
  function collapse(): boolean {
    if (!expanded.value) return false
    goBack()
    return true
  }

  /** Leaves the expanded Frame for the view kept before it, or for a fit where the Canvas was turned meanwhile, which
   * leaves that view looking elsewhere. */
  function goBack(): void {
    expandedFor.value = undefined
    if (before?.orientation === deps.orientation.value) deps.showView(before)
    else if (before) deps.fit({ glide: true })
    before = undefined
  }

  /** The rails measured themselves: a fit that follows them fits the room they leave. */
  function measured(chrome: Insets, round: Insets): void {
    const now = taken.value
    if (!sameInsets(now.chrome, chrome) || !sameInsets(now.round, round)) taken.value = { chrome, round }
  }

  const roomKey = () => (expanded.value ? JSON.stringify(content.value) : '')
  watch(roomKey, (key) => {
    if (key && deps.isAtFit.value) deps.fit({ glide: true })
  })
  // A window resized or an iPad turned fits again, the view moved by hand or not.
  watch(deps.viewport, () => {
    if (expanded.value && !deps.isAtFit.value) deps.fit()
  })
  // Removing the Frame goes back; another Project opens unexpanded, at its own fit.
  watch(
    () => deps.currentProject()?.id,
    () => {
      expandedFor.value = undefined
      before = undefined
    },
  )
  watch(
    () => !expandedFor.value || !!frameById(deps.currentProject(), expandedFor.value.frame),
    (present) => {
      if (!present && expandedFor.value !== undefined) goBack()
    },
  )

  /** The expanded fit worked out its bead pitch: the numbers grow to it. */
  function fitted(pitch: number, zoom: number): void {
    fitPitch.value = pitch
    fitZoom.value = zoom
  }

  return { expanded, expandedFrame, tablet, phone, content, room, toggle, collapse, measured, fitted }
}
