import { BUILD_VERSION } from '../data/build'
import { openPing, utcDay, type OpenPing } from '../domain/appOpened'
import { browserDevicePreferences, type DevicePreferences } from './devicePreferences'
import { runsInstalled } from './installApp'

// No credentials and nothing that says who (ADR 0102).

/** Localhost, a tailnet preview or someone else's copy of the app sends nothing. */
const COUNTED_HOSTS = new Set(['openbeads.com', 'dev.openbeads.com'])

/** @internal Its test stands in for the browser. */
export interface OpenCountPlace {
  host: string
  /** Global Privacy Control. */
  privacyControl: boolean
  /** A test run, or a crawler that runs scripts. */
  automated: boolean
  installed: boolean
}

/** @internal Its test fakes it. */
export interface OpenCountDeps {
  preferences: DevicePreferences
  place: OpenCountPlace
  version: string
  now: () => Date
  /** True once any answer came back, a refusal too; false when none did. */
  post: (ping: OpenPing) => Promise<boolean>
}

/** Any answer settles the day, so a switched-off feature gets no more requests; with no answer the next start tries
 * again. @internal Its test starts a device on given days. */
export async function countThisOpen(deps: OpenCountDeps): Promise<void> {
  const { place, preferences } = deps
  const day = preferences.get('openedDay')
  // Global Privacy Control works as the switch off does: the day kept from before goes too.
  if (place.privacyControl && day.value !== null) day.value = null
  if (!COUNTED_HOSTS.has(place.host) || place.privacyControl || place.automated) return
  const on = preferences.get('countOpens')
  if (!on.value) return
  const today = utcDay(deps.now())
  const ping = openPing(day.value, today, place.installed, deps.version)
  if (!ping || !(await deps.post(ping))) return
  // Switched off while the ping was out: the day is not kept.
  if (on.value) day.value = today
}

/** Off removes the day kept, so on again counts the device as new. */
export function switchOpenCount(preferences: DevicePreferences, on: boolean): void {
  preferences.get('countOpens').value = on
  if (!on) preferences.get('openedDay').value = null
}

export function privacyControlSent(): boolean {
  return typeof navigator !== 'undefined' && (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true
}

function browserPlace(): OpenCountPlace {
  return {
    host: location.hostname,
    privacyControl: privacyControlSent(),
    automated: navigator.webdriver === true,
    installed: runsInstalled(window),
  }
}

/** Cloudflare Access closes all of dev, and answers a request without its cookie with its login page. */
const ACCESS_HOST = 'dev.openbeads.com'

/** Without credentials, so a signed-in person's ping can't be tied to their account; on dev only, its own cookies,
 * for Access. @internal Its test reads the request it makes. */
export async function postPing(ping: OpenPing, host: string): Promise<boolean> {
  try {
    await fetch('/api/opened', {
      method: 'POST',
      credentials: host === ACCESS_HOST ? 'same-origin' : 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ping),
    })
    return true
  } catch {
    return false
  }
}

export function startOpenCount(): void {
  const place = browserPlace()
  const post = (ping: OpenPing) => postPing(ping, place.host)
  void countThisOpen({ preferences: browserDevicePreferences, place, version: BUILD_VERSION, now: () => new Date(), post })
}
