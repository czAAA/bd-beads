import { turnCanvasTo, turnTableTo } from '../../domain/rotate'
import { turnedOrientation } from '../../domain/canvasOrientation'
import { orientationOf } from '../../domain/layerRecord'
import type { Project } from '../../domain/project'
import type { TablePoint } from '../../domain/table'
import type { FlowDeps } from '../shell/flowDeps'

export interface RotateCanvasFlowDeps extends Pick<FlowDeps, 'currentProject' | 'messages'> {
  replaceProject: (project: Project) => void
  announce: (message: string) => void
  /** Turns the view about the drawing area's middle; returns how far the Canvas's origin moved on the table, in its
   * bead widths. Left out, the Canvas turns about its origin. */
  turnView?: (orientation: number) => TablePoint
}

/** A view setting, saved with the Project but no Edit: no Undo step, no lock rule (ADR 0052). */
export function useRotateCanvasFlow(deps: RotateCanvasFlowDeps) {
  function onRotateCanvas(): void {
    const project = deps.currentProject()
    if (!project) {
      return
    }
    const to = turnedOrientation(orientationOf(project), 90)
    deps.replaceProject(turnCanvasTo(project, to, deps.turnView?.(to)))
    deps.announce(deps.messages().canvas.announceCanvasRotated)
  }

  /** A gesture the person watched as it went, so nothing is announced. */
  function onTwistTable(angle: number): void {
    const project = deps.currentProject()
    if (project) {
      deps.replaceProject(turnTableTo(project, angle))
    }
  }

  return { onRotateCanvas, onTwistTable }
}
