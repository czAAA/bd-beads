import { effectScope, ref } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { en } from '../../i18n/en'
import { memoryAccount, type MemoryAccountState } from '../../services/memoryAccount'
import { memoryDeviceSettings } from '../../testUtils/deviceSettings'
import { useAccountFlow } from './useAccountFlow'
import { useDialogs } from './useDialogs'

const ann = { email: 'ann@example.com', plan: 'free' } as const

/** The flow over a device and a backend in memory, with what it shows and opens written down. */
function setup(start: Partial<MemoryAccountState> = {}, hold?: Promise<void>) {
  const account = memoryAccount(start)
  const real = account.check.bind(account)
  const check = vi.spyOn(account, 'check')
  // The backend's answer waits for `hold`, when a test gives one.
  if (hold) check.mockImplementation(async () => (await hold, real()))
  const showToast = vi.fn()
  const dismissToast = vi.fn()
  const openMenu = vi.fn()
  const foldedSections = ref<readonly string[]>(['menu:account', 'menu:help'])
  const scope = effectScope()
  const dialogs = useDialogs()
  const flow = scope.run(() => useAccountFlow({ account, messages: () => en, showToast, dismissToast, openMenu, foldedSections, settings: memoryDeviceSettings().controls, dialogs }))!
  return { account, check, showToast, dismissToast, openMenu, foldedSections, flow, scope, dialogs }
}

/** Lets the flow's awaited answers land. */
const settled = () => new Promise((resolve) => setTimeout(resolve))

afterEach(() => vi.useRealTimers())

describe('useAccountFlow: who is signed in', () => {
  it('asks the backend nothing on a Guest’s device, as the app opens or as its tab comes back', async () => {
    const { account, check, flow } = setup()
    account.comeBackInView()
    await settled()
    expect(flow.account.value).toBeUndefined()
    expect(check).not.toHaveBeenCalled()
  })

  it('shows the remembered account at once, and asks who is signed in as the app opens and as its tab comes back', async () => {
    const { account, check, flow } = setup({ remembered: ann, session: ann })
    expect(flow.account.value).toEqual(ann)
    await settled()
    expect(check).toHaveBeenCalledTimes(1)
    account.state.session = { email: 'ann.new@example.com', plan: 'free' }
    account.comeBackInView()
    await settled()
    expect(flow.account.value).toEqual({ email: 'ann.new@example.com', plan: 'free' })
  })

  it('keeps showing the remembered account with no answer from the backend', async () => {
    const { flow, showToast } = setup({ remembered: ann, session: ann, backend: { ok: false, reason: 'offline' } })
    await settled()
    expect(flow.account.value).toEqual(ann)
    expect(showToast).not.toHaveBeenCalled()
  })

  it('is a Guest’s again once the session has ended, with no toast and no Menu', async () => {
    const { account, flow, showToast, openMenu } = setup({ remembered: ann })
    await settled()
    expect(flow.account.value).toBeUndefined()
    expect(account.remembered()).toBeUndefined()
    expect(showToast).not.toHaveBeenCalled()
    expect(openMenu).not.toHaveBeenCalled()
  })

  it('stops asking once its scope is gone', async () => {
    const { account, check, scope } = setup({ remembered: ann, session: ann })
    await settled()
    scope.stop()
    account.comeBackInView()
    expect(check).toHaveBeenCalledTimes(1)
  })
})

