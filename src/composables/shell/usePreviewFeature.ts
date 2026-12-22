import { previewFeatureOn } from '../../services/previewFeatures'
import type { PreviewFeature } from '../../domain/previewFeatures'

/** Decided once as a page starts, by its address and what this device keeps (ADR 0111). */
export function usePreviewFeature(feature: PreviewFeature): boolean {
  return previewFeatureOn(feature)
}
