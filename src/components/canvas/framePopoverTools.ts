import type { controlAction } from '../../composables/shell/controlRegistry'
import type { BandToolId } from '../../rendering/marginBand'

export interface FrameToolItem {
  id: BandToolId
  action: ReturnType<typeof controlAction>
  run: () => void
  checked?: boolean
  /** On the expanded sheet, its tools standing in sight: the band's test id, a name in place of the action's, and
   * whether what it opens is open. */
  testid?: string
  label?: string
  selected?: boolean
  popup?: boolean
}
