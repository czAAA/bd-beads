// Each is on where the team tries things and off on openbeads.com, where `?preview=<feature>` turns it on for one
// device. dev and production are one build, so the address decides, never a build flag (ADR 0111).

export type PreviewFeature = 'academy'

/** `launched` is on for everyone, everywhere. */
const PREVIEW_FEATURES: Record<PreviewFeature, 'preview' | 'launched'> = {
  academy: 'preview',
}

/** Every feature this device turned on, off again. */
const PREVIEW_OFF = 'off'

const isPreviewFeature = (value: string): value is PreviewFeature => Object.hasOwn(PREVIEW_FEATURES, value)

/** Dev, a local build or dev server, the tailnet. Anywhere else (openbeads.com, a fork's own host) shows only what
 * is launched. */
export function previewHost(hostname: string): boolean {
  return hostname === 'dev.openbeads.com' || hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.ts.net')
}

/** An unknown name is dropped. */
export function parsePreviews(raw: string): PreviewFeature[] {
  return raw.split(',').filter(isPreviewFeature)
}

/** Null: none is nothing to keep. */
export function writePreviews(features: readonly PreviewFeature[]): string | null {
  return features.length ? features.join(',') : null
}

/** `?preview=<feature>` adds it, `?preview=off` drops them all, anything else changes nothing. */
export function previewsAsked(kept: readonly PreviewFeature[], search: string): readonly PreviewFeature[] {
  const asked = new URLSearchParams(search).get('preview')
  if (asked === PREVIEW_OFF) return []
  if (asked === null || !isPreviewFeature(asked) || kept.includes(asked)) return kept
  return [...kept, asked]
}

export function previewOn(feature: PreviewFeature, hostname: string, kept: readonly PreviewFeature[]): boolean {
  return PREVIEW_FEATURES[feature] === 'launched' || previewHost(hostname) || kept.includes(feature)
}
