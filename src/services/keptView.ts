import { parseKeptView, type KeptProjectView } from '../domain/keptView'

// sessionStorage is the tab's: a reload finds the view and a new tab opens at the fit.

const KEPT_VIEW_KEY = 'openbeads:view'

export interface KeptViewStore {
  read: () => KeptProjectView | undefined
  /** Undefined forgets the kept one. */
  write: (kept: KeptProjectView | undefined) => void
}

/** Blocked storage reads as none and keeps nothing. */
export const browserKeptView: KeptViewStore = {
  read() {
    try {
      return parseKeptView(sessionStorage.getItem(KEPT_VIEW_KEY))
    } catch {
      return undefined
    }
  },
  write(kept) {
    try {
      if (kept) sessionStorage.setItem(KEPT_VIEW_KEY, JSON.stringify(kept))
      else sessionStorage.removeItem(KEPT_VIEW_KEY)
    } catch {
      // No storage: the reload opens at the fit.
    }
  },
}
