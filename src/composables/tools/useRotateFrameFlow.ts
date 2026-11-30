import { ref } from 'vue'
import { frameMetOnTurn, rotateFrame } from '../../domain/rotate'
import type { Project } from '../../domain/project'
import type { Translations } from '../../i18n/translations'
import type { EditFn } from '../project/useEdit'
import { frameById, firstFrameId, framesOf } from '../../domain/layerRecord'
import type { FrameRef } from '../../domain/grid'
import { fillBlanks } from '../../domain/fillBlanks'
import { frameLabel } from '../../i18n/frameLabel'
import type { MessageTone } from '../ui/useToasts'

/** What Rotate Frame needs from the app shell: the Edit path, the open Project, the announcer and its words. */
export interface RotateFrameFlowDeps {
  edit: EditFn
  currentProject: () => Project | undefined
  announce: (message: string) => void
  messages: () => Translations
  /** Tells the person a turn was refused (spec 1234). */
  showToast: (id: string, text: string, tone?: MessageTone) => void
}

/** Rotate Frame (tickets 471, 0647, 0667, 1016, 1292, ADR 0052, 0079): the Frame a quarter turn on at once, one Edit,
 * its Row progress as it is. Each turn is counted before its Edit, so the surface shows it turning. */
export function useRotateFrameFlow(deps: RotateFrameFlowDeps) {
  /** How many times Rotate Frame has turned the Frame: what the Frame is seen turning by, never an Undo. */
  const frameTurns = ref(0)
  /** The Frame the last press turned (ticket 1220): only that Frame is seen turning. */
  const frameTurned = ref<FrameRef>()
  /** A refused turn says which Frame it would meet (spec 1234): the same Message a move or resize into a margin gets. */
  function tellMet(project: Project, frame: FrameRef): void {
    const met = frameMetOnTurn(project, frame)
    if (!met) return
    const t = deps.messages()
    const frames = framesOf(project)
    const at = frames.findIndex((each) => each.id === met)
    deps.showToast('frame-meets', fillBlanks(t.frame.meetsFrame, { name: at < 0 ? '' : frameLabel(t, frames[at]!, at) }), 'warning')
  }

  /** Rotate Frame on the Frame named (ticket 1218), the first where none is named (the Frame panel's). Nothing
   * turns where the turn would bring it into another Frame's margin. */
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
