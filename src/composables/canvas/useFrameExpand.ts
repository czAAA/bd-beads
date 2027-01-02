import { computed, ref, watch, type Ref } from 'vue'
import type { FrameId } from '../../domain/grid'
import { firstFrameId, frameById } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import { rowProgressOf } from '../../domain/rowProgress'
import { NO_INSETS, sameInsets, type Insets } from '../../domain/toolPill'
import type { Size } from '../../rendering/cellSize'
import { addedInsets, cornerBeside, expandedForm, expandedRound, expandedSides, expandedWindow, frameShapeAsSeen, NO_PARTS, phoneLayout, type ExpandedContent, type ExpandedParts } from '../../rendering/expandedSheet'
import { expandedNumberPx, frameOutsetPx } from '../../rendering/rulerScale'
import { needleScaleAt } from '../../rendering/needle'
import { frameNumberBands } from '../../rendering/rulers'
import { MARGIN_PX } from '../../rendering/marginSizes'
import { cellSizePx } from '../../rendering/cellSize'
import { canvasWeave } from '../../domain/layerWeave'
import type { ShownView } from './useCanvasView'
import type { FlowDeps } from '../shell/flowDeps'

export interface FrameExpandDeps extends Pick<FlowDeps, 'currentProject'> {
  viewport: Ref<Size>
  zoom: Ref<number>
  scroll: Ref<{ x: number; y: number }>
  isAtFit: Ref<boolean>
  orientation: Ref<number>
  /** Under bp-tablet. */
  compact: Ref<boolean>
  touch?: Ref<boolean>
  /** A touch device whose window is a phone's, either way up. */
  phone?: Ref<boolean>
  fit: (options?: { glide?: boolean; afresh?: boolean }) => void
  showView: (view: ShownView & { atFit: boolean }) => void
  followPass: () => void
}

/** Only Back to the Canvas and Escape leave it; no zoom, pan or turn does. Not saved: another Project, a reload or
 * the Frame removed ends it too, the last putting the view back. */
