import { computed, ref } from 'vue'
import type { Rect } from '../../domain/canvas'
import type { FrameEdge } from '../../domain/frame'
import type { FrameId, GridPosition } from '../../domain/grid'
import { fittedCanvasArea, isMirrorOn, MIRROR_OFF, mirrorFitOf, mirrorGrowthOf, mirrorSettingOf, placeFrame, placeRect, shapeAxesOf, withMirror, withMirrorPlace, type FitAnchor, type MirrorPlace, type MirrorSetting } from '../../domain/mirror'
import type { Project } from '../../domain/project'
import { movedSelection, selectionFrame, selectionWithEdges, type Selection } from '../../domain/selection'
import type { FramePress } from '../../rendering/frameHandles'
import type { EditFn } from '../project/useEdit'
import { mirrorGrownMessage } from './mirrorGrownMessage'
import type { FlowDeps } from '../shell/flowDeps'

/** A bar setting is not an Undo step, so it goes to `replaceProject` (ADR 0036's "outside Edit"); making, moving,
 * resizing and closing the Mirror go through `edit`, and so does a bar setting that grows the Canvas Area. */
export interface MirrorFlowDeps extends Pick<FlowDeps, 'currentProject' | 'messages' | 'locale' | 'showToast'> {
  replaceProject: (project: Project) => void
  edit: EditFn
}