describe('useAccountFlow: back from Google', () => {
  it('opens the Menu on the Sign in Subpanel when the Homepage’s Create free account asks, with no refusal (ticket 0391)', () => {
    const { flow, openMenu, check } = setup({ returned: 'sign-in' })
    expect(openMenu).toHaveBeenCalledWith('sign-in')
    expect(flow.signInRefusal.value).toBeUndefined()
    expect(check).not.toHaveBeenCalled()
  })

  it('shows who is signed in instead, when someone already is', async () => {
    const { openMenu } = setup({ returned: 'sign-in', remembered: ann, session: ann })
    await settled()
    expect(openMenu).toHaveBeenCalledWith('account')
    expect(openMenu).not.toHaveBeenCalledWith('sign-in')
  })

  it('signed in: learns who from the backend, then opens the Menu on its Account section, unfolded, with no toast', async () => {
    const { flow, openMenu, showToast, foldedSections } = setup({ returned: 'signed-in', session: ann })
    expect(openMenu).not.toHaveBeenCalled()
    await settled()
    expect(flow.account.value).toEqual(ann)
    expect(openMenu).toHaveBeenCalledWith('account')
    expect(foldedSections.value).toEqual(['menu:help'])
    expect(showToast).not.toHaveBeenCalled()
  })

  describe('signed in, until who is known (ticket 1231)', () => {
    /** The backend's answer, held until the test lets it go. */
    function slowAnswer() {
      let release: () => void = () => undefined
      const held = new Promise<void>((resolve) => (release = resolve))
      return { ...setup({ returned: 'signed-in', session: ann }, held), release }
    }

    it('says "Signing you in…" after loading-delay, not before, and takes it away once the Menu opens on the account', async () => {
      vi.useFakeTimers()
      const { showToast, dismissToast, openMenu, release } = slowAnswer()
      await vi.advanceTimersByTimeAsync(100)
      expect(showToast).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(300)
      expect(showToast).toHaveBeenCalledWith('account-signing-in', en.account.signingIn, 'info', undefined, { persistent: true })
      expect(openMenu).not.toHaveBeenCalled()
      release()
      await vi.advanceTimersByTimeAsync(0)
      expect(dismissToast).toHaveBeenCalledWith('account-signing-in')
      expect(openMenu).toHaveBeenCalledWith('account')
    })

    it('with no answer says signing in worked but the account could not be loaded, opens no Menu, and shows no Guest state', async () => {
      const { flow, showToast, openMenu } = setup({ returned: 'signed-in', session: ann, backend: { ok: false, reason: 'offline' } })
      await settled()
      expect(flow.account.value).toBeUndefined()
      expect(flow.accountUnloaded.value).toBe(true)
      expect(showToast).toHaveBeenCalledWith('account-signing-in', en.account.loadFailed, 'warning')
      expect(openMenu).not.toHaveBeenCalled()
    })

    it('asks again as the tab comes back into view and as the Menu opens, and learns who it is', async () => {
      const { account, flow, check } = setup({ returned: 'signed-in', session: ann, backend: { ok: false, reason: 'offline' } })
      await settled()
      expect(check).toHaveBeenCalledTimes(1)
      flow.askAgain()
      await settled()
      expect(check).toHaveBeenCalledTimes(2)
      account.state.backend = 'up'
      account.comeBackInView()
      await settled()
      expect(check).toHaveBeenCalledTimes(3)
      expect(flow.account.value).toEqual(ann)
      expect(flow.accountUnloaded.value).toBe(false)
    })

    it('asks nothing again once the account is known', async () => {
      const { flow, check } = setup({ returned: 'signed-in', session: ann })
      await settled()
      flow.askAgain()
      expect(check).toHaveBeenCalledTimes(1)
    })
  })

  it.each(['cancelled', 'failed', 'paused'] as const)('refused (%s): opens the Menu on the Sign in Subpanel with the reason', (refusal) => {
    const { flow, openMenu, check } = setup({ returned: refusal })
    expect(flow.signInRefusal.value).toBe(refusal)
    expect(openMenu).toHaveBeenCalledWith('sign-in')
    expect(check).not.toHaveBeenCalled()
  })
})

describe('useAccountFlow: the Sign in row', () => {
  it('lets the Subpanel open when a sign-in can be started', async () => {
    const { flow, showToast } = setup()
    expect(await flow.mayOpenSignIn()).toBe(true)
    expect(showToast).not.toHaveBeenCalled()
  })

  it.each([
    [900, 'Signing in is temporarily unavailable. Try again in 15 min.'],
    [60, 'Signing in is temporarily unavailable. Try again in 60 s.'],
  ])('opens nothing and says "temporarily unavailable" with the backend’s wait of %i s', async (retryAfterSeconds, text) => {
    const { flow, showToast } = setup({ backend: { ok: false, reason: 'unavailable', retryAfterSeconds } })
    expect(await flow.mayOpenSignIn()).toBe(false)
    expect(showToast).toHaveBeenCalledWith('account-unavailable', text, 'warning')
  })

  it('says so with no internet, in the same toast', async () => {
    const { flow, showToast } = setup({ backend: { ok: false, reason: 'offline' } })
    expect(await flow.mayOpenSignIn()).toBe(false)
    expect(showToast).toHaveBeenCalledWith('account-unavailable', en.account.offline, 'warning')
  })
})

