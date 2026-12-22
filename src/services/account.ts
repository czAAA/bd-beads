import { parseAccount, parseSignInReturn, SIGN_IN_RETURN_PARAM, type Account, type AccountMark } from '../domain/account'
import { changedSince, parseAccountSettings, parseSettingsChanges, type AccountSettings, type KeptSettingName, type KeptSettings, type KeptValue } from '../domain/keptSettings'
import { NoAnswerInTime, offline, retryAfterSeconds, withinLimit } from './backendAnswer'
import { verify, type Verification } from './turnstile'

// Not `appSignIn`, which is the host's own sign-in (Cloudflare Access). Every call answers with a result and none
// throws; a Guest's device calls nothing until the person presses Sign in.

const REMEMBERED_KEY = 'openbeads:account'
/** Kept with the email of the account they wait for. */
const WAITING_KEY = 'openbeads:settings-waiting'
/** The Worker's `start` refuses a token solved for another action. */
const TURNSTILE_ACTION = 'sign-in'
const DEFAULT_RETRY_SECONDS = 60
const GOOGLE = 'https://accounts.google.com/'

/** `no-answer`: it couldn't be asked (offline, down, limited). `settings` is none while their switch is off. */
type AccountAnswer = { state: 'signed-in'; account: Account; settings?: AccountSettings } | { state: 'signed-out' } | { state: 'no-answer' }

/** `kept` holds what the account now has, which may be another device's later change. */
type SettingsAnswer = { state: 'kept'; settings: AccountSettings } | { state: 'signed-out' } | { state: 'no-answer' }

export type SignInUnavailable = { ok: false; reason: 'offline' } | { ok: false; reason: 'unavailable'; retryAfterSeconds: number }
type SignInAvailability = { ok: true } | SignInUnavailable
/** On `ok` the page is leaving for Google; `failed` is a check that didn't pass. */
type SignInStart = SignInAvailability | { ok: false; reason: 'failed' }
/** `signed-out`: the session had already ended, so nothing was deleted. `unconfirmed`: no answer in time, so it may
 * or may not be deleted, and the device stays signed in until the next check. */
type AccountDeletion = { ok: true } | SignInUnavailable | { ok: false; reason: 'signed-out' } | { ok: false; reason: 'unconfirmed' }

export interface AccountService {
  /** Makes no request. */
  remembered: () => Account | undefined
  /** Only for a device that remembers an account or has just come back from Google: a Guest's never asks. */
  check: () => Promise<AccountAnswer>
  canSignIn: () => Promise<SignInAvailability>
  /** `onAsks` hears when Cloudflare asks the person something. */
  verify: (container: HTMLElement, onAsks: (asking: boolean) => void) => Verification
  startSignIn: (token: string) => Promise<SignInStart>
  /** Forgets the account also when the backend can't be reached. */
  signOut: () => Promise<void>
  deleteAccount: () => Promise<AccountDeletion>
  /** Read once and taken off the address. */
  takeReturn: () => AccountMark | undefined
  inView: () => boolean
  /** Returns the way to stop. */
  onBackInView: (listener: () => void) => () => void
  /** A Guest's device keeps nothing. */
  settingChanged: <N extends KeptSettingName>(name: N, value: KeptValue<N>) => void
  /** None for a Guest, or when they wait for another account. */
  waitingSettings: () => KeptSettings
  /** Nothing is asked with no internet or before a `Retry-After` has passed. */
  sendSettings: (changes: KeptSettings) => Promise<SettingsAnswer>
  /** Returns the way to stop. */
  onOnline: (listener: () => void) => () => void
}

function remembered(): Account | undefined {
  try {
    return parseAccount(JSON.parse(localStorage.getItem(REMEMBERED_KEY) ?? 'null'))
  } catch {
    return undefined
  }
}

function remember(account: Account | undefined) {
  try {
    if (account) localStorage.setItem(REMEMBERED_KEY, JSON.stringify(account))
    else {
      localStorage.removeItem(REMEMBERED_KEY)
      // What waited to be sent goes with the account, so it never reaches another one signed in here.
      localStorage.removeItem(WAITING_KEY)
    }
  } catch {
    // Storage blocked: the account is asked for again the next time the app opens signed in.
  }
}

