import { previewFeatureOn } from '../../services/previewFeatures'
import type { PreviewFeature } from '../../domain/previewFeatures'

/** Whether a preview feature shows on this page (ticket 1393, ADR 0111): decided once as a page starts, by its address
 * and what this device keeps, so a component asks it plainly. */
export function usePreviewFeature(feature: PreviewFeature): boolean {
  return previewFeatureOn(feature)
}