describe('useAccountFlow: Continue with Google', () => {
  const container = {} as HTMLElement

  it('starts the sign-in with the check’s token, and stays busy while the page leaves', async () => {
    const { account, flow } = setup()
    flow.verifySignIn(container)
    await flow.onContinueWithGoogle()
    expect(account.state.started).toEqual(['memory-token'])
    expect(flow.signInLeaving.value).toBe(true)
    // A second press while it leaves starts nothing more.
    await flow.onContinueWithGoogle()
    expect(account.state.started).toHaveLength(1)
  })

  it('waits for Cloudflare’s check: busy from the press, and started only once the token is given', async () => {
    const { account, flow } = setup()
    let give!: (token: string) => void
    account.verify = () => ({ token: () => new Promise<string>((resolve) => (give = resolve)), dispose: () => undefined })
    flow.verifySignIn(container)
    const pressed = flow.onContinueWithGoogle()
    await settled()
    expect(flow.signInLeaving.value).toBe(true)
    expect(account.state.started).toEqual([])
    give('late-token')
    await pressed
    expect(account.state.started).toEqual(['late-token'])
  })

  it('asks for a new token when the one it holds is too old to be taken', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const { account, flow } = setup()
    const tokens = ['first', 'second']
    account.verify = () => ({ token: async () => tokens.shift()!, dispose: () => undefined })
    flow.verifySignIn(container)
    await Promise.resolve()
    vi.setSystemTime(Date.now() + 5 * 60_000)
    await flow.onContinueWithGoogle()
    expect(account.state.started).toEqual(['second'])
  })

  it('says signing in did not work when the check fails, and lets the button be pressed again', async () => {
    const { account, flow, showToast } = setup({ token: undefined })
    flow.verifySignIn(container)
    await flow.onContinueWithGoogle()
    expect(flow.signInRefusal.value).toBe('failed')
    expect(flow.signInLeaving.value).toBe(false)
    expect(account.state.started).toEqual([])
    expect(showToast).not.toHaveBeenCalled()
    account.state.token = 'second-try'
    await flow.onContinueWithGoogle()
    expect(account.state.started).toEqual(['second-try'])
  })

  it('shows the toast when the backend can’t be reached, answers 429 or 503, or sign-in is switched off', async () => {
    const { account, flow, showToast } = setup()
    flow.verifySignIn(container)
    account.state.backend = { ok: false, reason: 'unavailable', retryAfterSeconds: 900 }
    await flow.onContinueWithGoogle()
    expect(showToast).toHaveBeenCalledWith('account-unavailable', 'Signing in is temporarily unavailable. Try again in 15 min.', 'warning')
    expect(flow.signInLeaving.value).toBe(false)
    expect(flow.signInRefusal.value).toBeUndefined()
  })

  it('forgets the refusal and the check once the Subpanel closes', async () => {
    const { account, flow } = setup({ returned: 'paused' })
    const close = flow.verifySignIn(container)
    close()
    expect(flow.signInRefusal.value).toBeUndefined()
    await flow.onContinueWithGoogle()
    expect(account.state.started).toEqual([])
  })

  it('works again when the page is brought back from Google by the browser’s Back', async () => {
    const { account, flow } = setup()
    flow.verifySignIn(container)
    await flow.onContinueWithGoogle()
    account.comeBackInView()
    expect(flow.signInLeaving.value).toBe(false)
    await flow.onContinueWithGoogle()
    expect(account.state.started).toHaveLength(2)
  })
})

