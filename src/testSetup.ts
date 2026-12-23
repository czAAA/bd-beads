import { afterEach, beforeEach, vi } from 'vitest'

// Page tests share one jsdom and module cache per worker (ticket 420): empty the cache first, then import what setup
// shares with tests.
vi.resetModules()
// Here and not in the `page` project's setup files: it sets the layer ids on the module the tests then import.
await import('./unitSetup')
const { config, disableAutoUnmount, enableAutoUnmount } = await import('@vue/test-utils')
const { browserDevicePreferences } = await import('./services/devicePreferences')
const { installSurfaceLayout } = await import('./testUtils/surfaceLayout')
const { installStrictClock, resetSharedPage } = await import('./testUtils/sharedPage')
const { loadLocale } = await import('./i18n/useI18n')
const { LOCALES } = await import('./domain/locale')

// Every language, as a test mounts in any of them at once; the app itself fetches only the one in use (ticket 0616).
await Promise.all(LOCALES.map(loadLocale))

// jsdom's PointerEvent inherits getter-only `button`/`buttons` (ticket 60); @vue/test-utils' trigger() only skips read-
// only keys found on the event's own prototype and so throws. Copy the descriptors down onto PointerEvent so it skips
// them; `clientX`/`clientY` likewise (ticket 106).
if (typeof PointerEvent !== 'undefined') {
  for (const key of ['button', 'buttons', 'clientX', 'clientY'] as const) {
    const descriptor = Object.getOwnPropertyDescriptor(MouseEvent.prototype, key)
    if (descriptor && !Object.prototype.hasOwnProperty.call(PointerEvent.prototype, key)) {
      Object.defineProperty(PointerEvent.prototype, key, descriptor)
    }
  }
}

// A press swallowed by an overlay (swallowNextClick) waits for its click and would eat one in a later test or file, so
// every test ends with a press that lets it go. Registered before the unmount below so it runs after it (afterEach runs
// last-in first).
afterEach(() => {
  document.dispatchEvent(new Event('pointerdown'))
})
/** Unmount every wrapper after each test: a leaked App's listeners and watchers slow every later test (~26s once). */
// Page tests share one jsdom per worker (ticket 420), so this runs once per file; the library throws on a second
// arming.
disableAutoUnmount()
enableAutoUnmount(afterEach)

// What a component sends to the page with <Teleport> (the Tool pill's popovers) renders where it is written, so a
// wrapper finds it like the rest; a test about where it lands turns the stub off.
config.global.stubs.teleport = true

// What the file before left on the shared page, its language and its device among it, and a clock fast enough that a
// click made right after mounting is not dropped (ticket 0608).
resetSharedPage()
installStrictClock()

// jsdom has no canvas: getContext logs "not implemented"; silenced here. A test that checks drawing installs
// testUtils/fakeCanvas.ts.
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext
}

/** jsdom does no layout; a test that presses a bead needs the surface to have a box (see testUtils/beads.ts). */
beforeEach(() => {
  if (typeof Element !== 'undefined') {
    installSurfaceLayout()
  }
})

// Every test starts with empty storage, and so in English. Device preferences are read once and shared: forgotten, they
// are read again from what the test seeds.
beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  browserDevicePreferences.forget()
})

// jsdom has animation frames, so the Drawing surface would wait one before drawing; with none it draws at once. `fakeFrames`
// (testUtils/fakeClock.ts) gives a test some, to test waiting.
if (typeof window !== 'undefined') {
  Reflect.deleteProperty(window, 'requestAnimationFrame')
  Reflect.deleteProperty(window, 'cancelAnimationFrame')
}
