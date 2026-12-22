/** Held by a tab while it has the Project open. A tab that finds the lock taken waits in line or takes it over, and
 * the tab it was taken from then waits in line for it back. */
export interface ProjectLocks {
  /** `onHeld` hears false while another tab has it, true once this tab does, false again if another takes it over;
   * nothing after `letGo`. */
  claim: (id: string, onHeld: (held: boolean) => void) => ProjectClaim
}

export interface ProjectClaim {
  /** Or stops waiting for it. */
  letGo: () => void
  /** A no-op once let go. */
  takeOver: () => void
}

/** For the Homepage's demo or a browser without Web Locks: every Project is this tab's. */
export const soleProjectLocks: ProjectLocks = {
  claim: (_id, onHeld) => {
    onHeld(true)
    return { letGo: () => undefined, takeOver: () => undefined }
  },
}

/** @internal Its browser test hands it the page's. */
export function webProjectLocks(locks: LockManager): ProjectLocks {
  /** Until the browser has it back: a claim of it again waits, not to find it taken by this very tab. */
  const lettingGo = new Map<string, Promise<unknown>>()
  return {
    claim(id, onHeld) {
      const name = `openbeads:project:${id}`
      let waiting: AbortController | undefined
      let released = false
      let letGo: () => void = () => undefined
      /** Settled once the browser has let go of all they held. */
      const requests: Promise<unknown>[] = []
      // The lock is held for as long as the promise its callback returns is pending.
      const hold = () => {
        onHeld(true)
        return new Promise<void>((resolve) => {
          letGo = resolve
        })
      }
      /** A lock another tab takes over (its request then fails) is waited for again, so it comes back here once that
       * tab lets it go. */
      const request = (options: LockOptions): Promise<unknown> => {
        let given = false
        return locks
          .request(name, options, (lock) => {
            if (released) return
            if (!lock) {
              onHeld(false)
              // Returned, so this request settles only once the wait and any hold after it are over.
              return wait()
            }
            given = true
            return hold()
          })
          // A request fails only by an abort: this claim's own (let go, or giving way to a take-over), or, once given,
          // another tab's take-over.
          .catch(() => {
            if (!given || released) return
            onHeld(false)
            return wait()
          })
      }
      const wait = () => {
        waiting = new AbortController()
        return request({ signal: waiting.signal })
      }
      requests.push((lettingGo.get(name) ?? Promise.resolve()).then(() => request({ ifAvailable: true })))
      return {
        letGo() {
          released = true
          waiting?.abort()
          letGo()
          const settled = Promise.all(requests)
          lettingGo.set(name, settled)
          void settled.then(() => lettingGo.get(name) === settled && lettingGo.delete(name))
        },
        takeOver() {
          if (released) return
          // The wait in line gives way to the request that takes the lock from the other tab.
          waiting?.abort()
          waiting = undefined
          requests.push(request({ steal: true }))
        },
      }
    },
  }
}

export const browserProjectLocks: ProjectLocks = typeof navigator !== 'undefined' && navigator.locks ? webProjectLocks(navigator.locks) : soleProjectLocks