export function useFrameExpand(deps: FrameExpandDeps) {
  /** With the Project it is in: another Project open is not expanded. */
  const expandedFor = ref<{ project: string; frame: FrameId }>()
  /** The expanded sheet's fixed parts, as they last measured themselves. */
  const parts = ref<ExpandedParts>(NO_PARTS)
  /** A phone's sheet measures what it takes from each side itself. */
  const taken = ref({ chrome: NO_INSETS, round: NO_INSETS })
  /** On screen, in px: the numbers' size follows the last expanded fit and stays while zooming. */
  const fitPitch = ref(0)
  /** A phone's view counts as zoomed in only past the last fit's zoom, not when merely moved. */
  const fitZoom = ref(1)
  let before: (ShownView & { atFit: boolean; orientation: number }) | undefined

  const expandedFrame = computed<FrameId | undefined>(() => {
    const project = deps.currentProject()
    const held = expandedFor.value
    return project && held?.project === project.id && frameById(project, held.frame) ? held.frame : undefined
  })
  const expanded = computed(() => expandedFrame.value !== undefined)

  const phone = computed(() => {
    const project = deps.currentProject()
    const frame = expandedFrame.value
    if (!project || !frame || !deps.phone?.value) return undefined
    const weave = canvasWeave(project)
    const cell = cellSizePx(weave.technique, weave.cell)
    const pitch = Math.max(cell.width, cell.height)
    const { least, reading } = MARGIN_PX.expanded.fit.touch
    const zooms = { most: MARGIN_PX.expanded.phone.mostPitch / pitch, least: least / pitch, reading: reading / pitch }
    const zoomed = !deps.isAtFit.value && deps.zoom.value > fitZoom.value
    return phoneLayout(frameShapeAsSeen(project, frame), deps.viewport.value, zooms, zoomed)
  })

  /** Decided here once, for the fit, the sheet and the pill. */
  const form = computed(() => {
    const project = deps.currentProject()
    const frame = expandedFrame.value
    if (!project || !frame || deps.phone?.value) return undefined
    const weave = canvasWeave(project)
    const cell = cellSizePx(weave.technique, weave.cell)
    const sidesAt = (zoom: number) => {
      const pitch = zoom * Math.max(cell.width, cell.height)
      const numbers = frameNumberBands(project, expandedNumberPx(pitch), frame, needleScaleFor(pitch))
      return sidesPast(zoom, { compact: deps.compact.value, numbers })
    }
    return expandedForm(frameShapeAsSeen(project, frame), deps.viewport.value, parts.value, sidesAt)
  })

  /** In px across the drawing area: where the expanded Frame stands side to side while its room lets it. A phone's
   * stands in the middle of its room. */
  const middle = computed(() => (form.value ? deps.viewport.value.width / 2 : undefined))

  /** A phone is led by touch. */
  const fitPitches = () => MARGIN_PX.expanded.fit[deps.phone?.value || deps.touch?.value ? 'touch' : 'mouse']

  const tablet = computed(() => !!deps.touch?.value && !deps.phone?.value)
  /** On a tablet it follows the bead, its room with it. */
  const needleScaleFor = (pitch: number) => (tablet.value ? needleScaleAt(pitch) : 1)

  const content = computed<ExpandedContent | undefined>(() => {
    const project = deps.currentProject()
    if (!expanded.value || !project) return undefined
    // The fit's own while the view glides to it, so the glide asks for no other fit.
    const pitch = deps.isAtFit.value ? fitPitch.value : (fitPitch.value * deps.zoom.value) / fitZoom.value
    return contentAt(project, expandedNumberPx(fitPitch.value), needleScaleFor(pitch))
  })

  function contentAt(project: Project, fontPx: number, needleScale: number): ExpandedContent {
    const compact = !!phone.value || deps.compact.value
    const numbers = frameNumberBands(project, fontPx, expandedFrame.value ?? firstFrameId(project), needleScale)
    const shared = { compact, form: form.value, phone: phone.value, numbers, fontPx }
    if (!form.value) return { ...shared, ...taken.value }
    const chrome = expandedWindow(form.value, parts.value, expandedSides({ compact, numbers }))
    return { ...shared, corners: tablet.value, corner: cornerBeside(form.value, parts.value), chrome, round: expandedRound(form.value, parts.value) }
  }

  /** Taken from each side of the drawing area, past the Frame's beads: the top line or a tablet's controls, Row
   * progress, the numbers and the room kept for the Tool pill and Beads needed. */
  function room(zoom: number, pitch: number): Insets {
    const { chrome, ...content } = contentAt(deps.currentProject()!, expandedNumberPx(pitch), needleScaleFor(pitch))
    return addedInsets(chrome, sidesPast(zoom, content))
  }

  function sidesPast(zoom: number, content: Pick<ExpandedContent, 'compact' | 'numbers'>): Insets {
    const past = frameOutsetPx(zoom)
    return addedInsets(expandedSides(content), { top: past, right: past, bottom: past, left: past })
  }

  /** Returns whether it is now expanded. Pressed on another Frame's sheet while one is expanded, it goes back first
   * and that Frame is the one expanded. */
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

  function collapse(): boolean {
    if (!expanded.value) return false
    goBack()
    return true
  }

  /** To the view kept before it, or to a fit where the Canvas was turned meanwhile, which leaves that view looking
   * elsewhere. */
  function goBack(): void {
    expandedFor.value = undefined
    if (before?.orientation === deps.orientation.value) deps.showView(before)
    else if (before) deps.fit({ glide: true })
    before = undefined
  }

  function measured(chrome: Insets, round: Insets): void {
    const now = taken.value
    if (!sameInsets(now.chrome, chrome) || !sameInsets(now.round, round)) taken.value = { chrome, round }
  }

  function measuredParts(now: ExpandedParts): void {
    if (JSON.stringify(parts.value) !== JSON.stringify(now)) parts.value = now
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

  watch(
    () => {
      const project = deps.currentProject()
      const frame = expandedFrame.value
      return [frame, project && frame && rowProgressOf(project, frame)] as const
    },
    ([frame, pass], [was, before]) => {
      if (frame && frame === was && pass !== before) deps.followPass()
    },
    { flush: 'post' },
  )

  function fitted(pitch: number, zoom: number): void {
    fitPitch.value = pitch
    fitZoom.value = zoom
  }

  return { expanded, expandedFrame, form, middle, phone, content, room, fitPitches, toggle, collapse, measured, measuredParts, fitted }
}