function waitingSettings(): KeptSettings {
  try {
    const kept = JSON.parse(localStorage.getItem(WAITING_KEY) ?? 'null') as { email?: unknown; settings?: unknown } | null
    const account = remembered()
    if (!kept || !account || kept.email !== account.email) return {}
    return parseSettingsChanges({ settings: kept.settings }) ?? {}
  } catch {
    return {}
  }
}

function keepWaiting(waiting: KeptSettings) {
  const account = remembered()
  try {
    if (account && Object.keys(waiting).length) localStorage.setItem(WAITING_KEY, JSON.stringify({ email: account.email, settings: waiting }))
    else localStorage.removeItem(WAITING_KEY)
  } catch {
    // Storage blocked: the change stays on this device, and the account's value takes its place at the next open.
  }
}

function settingChanged<N extends KeptSettingName>(name: N, value: KeptValue<N>) {
  if (remembered()) keepWaiting({ ...waitingSettings(), [name]: { value, changedAt: Date.now() } })
}

const askAgainAt = { account: 0, signIn: 0, settings: 0 }

function notNowFor(response: Response): number | undefined {
  if (response.status !== 429 && response.status !== 503) return undefined
  return retryAfterSeconds(response) ?? DEFAULT_RETRY_SECONDS
}

function unavailableFor(seconds: number): SignInUnavailable {
  askAgainAt.signIn = Date.now() + seconds * 1000
  return { ok: false, reason: 'unavailable', retryAfterSeconds: seconds }
}

function standsInTheWay(): SignInUnavailable | undefined {
  if (offline()) return { ok: false, reason: 'offline' }
  const left = Math.ceil((askAgainAt.signIn - Date.now()) / 1000)
  return left > 0 ? { ok: false, reason: 'unavailable', retryAfterSeconds: left } : undefined
}

const noAnswer = (): SignInUnavailable => (offline() ? { ok: false, reason: 'offline' } : unavailableFor(DEFAULT_RETRY_SECONDS))

async function check(): Promise<AccountAnswer> {
  if (offline() || Date.now() < askAgainAt.account) return { state: 'no-answer' }
  try {
    const { response, answer } = await withinLimit(async (signal) => {
      const response = await fetch('/api/me', { headers: { Accept: 'application/json' }, signal })
      return { response, answer: response.status !== 401 && response.ok ? ((await response.json()) as unknown) : undefined }
    })
    if (response.status === 401) {
      remember(undefined)
      return { state: 'signed-out' }
    }
    const account = parseAccount(answer)
    if (!account) {
      const wait = notNowFor(response)
      if (wait) askAgainAt.account = Date.now() + wait * 1000
      return { state: 'no-answer' }
    }
    remember(account)
    return { state: 'signed-in', account, settings: parseAccountSettings((answer as { settings?: unknown }).settings) }
  } catch {
    return { state: 'no-answer' }
  }
}

async function sendSettings(changes: KeptSettings): Promise<SettingsAnswer> {
  if (offline() || Date.now() < askAgainAt.settings) return { state: 'no-answer' }
  try {
    const { response, settings } = await withinLimit(async (signal) => {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: changes }),
        signal,
      })
      const kept = response.status !== 401 && response.ok ? parseAccountSettings(((await response.json()) as { settings?: unknown } | null)?.settings) : undefined
      return { response, settings: kept }
    })
    if (response.status === 401) {
      remember(undefined)
      return { state: 'signed-out' }
    }
    if (!settings) {
      const wait = notNowFor(response)
      if (wait) askAgainAt.settings = Date.now() + wait * 1000
      return { state: 'no-answer' }
    }
    // A setting changed again while this was on its way still waits.
    keepWaiting(changedSince(waitingSettings(), changes))
    return { state: 'kept', settings }
  } catch {
    return { state: 'no-answer' }
  }
}

async function canSignIn(): Promise<SignInAvailability> {
  const stopped = standsInTheWay()
  if (stopped) return stopped
  try {
    const { response, yes } = await withinLimit(async (signal) => {
      const response = await fetch('/api/auth/status', { headers: { Accept: 'application/json' }, signal })
      // A host with no backend may answer any path with a page: only the Worker's own yes counts.
      const yes = response.ok && ((await response.json().catch(() => undefined)) as { signIn?: unknown } | undefined)?.signIn === true
      return { response, yes }
    })
    return yes ? { ok: true } : unavailableFor(notNowFor(response) ?? DEFAULT_RETRY_SECONDS)
  } catch {
    return noAnswer()
  }
}