describe('useAccountFlow: the waits of Continue with Google end (ticket 1230)', () => {
  const container = {} as HTMLElement

  /** A check that never gives a token, and the person asked something while it runs when `asks` is called. */
  function stuckCheck() {
    vi.useFakeTimers()
    const made = setup()
    let asks!: (asking: boolean) => void
    made.account.verify = (_, onAsks) => {
      asks = onAsks
      return { token: () => new Promise<string>(() => undefined), dispose: () => undefined }
    }
    const close = made.flow.verifySignIn(container)
    return { ...made, close, asks: (asking: boolean) => asks(asking) }
  }

  it('gives up 20 seconds after the press, whatever was asked before the press', async () => {
    const { flow } = stuckCheck()
    await vi.advanceTimersByTimeAsync(15_000)
    const pressed = flow.onContinueWithGoogle()
    await vi.advanceTimersByTimeAsync(19_999)
    expect(flow.signInLeaving.value).toBe(true)
    await vi.advanceTimersByTimeAsync(1)
    await pressed
    expect(flow.signInLeaving.value).toBe(false)
    expect(flow.signInRefusal.value).toBe('failed')
  })

  it('does not count the time Cloudflare asks the person something', async () => {
    const { flow, asks } = stuckCheck()
    const pressed = flow.onContinueWithGoogle()
    await vi.advanceTimersByTimeAsync(10_000)
    asks(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(flow.signInLeaving.value).toBe(true)
    asks(false)
    await vi.advanceTimersByTimeAsync(9_999)
    expect(flow.signInLeaving.value).toBe(true)
    await vi.advanceTimersByTimeAsync(1)
    await pressed
    expect(flow.signInRefusal.value).toBe('failed')
  })

  it('answers a script that never loaded at once with its own line, and tries to load it again after each press', async () => {
    const { account, flow, showToast } = setup({ scriptBlocked: true })
    flow.verifySignIn(container)
    await settled()
    await flow.onContinueWithGoogle()
    expect(flow.signInRefusal.value).toBe('checkNotLoaded')
    expect(flow.signInLeaving.value).toBe(false)
    expect(account.state.started).toEqual([])
    expect(showToast).not.toHaveBeenCalled()
    // The load asked again after that press failed too, which this press hears; the one asked after it succeeds.
    account.state.scriptBlocked = false
    await flow.onContinueWithGoogle()
    expect(flow.signInRefusal.value).toBe('checkNotLoaded')
    await flow.onContinueWithGoogle()
    expect(flow.signInRefusal.value).toBeUndefined()
    expect(account.state.started).toEqual(['memory-token'])
  })

  it('works again, says Google did not open and asks a new token when the page is still here and in view 10 seconds after leaving', async () => {
    vi.useFakeTimers()
    const { account, flow } = setup()
    flow.verifySignIn(container)
    await flow.onContinueWithGoogle()
    expect(flow.signInLeaving.value).toBe(true)
    await vi.advanceTimersByTimeAsync(9_999)
    expect(flow.signInLeaving.value).toBe(true)
    await vi.advanceTimersByTimeAsync(1)
    expect(flow.signInLeaving.value).toBe(false)
    expect(flow.signInRefusal.value).toBe('googleDidNotOpen')
    account.state.token = 'next'
    await flow.onContinueWithGoogle()
    expect(account.state.started).toEqual(['memory-token', 'memory-token'])
  })

  it('does not count a tab out of view: the button stays busy until the tab is back', async () => {
    vi.useFakeTimers()
    const { account, flow } = setup()
    flow.verifySignIn(container)
    await flow.onContinueWithGoogle()
    account.state.hidden = true
    await vi.advanceTimersByTimeAsync(60_000)
    expect(flow.signInLeaving.value).toBe(true)
    expect(flow.signInRefusal.value).toBeUndefined()
    account.state.hidden = false
    account.comeBackInView()
    expect(flow.signInLeaving.value).toBe(false)
  })

  it('cancels every wait when the Subpanel closes: Back stops the try', async () => {
    const { flow, close } = stuckCheck()
    const pressed = flow.onContinueWithGoogle()
    close()
    await pressed
    expect(flow.signInLeaving.value).toBe(false)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(flow.signInRefusal.value).toBeUndefined()
  })
})

describe('useAccountFlow: Sign out', () => {
  it('ends the session and is a Guest’s device at once', async () => {
    const { account, flow } = setup({ remembered: ann, session: ann })
    await settled()
    await flow.onSignOut()
    expect(flow.account.value).toBeUndefined()
    expect(account.state.session).toBeUndefined()
  })

  it('forgets the account also when the backend can’t be reached', async () => {
    const { account, flow } = setup({ remembered: ann, session: ann, backend: { ok: false, reason: 'unavailable', retryAfterSeconds: 60 } })
    await flow.onSignOut()
    expect(flow.account.value).toBeUndefined()
    expect(account.remembered()).toBeUndefined()
  })
})

describe('useAccountFlow: Delete account (ticket 0082)', () => {
  it('asks first, and deletes nothing when the person cancels', async () => {
    const { account, flow, dialogs } = setup({ remembered: ann, session: ann })
    await settled()
    flow.onRequestDeleteAccount()
    expect(dialogs.open.value).toBe('delete-account')
    flow.onCancelDeleteAccount()
    expect(dialogs.open.value).toBeUndefined()
    expect(account.state.session).toEqual(ann)
    expect(flow.account.value).toEqual(ann)
  })

  it('asks nothing on a Guest’s device', () => {
    const { flow, dialogs } = setup()
    flow.onRequestDeleteAccount()
    expect(dialogs.open.value).toBeUndefined()
  })

  it('once confirmed, deletes the account, makes the device a Guest’s and says so', async () => {
    const { account, flow, dialogs, showToast } = setup({ remembered: ann, session: ann })
    await settled()
    flow.onRequestDeleteAccount()
    await flow.onConfirmDeleteAccount()
    expect(dialogs.open.value).toBeUndefined()
    expect(account.state.session).toBeUndefined()
    expect(account.remembered()).toBeUndefined()
    expect(flow.account.value).toBeUndefined()
    expect(showToast).toHaveBeenCalledWith('account-deleted', en.account.deleted, 'success')
  })

  it('says the deletion could not be confirmed, and keeps the device signed in', async () => {
    const { account, flow, showToast } = setup({ remembered: ann, session: ann })
    await settled()
    vi.spyOn(account, 'deleteAccount').mockResolvedValue({ ok: false, reason: 'unconfirmed' })
    flow.onRequestDeleteAccount()
    await flow.onConfirmDeleteAccount()
    expect(flow.account.value).toEqual(ann)
    expect(showToast).toHaveBeenCalledWith('account-deleted', en.account.deleteUnconfirmed, 'info')
  })

  it('asks the backend once for two quick presses of the confirm', async () => {
    const { account, flow } = setup({ remembered: ann, session: ann })
    await settled()
    const deleting = vi.spyOn(account, 'deleteAccount')
    flow.onRequestDeleteAccount()
    await Promise.all([flow.onConfirmDeleteAccount(), flow.onConfirmDeleteAccount()])
    expect(deleting).toHaveBeenCalledTimes(1)
  })

  it('keeps the account and says when to try again when the backend can’t delete now, or there is no internet', async () => {
    const { account, flow, showToast } = setup({ remembered: ann, session: ann })
    await settled()
    account.state.backend = { ok: false, reason: 'unavailable', retryAfterSeconds: 120 }
    flow.onRequestDeleteAccount()
    await flow.onConfirmDeleteAccount()
    expect(flow.account.value).toEqual(ann)
    expect(showToast).toHaveBeenLastCalledWith('account-unavailable', 'Deleting the account is temporarily unavailable. Try again in 2 min.', 'warning')
    account.state.backend = { ok: false, reason: 'offline' }
    await flow.onConfirmDeleteAccount()
    expect(showToast).toHaveBeenLastCalledWith('account-unavailable', en.account.deleteOffline, 'warning')
  })

  it('says to sign in again when the session had already ended, since nothing could be deleted', async () => {
    const { flow, showToast } = setup({ remembered: ann })
    flow.onRequestDeleteAccount()
    await flow.onConfirmDeleteAccount()
    expect(flow.account.value).toBeUndefined()
    expect(showToast).toHaveBeenCalledWith('account-deleted', en.account.deleteSignedOut, 'info')
  })
})