export function useMirrorFlow(deps: MirrorFlowDeps) {
  const saved = computed<MirrorSetting>(() => {
    const project = deps.currentProject()
    return project ? mirrorSettingOf(project) : MIRROR_OFF
  })
  /** `useSelectModesFlow` enters and leaves Mirror mode with the tool. */
  const marking = ref(false)
  /** The Canvas Area as its handles drag it, before the release saves it. */
  const draft = ref<Rect>()
  let adjust: { kind: 'resize'; edges: FrameEdge[]; start: Selection } | { kind: 'move'; origin: GridPosition; start: Selection } | undefined
  /** What the hand asks of the Area while it is dragged, before it sticks to a Fitting size. */
  let asked: { area: Rect; from: FitAnchor } | undefined

  const setting = computed<MirrorSetting>(() => (draft.value ? { ...saved.value, place: { layer: 'canvas', area: draft.value } } : saved.value))
  const on = computed(() => isMirrorOn(setting.value))
  const onFrame = computed(() => setting.value.place?.layer === 'frame')
  function onFrameOf(frame: FrameId): boolean {
    const project = deps.currentProject()
    const place = setting.value.place
    return !!project && place?.layer === 'frame' && placeFrame(project, place) === frame
  }
  /** In its layer's own positions. */
  const rect = computed(() => {
    const project = deps.currentProject()
    const place = setting.value.place
    return project && place ? placeRect(project, place) : undefined
  })
  /** Only the counts and Folds peyote's and brick's half-bead shift has an exact image for; every one on loom. */
  const fit = computed(() => {
    const project = deps.currentProject()
    return project ? mirrorFitOf(project, setting.value) : undefined
  })
  /** A Custom frame's own Axes while the whole Frame is the Mirror (ADR 0082): fixed, the bar notes them. */
  const shape = computed(() => {
    const project = deps.currentProject()
    const place = setting.value.place
    return project && place?.layer === 'frame' ? shapeAxesOf(project, placeFrame(project, place)) : undefined
  })
  /** For the Select tool's handles in Mirror mode; none for the whole Frame. */
  const areaSelection = computed<Selection | undefined>(() => {
    const place = setting.value.place
    return place?.layer === 'canvas' ? { top: place.area.row, left: place.area.column, rows: place.area.rows, columns: place.area.columns, layer: 'canvas' } : undefined
  })

  /** No Undo step, but where a Canvas Area does not fit the setting: the Area then grows to the nearest Fitting
   * size, one Undo step for the setting and the size together. */
  function update(next: MirrorSetting) {
    const project = deps.currentProject()
    if (!project) return
    const growth = mirrorGrowthOf(project, next)
    if (!growth) {
      deps.replaceProject(withMirror(project, next))
      return
    }
    const outcome = deps.edit('exempt', (current) => withMirrorPlace(withMirror(current, next), { layer: 'canvas', area: growth.area }))
    if (outcome.kind === 'applied') deps.showToast('mirror-grown', mirrorGrownMessage(deps.messages(), deps.locale(), next, growth), 'info')
  }

  function place(to: MirrorPlace) {
    deps.edit('exempt', (current) => withMirrorPlace(current, to))
  }

  /** Takes the nearest Fitting size, grown right and down but on the edges `from` keeps, one Undo step; an Area that
   * ended bigger than asked says so in a Message. */
  function makeFrom(area: Rect, from: FitAnchor = {}) {
    const project = deps.currentProject()
    if (!project) return
    const growth = fittedCanvasArea(project, area, from)
    const outcome = deps.edit('exempt', (current) => withMirrorPlace(current, { layer: 'canvas', area: growth.area }))
    if (outcome.kind === 'applied' && Object.keys(growth.grewFor).length > 0) deps.showToast('mirror-grown', mirrorGrownMessage(deps.messages(), deps.locale(), saved.value, growth), 'info')
  }

  function placeWholeFrame(frame: FrameId) {
    if (!deps.currentProject()) return
    place({ layer: 'frame', frame })
  }

  /** The Mode, Axes and counts are kept for the next Mirror; one Undo step. */
  function close() {
    if (saved.value.place) deps.edit('exempt', (current) => withMirrorPlace(current, undefined))
  }

  function pressArea(target: FramePress, cell: GridPosition) {
    const start = areaSelection.value
    if (!start) return
    if (target.kind === 'handle') adjust = { kind: 'resize', edges: target.edges, start }
    else if (target.kind === 'inside') adjust = { kind: 'move', origin: cell, start }
  }

  /** At the nearest Fitting size, the edge opposite a dragged handle kept. */
  function dragArea(cell: GridPosition) {
    const project = deps.currentProject()
    if (!adjust || !project) return
    const moved = adjust.kind === 'resize' ? selectionWithEdges(adjust.start, adjust.edges, cell) : movedSelection(adjust.start, cell.row - adjust.origin.row, cell.column - adjust.origin.column)
    asked = { area: selectionFrame(moved), from: adjust.kind === 'resize' ? keptEdges(adjust.edges) : {} }
    draft.value = fittedCanvasArea(project, asked.area, asked.from).area
  }

  /** One Undo step, as a drag of the grip is. */
  function moveAreaBy(rows: number, columns: number) {
    const start = areaSelection.value
    if (start) makeFrom(selectionFrame(movedSelection(start, rows, columns)))
  }

  /** One Undo step, with the Message if the Area stuck bigger than the hand asked; nothing when it did not change. */
  function releaseArea() {
    const area = draft.value
    const ask = asked
    adjust = undefined
    asked = undefined
    draft.value = undefined
    const before = saved.value.place
    if (!area || !ask || (before?.layer === 'canvas' && ['row', 'column', 'rows', 'columns'].every((key) => before.area[key as keyof Rect] === area[key as keyof Rect]))) return
    makeFrom(ask.area, ask.from)
  }

  /** A press whose hold opened the Radial toolbox: the Area is as it was, nothing recorded. */
  function dropArea() {
    adjust = undefined
    asked = undefined
    draft.value = undefined
  }

  return {
    setting,
    on,
    onFrame,
    onFrameOf,
    rect,
    fit,
    shape,
    marking,
    areaSelection,
    adjusting: computed(() => draft.value !== undefined),
    holding: () => adjust !== undefined,
    update,
    makeFrom,
    placeWholeFrame,
    close,
    pressArea,
    dragArea,
    releaseArea,
    dropArea,
    moveAreaBy,
  }
}

export type MirrorFlow = ReturnType<typeof useMirrorFlow>

/** The edge opposite each dragged one stays where it is as the Area grows to fit. */
function keptEdges(edges: readonly FrameEdge[]): FitAnchor {
  const kept = (first: FrameEdge, last: FrameEdge) => (edges.includes(first) ? 'last' : edges.includes(last) ? 'first' : undefined)
  const leftRight = kept('left', 'right')
  const topBottom = kept('top', 'bottom')
  return { ...(leftRight ? { leftRight } : {}), ...(topBottom ? { topBottom } : {}) }
}