async function startSignIn(token: string): Promise<SignInStart> {
  const stopped = standsInTheWay()
  if (stopped) return stopped
  try {
    const { response, url } = await withinLimit(async (signal) => {
      const response = await fetch(`/api/auth/google/start?return=${encodeURIComponent(location.pathname)}`, {
        method: 'POST',
        headers: { 'X-Turnstile-Token': token },
        signal,
      })
      return { response, url: response.ok ? ((await response.json()) as { url?: unknown }).url : undefined }
    })
    if (!response.ok) {
      const wait = notNowFor(response)
      return wait ? unavailableFor(wait) : { ok: false, reason: 'failed' }
    }
    if (typeof url !== 'string' || !url.startsWith(GOOGLE)) return { ok: false, reason: 'failed' }
    // A full-page redirect: the open Project is saved as it is (autosave), and the page comes back to it.
    location.assign(url)
    return { ok: true }
  } catch {
    return noAnswer()
  }
}

async function signOut(): Promise<void> {
  remember(undefined)
  try {
    await withinLimit((signal) => fetch('/api/auth/sign-out', { method: 'POST', signal }))
  } catch {
    // The device is a Guest's either way; the session it left ends by itself after its 90 days.
  }
}

async function deleteAccount(): Promise<AccountDeletion> {
  if (offline()) return { ok: false, reason: 'offline' }
  try {
    const { response, deleted } = await withinLimit(async (signal) => {
      const response = await fetch('/api/account/delete', { method: 'POST', headers: { Accept: 'application/json' }, signal })
      const deleted = response.ok && ((await response.json().catch(() => undefined)) as { deleted?: unknown } | undefined)?.deleted === true
      return { response, deleted }
    })
    if (response.status === 401) {
      remember(undefined)
      return { ok: false, reason: 'signed-out' }
    }
    if (!deleted) return { ok: false, reason: 'unavailable', retryAfterSeconds: notNowFor(response) ?? DEFAULT_RETRY_SECONDS }
    remember(undefined)
    return { ok: true }
  } catch (error) {
    // The request may have reached the backend: the account stays on the device, and the next check decides.
    if (error instanceof NoAnswerInTime) return { ok: false, reason: 'unconfirmed' }
    return offline() ? { ok: false, reason: 'offline' } : { ok: false, reason: 'unavailable', retryAfterSeconds: DEFAULT_RETRY_SECONDS }
  }
}

function takeReturn(): AccountMark | undefined {
  const back = parseSignInReturn(location.search)
  if (back) {
    const url = new URL(location.href)
    url.searchParams.delete(SIGN_IN_RETURN_PARAM)
    try {
      history.replaceState(history.state, '', url.pathname + url.search + url.hash)
    } catch {
      // The mark stays: a reload opens the Menu the same way again, which is harmless.
    }
  }
  return back
}

function inView(): boolean {
  return document.visibilityState === 'visible'
}

/** `pageshow`: the page brought back whole by the browser's Back (from Google's page, say). */
function onBackInView(listener: () => void): () => void {
  const onChange = () => {
    if (document.visibilityState === 'visible') listener()
  }
  const onShow = (event: PageTransitionEvent) => {
    if (event.persisted) listener()
  }
  document.addEventListener('visibilitychange', onChange)
  window.addEventListener('pageshow', onShow)
  return () => {
    document.removeEventListener('visibilitychange', onChange)
    window.removeEventListener('pageshow', onShow)
  }
}

function onOnline(listener: () => void): () => void {
  window.addEventListener('online', listener)
  return () => window.removeEventListener('online', listener)
}

export const browserAccount: AccountService = {
  remembered,
  check,
  canSignIn,
  verify: (container, onAsks) => verify(container, { action: TURNSTILE_ACTION, onAsks }),
  startSignIn,
  signOut,
  deleteAccount,
  takeReturn,
  inView,
  onBackInView,
  settingChanged,
  waitingSettings,
  sendSettings,
  onOnline,
}
