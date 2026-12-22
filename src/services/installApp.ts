// A Chromium browser hands the page its install dialog as `beforeinstallprompt`, held here until the row is pressed;
// iPhone, iPad and Safari on a Mac can't be asked, so the app shows their steps.

export type InstallWay = 'prompt' | 'ios' | 'mac' | 'none'

/** Not in the DOM types. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<unknown>
}

export type InstallWindow = Pick<Window, 'addEventListener' | 'matchMedia'> & {
  navigator: Pick<Navigator, 'userAgent' | 'vendor' | 'maxTouchPoints'> & { standalone?: boolean }
}

/** Add to Dock came with this Safari. */
const MAC_DOCK_SINCE = 17

/** `navigator.standalone` is iOS's own word for it. */
export function runsInstalled(win: InstallWindow): boolean {
  return win.navigator.standalone === true || (typeof win.matchMedia === 'function' && win.matchMedia('(display-mode: standalone)').matches)
}

/** Every browser there is WebKit; an iPad may call itself a Mac, but a Mac has no touch. */
function onIos({ userAgent, maxTouchPoints }: InstallWindow['navigator']): boolean {
  return /iPad|iPhone|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1)
}

/** Safari, or an app added to the Dock from it. Chrome and Firefox name another vendor. */
function onMacWebKit({ userAgent, vendor }: InstallWindow['navigator']): boolean {
  return vendor.startsWith('Apple') && userAgent.includes('Macintosh')
}

export interface InstallApp {
  way(): InstallWay
  /** Installed where the app's storage is apart from the browser's: iPhone, iPad, Safari on a Mac. */
  installedApart(): boolean
  prompt(): void
  /** Returns the way to stop. */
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

/** Each page's start calls it at once, as the browser may send its event early. */
export function browserInstallApp(): InstallApp {
  return (shared ??= createInstallApp(window))
}
