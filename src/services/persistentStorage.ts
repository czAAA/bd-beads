// Never throws.
export interface PersistentStorage {
  /** Undefined where it can't say. */
  persisted(): Promise<boolean | undefined>
  /** The browser may show its own prompt or decide silently. False when it declined or failed to answer, undefined
   * where it can't be asked. */
  persist(): Promise<boolean | undefined>
  /** Only ever decides the storage nudge, never shown. */
  estimate(): Promise<{ usage?: number; quota?: number } | undefined>
}

export const browserPersistentStorage: PersistentStorage = {
  async persisted() {
    try {
      return await navigator.storage?.persisted?.()
    } catch {
      return undefined
    }
  },
  async persist() {
    const persist = navigator.storage?.persist
    if (!persist) return undefined
    try {
      return await persist.call(navigator.storage)
    } catch {
      // The library is saved either way; the browser just won't promise to keep it.
      return false
    }
  },
  async estimate() {
    try {
      return await navigator.storage?.estimate?.()
    } catch {
      return undefined
    }
  },
}
