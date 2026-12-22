import type { controlAction } from '../../composables/shell/controlRegistry'
import type { BandToolId } from '../../rendering/marginBand'

export interface FrameToolItem {
  id: BandToolId
  action: ReturnType<typeof controlAction>
  run: () => void
  checked?: boolean
}
