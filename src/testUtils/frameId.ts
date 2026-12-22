import type { FrameId } from '../domain/grid'
import { frameIdOf, framesOf, type Layered } from '../domain/layerRecord'

/** So a test can name its first Frame without a Project in hand. */
export const FRAME_ID = 'test-frame' as FrameId

/** `FRAME_ID` for a Project without a Frame, to lay one under or to read nothing. */
export function frameIdIn(project: Layered): FrameId {
  const first = framesOf(project)[0]
  return first ? frameIdOf(first) : FRAME_ID
}
