import type { Account, AccountMark } from '../domain/account'
import { changedSince, KEPT_SETTING_NAMES, type AccountSettings, type KeptSettings } from '../domain/keptSettings'
import type { AccountService, SignInUnavailable } from './account'
import { CheckNotLoaded } from './turnstile'

export interface MemoryAccountState {
  remembered?: Account
  /** None is a session that ended, or a Guest. */
  session?: Account
  backend: 'up' | SignInUnavailable
  /** Read once. */
  returned?: AccountMark
  /** None is a check that fails. */
  token?: string
  hidden?: boolean
  /** Cloudflare's script could not be loaded (a content blocker). */
  scriptBlocked?: boolean
  /** In a browser the page would have left for Google. */
  started: string[]
  /** `off`: the backend's switch for them is off. */
  settings: AccountSettings | 'off'
  waiting: KeptSettings
  /** Oldest first. */
  sent: KeptSettings[]
}

/** For tests, and for the Homepage's demo, which never signs in. `state` is the test's handle on the device and the
 * backend. */
export function memoryAccount(
  start: Partial<MemoryAccountState> = {},
): AccountService & { state: MemoryAccountState; comeBackInView: () => void; comeOnline: () => void } {
  const state: MemoryAccountState = { backend: 'up', token: 'memory-token', started: [], settings: {}, waiting: {}, sent: [], ...start }
  const listeners = new Set<() => void>()
  const onlineListeners = new Set<() => void>()
  const forget = () => {
    state.remembered = undefined
    state.waiting = {}
  }
  /** The backend's rule; a time in the future counts as now. */
  const keepTheLater = (changes: KeptSettings): AccountSettings => {
    const held: AccountSettings = state.settings === 'off' ? {} : { ...state.settings }
    for (const name of KEPT_SETTING_NAMES) {
      const change = changes[name]
      const before = held[name]
      if (!change) continue
      const changedAt = Math.min(change.changedAt, Date.now())
      if (before === undefined || before === 'unknown' || changedAt > before.changedAt) Object.assign(held, { [name]: { ...change, changedAt } })
    }
    return held
  }
  return {
    state,
    comeBackInView: () => listeners.forEach((listener) => listener()),
    comeOnline: () => onlineListeners.forEach((listener) => listener()),
    remembered: () => state.remembered,
    check: async () => {
      if (state.backend !== 'up') return { state: 'no-answer' }
      if (!state.session) {
        forget()
        return { state: 'signed-out' }
      }
      state.remembered = state.session
      return { state: 'signed-in', account: state.session, settings: state.settings === 'off' ? undefined : { ...state.settings } }
    },
    canSignIn: async () => (state.backend === 'up' ? { ok: true } : state.backend),
    verify: () => ({
      token: () => {
        if (state.scriptBlocked) return Promise.reject(new CheckNotLoaded())
        return state.token === undefined ? Promise.reject(new Error('turnstile failed')) : Promise.resolve(state.token)
      },
      dispose: () => undefined,
    }),
    startSignIn: async (token) => {
      if (state.backend !== 'up') return state.backend
      state.started.push(token)
      return { ok: true }
    },
    signOut: async () => {
      forget()
      if (state.backend === 'up') state.session = undefined
    },
    deleteAccount: async () => {
      if (state.backend !== 'up') return state.backend
      if (!state.session) {
        forget()
        return { ok: false, reason: 'signed-out' }
      }
      forget()
      state.session = undefined
      state.settings = {}
      return { ok: true }
    },
    takeReturn: () => {
      const back = state.returned
      state.returned = undefined
      return back
    },
    inView: () => !state.hidden,
    onBackInView: (listener) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    settingChanged: (name, value) => {
      if (state.remembered) state.waiting = { ...state.waiting, [name]: { value, changedAt: Date.now() } }
    },
    waitingSettings: () => ({ ...state.waiting }),
    sendSettings: async (changes) => {
      if (state.backend !== 'up' || state.settings === 'off') return { state: 'no-answer' }
      if (!state.session) {
        forget()
        return { state: 'signed-out' }
      }
      state.settings = keepTheLater(changes)
      state.sent.push(changes)
      state.waiting = changedSince(state.waiting, changes)
      return { state: 'kept', settings: { ...state.settings } }
    },
    onOnline: (listener) => {
      onlineListeners.add(listener)
      return () => void onlineListeners.delete(listener)
    },
  }
}
