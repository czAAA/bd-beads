import { tableTurnOf } from '../../domain/table'
import type { FlowDeps } from '../shell/flowDeps'

export interface FitFlowDeps extends Pick<FlowDeps, 'currentProject'> {
  /** A view setting: no Undo step. */
  turnTableBack: () => void
  fitView: (how: { afresh: boolean }) => void
  /** The expanded Frame fills the room and its own turn is the Frame's alone: Fit then only refits it. */
  frameExpanded: () => boolean
}

export function useFitFlow(deps: FitFlowDeps) {
  function onFit(): void {
    const project = deps.currentProject()
    if (project && !deps.frameExpanded() && tableTurnOf(project) !== 0) deps.turnTableBack()
    // An expanded Frame goes back to how it opened, on its current pass.
    deps.fitView({ afresh: true })
  }

  return { onFit }
}
