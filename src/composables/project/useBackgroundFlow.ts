import type { Layer } from '../../domain/grid'
import { backgroundOf, withBackground, withStartBackground } from '../../domain/layerRecord'
import { touch, type Background, type Project } from '../../domain/project'
import type { FlowDeps } from '../shell/flowDeps'

export interface BackgroundFlowDeps extends Pick<FlowDeps, 'currentProject'> {
  replaceProject: (project: Project) => void
  remember: (background: Background) => void
  /** The device's last pick, which a layer saved without a Background shows. */
  start: () => Background
}

/** A view saved with the Project, like the Canvas's orientation, so no Edit, no Undo step and no Row progress lock. */
export function useBackgroundFlow(deps: BackgroundFlowDeps) {
  function setBackground(layer: Layer, background: Background): void {
    const open = deps.currentProject()
    if (!open) return
    // A layer saved without one shows the device's pick, which this pick moves: it keeps what it showed.
    const project = withStartBackground(open, deps.start())
    deps.remember(background)
    if (project === open && backgroundOf(project, layer) === background) return
    deps.replaceProject(touch(withBackground(project, layer, background), {}))
  }

  return { setBackground }
}
