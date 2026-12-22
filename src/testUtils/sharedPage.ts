/** What a test file leaves on the page the next one shares. `src/testSetup.ts` empties it before every file, so each
 * starts as if it ran first. */
export function resetSharedPage(): void {
  document.body.replaceChildren()
  document.head.querySelectorAll('style').forEach((node) => node.remove())
  // `data-theme` too: a file that ends in high contrast otherwise hands it to the next one.
  for (const name of ['class', 'style', 'lang', 'data-theme']) document.documentElement.removeAttribute(name)
  document.title = ''
  window.localStorage.clear()
  window.sessionStorage.clear()
  // jsdom has no matchMedia: every query answers false. A test that cares installs fakeMatchMedia.ts with vi.stubGlobal
  // and calls vi.unstubAllGlobals() in afterEach.
  window.matchMedia = ((query: string) =>
    ({
      // A desk with a mouse, so hotkey chips show unless a test says otherwise.
      matches: query.includes('any-pointer: fine'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList) as typeof window.matchMedia
}

/** While `read` stands still it moves on a millisecond a read. */
export function strictlyIncreasing(read: () => number): () => number {
  let last = -Infinity
  return () => {
    last = Math.max(read(), last + 1)
    return last
  }
}

// Shared by every file's copy of this module, so the clock is wrapped once per worker.
const STRICT = Symbol.for('bd-beads.strictClock')

/** Vue drops an event stamped no later than its listener was attached, and a warm worker mounts and clicks within
 * one millisecond. */
export function installStrictClock(): void {
  if (STRICT in Date.now) return
  Date.now = Object.assign(strictlyIncreasing(Date.now.bind(Date)), { [STRICT]: true })
}
