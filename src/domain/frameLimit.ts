import { framesOf, type Layered } from './layerRecord'

/** To be raised after an iPad measurement. The renderer's kept draft images follow it. */
export const MAX_FRAMES = 4

export function framesFull(project: Layered | undefined): boolean {
  return !!project && framesOf(project).length >= MAX_FRAMES
}
