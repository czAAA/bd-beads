// The page side of pwa/serviceWorker.js. Does nothing where there is no service worker (jsdom, old or private
// browsers).
import { BUILD_VERSION } from '../data/build'
import type { Locale } from '../domain/locale'
import { whatWaits, type WhatWaits } from '../domain/waitingBuild'

export interface AppUpdates {
  /** Called at once if a Build with another Version is already waiting, and again when a newer one takes its place;
   * never for the page's own Version. Returns the way to stop. */
  onReady(locale: () => Locale, listener: (waits: WhatWaits) => void): () => void
  apply(): void
}

/** The host's sign-in (Cloudflare Access), which a page from the device never meets. */
export interface AppSignIn {
  /** Called at once if it already has; returns the way to stop. */
  onRunOut(listener: () => void): () => void
  /** Loads this page through the host, so its sign-in page shows and returns here. */
  signIn(): void
}

/** `SIGN_IN_MARK` in pwa/serviceWorker.js, which sends such a page load to the host first. */
const SIGN_IN_MARK = 'sign-in'

/** `ASK_NOTES` in pwa/serviceWorker.js. */
const ASK_NOTES = 'NOTES'
/** How long the waiting worker has to answer before the toast says only "Update ready". @internal tests wait it out. */
export const ASK_NOTES_MS = 2000

/** Null with no answer in time. */
function askNotes(worker: ServiceWorker, locale: Locale): Promise<unknown> {
  return new Promise((resolve) => {
    const channel = new MessageChannel()
    const answer = (notes: unknown) => {
      clearTimeout(timer)
      channel.port1.close()
      resolve(notes)
    }
    const timer = setTimeout(() => answer(null), ASK_NOTES_MS)
    channel.port1.onmessage = (event) => answer(event.data)
    try {
      worker.postMessage({ type: ASK_NOTES, locale }, [channel.port2])
    } catch {
      answer(null)
    }
  })
}

/** `asked` counts its questions: only the answer to the latest reaches it. */
interface UpdateWatcher {
  locale: () => Locale
  listener: (waits: WhatWaits) => void
  asked: number
}

const watchers = new Set<UpdateWatcher>()
let registration: ServiceWorkerRegistration | undefined
let waitingWorker: ServiceWorker | undefined

/** Not told when the Build has the page's own Version. */
async function tell(watcher: UpdateWatcher, worker: ServiceWorker) {
  const asked = ++watcher.asked
  const waits = whatWaits(await askNotes(worker, watcher.locale()), BUILD_VERSION)
  if (waits !== null && asked === watcher.asked && watchers.has(watcher)) watcher.listener(waits)
}

function notifyReady(worker: ServiceWorker) {
  waitingWorker = worker
  watchers.forEach((watcher) => void tell(watcher, worker))
}

const signInListeners = new Set<() => void>()
let signInRunOut = false

/** Access redirects the app's own request to another origin once its sign-in has run out. The worker file is asked
 * for: it is never in the copy on the device. */
async function hostAsksToSignIn(baseUrl: string): Promise<boolean> {
  if (!navigator.onLine) return false
  const workerFile = `${baseUrl}sw.js`
  const ask = { method: 'HEAD', cache: 'no-store' } as const
  try {
    if ((await fetch(workerFile, { ...ask, redirect: 'manual' })).type !== 'opaqueredirect') return false
  } catch {
    return false
  }
  // A redirect's target can't be read; asked to stay on this origin, only one that leaves it fails.
  return fetch(workerFile, { ...ask, mode: 'same-origin' }).then(() => false, () => true)
}

async function lookForSignIn(baseUrl: string) {
  if (!(await hostAsksToSignIn(baseUrl))) return
  signInRunOut = true
  signInListeners.forEach((listener) => listener())
}

/** So a later refresh is a plain one. */
function dropSignInMark() {
  const url = new URL(location.href)
  if (!url.searchParams.has(SIGN_IN_MARK)) return
  url.searchParams.delete(SIGN_IN_MARK)
  history.replaceState(history.state, '', url.href)
}

/** A worker that installs while an older one controls the page is an update; the first install is not. */
function watchForUpdates(found: ServiceWorkerRegistration) {
  registration = found
  if (found.waiting && navigator.serviceWorker.controller) notifyReady(found.waiting)
  found.addEventListener('updatefound', () => {
    const installing = found.installing
    installing?.addEventListener('statechange', () => {
      if (installing.state === 'installed' && navigator.serviceWorker.controller) notifyReady(installing)
    })
  })
  // The browser looks for a new worker when a page loads; a tab left open for days looks again when it is brought back.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void found.update().catch(() => {})
  })
}

// Never asks for persistent storage: that waits for a first save.
export function startOfflineShell(baseUrl: string): void {
  if (!import.meta.env.PROD) return
  const start = () => {
    if (!('serviceWorker' in navigator)) return
    dropSignInMark()
    void lookForSignIn(baseUrl)
    // Asked again when a tab is brought back or the connection returns, as the check for a newer version is.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void lookForSignIn(baseUrl)
    })
    window.addEventListener('online', () => void lookForSignIn(baseUrl))
    navigator.serviceWorker
      .register(`${baseUrl}sw.js`, { scope: baseUrl, updateViaCache: 'none' })
      .then(watchForUpdates)
      .catch(() => {
        // The page works without the worker; it just won't open offline.
      })
  }
  if (document.readyState === 'complete') start()
  else window.addEventListener('load', start, { once: true })
}

export const browserAppUpdates: AppUpdates = {
  onReady(locale, listener) {
    const watcher: UpdateWatcher = { locale, listener, asked: 0 }
    watchers.add(watcher)
    if (waitingWorker) void tell(watcher, waitingWorker)
    return () => void watchers.delete(watcher)
  },
  apply() {
    const waiting = registration?.waiting
    if (!waiting) {
      location.reload()
      return
    }
    // Only this tab follows the new worker; another open tab keeps its own page until it is reloaded.
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
    waiting.postMessage({ type: 'SKIP_WAITING' })
  },
}

export const browserAppSignIn: AppSignIn = {
  onRunOut(listener) {
    signInListeners.add(listener)
    if (signInRunOut) listener()
    return () => void signInListeners.delete(listener)
  },
  signIn() {
    const url = new URL(location.href)
    url.searchParams.set(SIGN_IN_MARK, '')
    location.assign(url.href)
  },
}
