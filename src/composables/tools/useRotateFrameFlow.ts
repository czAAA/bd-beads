import { ref } from 'vue'
import { frameMetOnTurn, rotateFrame } from '../../domain/rotate'
import type { Project } from '../../domain/project'
import type { EditFn } from '../project/useEdit'
import { frameById, firstFrameId, framesOf } from '../../domain/layerRecord'
import type { FrameRef } from '../../domain/grid'
import { fillBlanks } from '../../domain/fillBlanks'
import { frameLabel } from '../../i18n/frameLabel'
import type { FlowDeps } from '../shell/flowDeps'

export interface RotateFrameFlowDeps extends Pick<FlowDeps, 'currentProject' | 'messages' | 'showToast'> {
  edit: EditFn
  announce: (message: string) => void
}

/** One Edit, its Row progress as it is. Each turn is counted before its Edit, so the surface shows it turning. */
export function useRotateFrameFlow(deps: RotateFrameFlowDeps) {
  /** What the Frame is seen turning by, never an Undo. */
  const frameTurns = ref(0)
  /** Only the Frame the last press turned is seen turning. */
  const frameTurned = ref<FrameRef>()
  function tellMet(project: Project, frame: FrameRef): void {
    const met = frameMetOnTurn(project, frame)
    if (!met) return
    const t = deps.messages()
    const frames = framesOf(project)
    const at = frames.findIndex((each) => each.id === met)
    deps.showToast('frame-meets', fillBlanks(t.frame.meetsFrame, { name: at < 0 ? '' : frameLabel(t, frames[at]!, at) }), 'warning')
  }

  /** The first Frame where none is named. Nothing turns where the turn would bring it into another Frame's margin. */
  function onRotateFrame(given?: FrameRef): void {
    const project = deps.currentProject()
    const frame = given ?? firstFrameId(project)
    if (!project || !frameById(project, frame)) {
      return
    }
    if (!rotateFrame(project, frame)) {
      tellMet(project, frame)
      return
    }
    frameTurned.value = frame
    frameTurns.value += 1
    deps.edit('exempt', (current) => rotateFrame(current, frame) ?? current)
    deps.announce(deps.messages().frame.announceFrameRotated)
  }

  return { onRotateFrame, frameTurns, frameTurned }
}
