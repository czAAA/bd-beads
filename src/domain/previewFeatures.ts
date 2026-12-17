// The features built but not launched (ticket 1392, ADR 0111), beside the Beta list (betaFeatures.ts): each is on where
// the team tries things and off on openbeads.com, where `?preview=<feature>` turns it on for one device. dev and
// production are one build, so the address decides, never a build flag. Launching one is `launched` in its entry.

export type PreviewFeature = 'academy'

/** Each preview feature and whether it is launched: on for everyone, everywhere. */
const PREVIEW_FEATURES: Record<PreviewFeature, 'preview' | 'launched'> = {
  academy: 'preview',
}

/** What `?preview=off` asks: every feature this device turned on, off again. */
const PREVIEW_OFF = 'off'

const isPreviewFeature = (value: string): value is PreviewFeature => Object.hasOwn(PREVIEW_FEATURES, value)

/** Whether `hostname` is where the team tries things: dev, a local build or dev server, the tailnet. Anywhere else
 * (openbeads.com, a fork's own host) shows only what is launched. */
function previewHost(hostname: string): boolean {
  return hostname === 'dev.openbeads.com' || hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.ts.net')
}

/** The features a device keeps turned on, read back from how `writePreviews` keeps them; an unknown name is dropped. */
export function parsePreviews(raw: string): PreviewFeature[] {
  return raw.split(',').filter(isPreviewFeature)
}

/** The features a device keeps turned on, as kept: none is nothing to keep. */
export function writePreviews(features: readonly PreviewFeature[]): string | null {
  return features.length ? features.join(',') : null
}

/** What the device keeps once an address's query is read: `?preview=<feature>` adds it, `?preview=off` drops them all,
 * anything else changes nothing. */
export function previewsAsked(kept: readonly PreviewFeature[], search: string): readonly PreviewFeature[] {
  const asked = new URLSearchParams(search).get('preview')
  if (asked === PREVIEW_OFF) return []
  if (asked === null || !isPreviewFeature(asked) || kept.includes(asked)) return kept
  return [...kept, asked]
}

/** Whether a feature shows here: launched, or on this address, or turned on by this device. */
export function previewOn(feature: PreviewFeature, hostname: string, kept: readonly PreviewFeature[]): boolean {
  return PREVIEW_FEATURES[feature] === 'launched' || previewHost(hostname) || kept.includes(feature)
}
