import { shallowRef, watch, type ShallowRef } from 'vue'
import { frameOf, lastEditedFrameId } from '../../domain/layerRecord'
import { moveToRow, resetRowProgress, rowProgressPosition, rowProgressStarted } from '../../domain/rowProgress'
import type { FrameRef } from '../../domain/grid'
import type { Project } from '../../domain/project'
import { rowProgressAnnouncement } from '../../i18n/rowProgressWords'
import type { FlowDeps } from '../shell/flowDeps'

export interface RowOpsDeps extends Pick<FlowDeps, 'currentProject' | 'messages' | 'showToast' | 'dialogs'> {
  replaceProject: (project: Project) => void
  announce?: (text: string) => void
  /** False on the Homepage's cuff, which draws no needle. */
  saysStart?: false
}

/** What the Pattern's motion plays from. Opening a Project, Undo, Redo and Reset progress move the pointer too, and
 * play nothing. */
export interface RowPress {
  /** Tells this press from the one before. */
  id: number
  frame: FrameRef
  done: boolean
  from: number
  to: number
  patternDone: boolean
}

/** Not grid edits, so no undo step and no dependency on history. Deps are lazy. */
export function useRowOps(deps: RowOpsDeps) {
  const rowPress: ShallowRef<RowPress | undefined> = shallowRef()
  let presses = 0

  function stopRowMotion() {
    rowPress.value = undefined
  }
  // Remove Frame and leaving the Project stop it too, however they come about.
  watch([() => deps.currentProject()?.id, () => frameOf(deps.currentProject()) !== undefined], stopRowMotion)

  /** The one whose strip the control is on, else the Last edited Frame, which the Progress bar and the keys are of. */
  const named = (given: FrameRef | undefined): FrameRef => given ?? lastEditedFrameId(deps.currentProject())

  /** `pressed` for Row done or Row not done, not the Homepage cuff's jump. The row reached is said aloud; the view
   * stays where it is. */
  function moveTo(pass: (from: number) => number, pressed: boolean, frame: FrameRef) {
    const project = deps.currentProject()
    if (!project) return
    const { current: from, total } = rowProgressPosition(project, frame)
    const moved = moveToRow(project, pass(from), frame)
    const to = rowProgressPosition(moved, frame).current
    if (to === from) return
    // Said before the write, so the surface that redraws for it already knows the press. A jump plays nothing.
    if (pressed) rowPress.value = { id: ++presses, frame, done: to > from, from, to, patternDone: to === total }
    else stopRowMotion()
    deps.replaceProject(moved)
    deps.announce?.(rowProgressAnnouncement(deps.messages().rowProgress, moved, frame, deps.saysStart))
  }

  function onMoveRow(delta: number, frame?: FrameRef) {
    moveTo((from) => from + delta, true, named(frame))
  }

  /** Zero-based, playing nothing: the Homepage cuff's loop going back to the start. */
  function jumpToRow(pass: number, frame?: FrameRef) {
    moveTo(() => pass, false, named(frame))
  }

  /** Clearing every finished row is not an undo step, so it asks first. */
  const resetProgressConfirmOpen = deps.dialogs.flag('reset-progress')

  let resetting: FrameRef | undefined

  function onResetProgress(given?: FrameRef) {
    const project = deps.currentProject()
    const frame = named(given)
    if (!project || !rowProgressStarted(project, frame)) return
    resetting = frame
    resetProgressConfirmOpen.value = true
  }

  function onCancelResetProgress() {
    resetProgressConfirmOpen.value = false
    resetting = undefined
  }

  function onConfirmResetProgress() {
    resetProgressConfirmOpen.value = false
    const project = deps.currentProject()
    stopRowMotion()
    const frame = resetting ?? named(undefined)
    resetting = undefined
    if (project) deps.replaceProject(resetRowProgress(project, frame))
  }

  /** One toast, replaced, not stacked. */
  function tellMarkedDone() {
    deps.showToast('marked-done', deps.messages().rowProgress.markedDoneToast, 'info')
  }

  return { rowPress, stopRowMotion, tellMarkedDone, onMoveRow, jumpToRow, resetProgressConfirmOpen, onResetProgress, onCancelResetProgress, onConfirmResetProgress }
}
