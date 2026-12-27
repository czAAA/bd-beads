import { computed, shallowRef, watch } from 'vue'
import type { FrameRef } from '../../domain/grid'
import { rowMarksOn } from '../../domain/layerRecord'
import { pickUpOf } from '../../domain/pickUp'
import type { Project } from '../../domain/project'
import { rowProgressOn } from '../../domain/rowProgress'
import { threadPathOf, type ThreadPath } from '../../domain/threadPath'
import type { FlowDeps } from '../shell/flowDeps'

export interface ShownThread {
  frame: FrameRef
  path: ThreadPath
}

/** The thread shown through a Frame's current row, on one Frame at a time. Not saved and no Undo step:
 * any change of that row takes it away, and nothing about it changes a Project. */
export function useRowThread(deps: Pick<FlowDeps, 'currentProject'>) {
  const held = shallowRef<ShownThread & { row: string }>()

  /** What the thread was shown for: another row, another bead in it or its marks hidden is another. */
  function rowOf(project: Project | undefined, frame: FrameRef): (ShownThread & { row: string }) | undefined {
    if (!project || !rowMarksOn(project, frame) || !rowProgressOn(project, frame)) return undefined
    const path = threadPathOf(project, frame)
    return path && { frame, path, row: JSON.stringify([project.id, pickUpOf(project, frame), path]) }
  }

  const shown = computed<ShownThread | undefined>(() => {
    const now = held.value
    return now && rowOf(deps.currentProject(), now.frame)?.row === now.row ? now : undefined
  })
  // Gone for good: the row coming back as it was doesn't bring it back.
  watch(shown, (thread) => {
    if (!thread) held.value = undefined
  }, { flush: 'sync' })

  /** Whether there was one. */
  function clear(): boolean {
    const was = shown.value !== undefined
    held.value = undefined
    return was
  }

  /** The needle's press, and the button's in its place. */
  function toggle(frame: FrameRef): void {
    if (shown.value?.frame === frame) clear()
    else held.value = rowOf(deps.currentProject(), frame)
  }

  return { shown, toggle, clear }
}
