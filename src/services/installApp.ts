// Installing the app from the Menu (ticket 1385; glossary: Installed app). A Chromium browser hands the page its
// install dialog as `beforeinstallprompt`, held here until the row is pressed; iPhone, iPad and Safari on a Mac can't be
// asked, so the app shows their steps; anywhere else there is no way in.

/** How this browser installs the app: its own dialog, the steps of iPhone and iPad or of a Mac's Safari, or not. */
export type InstallWay = 'prompt' | 'ios' | 'mac' | 'none'

/** What Chromium's `beforeinstallprompt` carries; not in the DOM types. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>
}

/** The part of the window read here, which a test stands in for. */
export type InstallWindow = Pick<Window, 'addEventListener' | 'matchMedia'> & {
  navigator: Pick<Navigator, 'userAgent' | 'vendor' | 'maxTouchPoints'> & { standalone?: boolean }
}

/** Safari on a Mac has Add to Dock from this version. */
const MAC_DOCK_SINCE = 17

/** Whether the app runs installed, in its own window: `navigator.standalone` is iOS's own word for it. */
export function runsInstalled(win: InstallWindow): boolean {
  return win.navigator.standalone === true || (typeof win.matchMedia === 'function' && win.matchMedia('(display-mode: standalone)').matches)
}

/** iPhone or iPad, where every browser is WebKit; an iPad may call itself a Mac, but a Mac has no touch. */
function onIos({ userAgent, maxTouchPoints }: InstallWindow['navigator']): boolean {
  return /iPad|iPhone|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1)
}

/** WebKit on a Mac: Safari, or an app added to the Dock from it. Chrome and Firefox name another vendor. */
function onMacWebKit({ userAgent, vendor }: InstallWindow['navigator']): boolean {
  return vendor.startsWith('Apple') && userAgent.includes('Macintosh')
}

export interface InstallApp {
  way(): InstallWay
  /** Installed where the app keeps its storage apart from the browser's: iPhone, iPad, Safari on a Mac. */
  installedApart(): boolean
  /** Opens the browser's install dialog; nothing where it holds none. */
  prompt(): void
  /** Calls `changed` whenever `way` may answer otherwise; returns the way to stop. */
  subscribe(changed: () => void): () => void
}

/** @internal Its test hands it a window of its own. */
export function createInstallApp(win: InstallWindow): InstallApp {
  let held: InstallPromptEvent | undefined
  let justInstalled = false
  const listeners = new Set<() => void>()
  const tell = () => listeners.forEach((changed) => changed())
  win.addEventListener('beforeinstallprompt', (event) => {
    // Kept for the Menu's row, so the browser shows no prompt of its own.
    event.preventDefault()
    held = event as InstallPromptEvent
    tell()
  })
  win.addEventListener('appinstalled', () => {
    held = undefined
    justInstalled = true
    tell()
  })
  return {
    way() {
      if (justInstalled || runsInstalled(win)) return 'none'
      if (held) return 'prompt'
      const { navigator } = win
      if (onIos(navigator)) return 'ios'
      const version = Number(/Version\/(\d+)/.exec(navigator.userAgent)?.[1] ?? 0)
      return onMacWebKit(navigator) && version >= MAC_DOCK_SINCE ? 'mac' : 'none'
    },
    installedApart: () => runsInstalled(win) && (onIos(win.navigator) || onMacWebKit(win.navigator)),
    prompt() {
      // An event answers one prompt only; the browser sends another if the person says no.
      const event = held
      if (!event) return
      held = undefined
      void event.prompt()
      tell()
    },
    subscribe(changed) {
      listeners.add(changed)
      return () => void listeners.delete(changed)
    },
  }
}

let shared: InstallApp | undefined

/** This page's install service. Each page's start calls it at once, as the browser may send its event early. */
export function browserInstallApp(): InstallApp {
  return (shared ??= createInstallApp(window))
}
