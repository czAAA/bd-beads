/** A folder with its own index.html, so the Worker's static assets serve it. The Homepage is the base path itself
 * (ADR 0097). */
const EDITOR_PATH = 'app/'

/** Set once a tab has shown the Homepage, the editor or the Academy: the main address is the Homepage from then on. */
const ARRIVED_KEY = 'openbeads:arrived'

// Only as a tab's first page, and only when the library holds Projects. An unknown count is not a maker with work: the
// Homepage says why.
export function shouldOpenEditor(projectCount: number | 'unopened', arrived: boolean): boolean {
  return projectCount !== 'unopened' && projectCount > 0 && !arrived
}

export function homepageUrl(base: string): string {
  return base
}

/** `domain/openingAddress.ts` builds the editor's own addresses on it. */
export function editorUrl(base: string): string {
  return `${base}${EDITOR_PATH}`
}

/** Opens the Homepage at What's new, unfolded and in view: "Update ready"'s link. */
export const WHATS_NEW_HASH = '#whats-new'

export function whatsNewUrl(base: string): string {
  return `${homepageUrl(base)}${WHATS_NEW_HASH}`
}

export function markArrived(): void {
  try {
    sessionStorage.setItem(ARRIVED_KEY, '1')
  } catch {
    // Nothing to remember it in: a maker with Projects is sent to the editor from the main address again.
  }
}

export function hasArrived(): boolean {
  try {
    return sessionStorage.getItem(ARRIVED_KEY) === '1'
  } catch {
    return false
  }
}
