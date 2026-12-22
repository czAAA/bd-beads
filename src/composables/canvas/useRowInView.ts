import { lastEditedFrameId } from '../../domain/layerRecord'
import type { FrameRef } from '../../domain/grid'
import { watch, type Ref } from 'vue'
import { currentPassRegion } from '../../rendering/passRegion'
import type { Region, SurfaceView } from '../../rendering/surfaceView'
import type { FlowDeps } from '../shell/flowDeps'

export interface RowInViewDeps extends Pick<FlowDeps, 'currentProject'> {
  bringIntoView: (locate: (surface: SurfaceView) => Region | undefined, how: { jump: boolean; frame: FrameRef }) => void
  placed: Readonly<Ref<boolean>>
  isAtFit: Readonly<Ref<boolean>>
}

/** Opening a Project, a reload among them, jumps to the Last edited Frame's current pass once the view is placed,
 * unless an opening address set the view. A Row progress press moves no view. */
export function useRowInView(deps: RowInViewDeps) {
  watch(
    [() => deps.currentProject()?.id, deps.placed],
    ([, placed]) => {
      const project = deps.currentProject()
      if (!project || !placed || !deps.isAtFit.value) return
      const frame = lastEditedFrameId(project)
      deps.bringIntoView((surface) => currentPassRegion(project, surface, frame), { jump: true, frame })
    },
    { flush: 'post' },
  )
}
