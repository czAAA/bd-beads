import type { Env } from './env'

/** `api` is all of /api except health. A new feature registers its name here and in `docs/operations.md`. */
export const FEATURES = ['api', 'view-links', 'sign-up', 'sign-in', 'sync', 'magic-link', 'feedback', 'settings', 'opens'] as const
export type FeatureName = (typeof FEATURES)[number]

/** A switch is lifted by hand, so there is no end time to answer with. */
export const FEATURE_OFF_RETRY_SECONDS = 900

/** Set in the dashboard, kept by `keep_vars`, never in `wrangler.jsonc`. Nothing switches a feature off
 * automatically. */
export function disabledFeatures(env: Env): Set<string> {
  return new Set((env.DISABLED_FEATURES ?? '').split(',').map((name) => name.trim()).filter(Boolean))
}
