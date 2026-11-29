import { onScopeDispose, ref, watch, type Ref } from 'vue'
import { waitOf, type Account, type SignInNotice } from '../../domain/account'
import { fillBlanks } from '../../domain/fillBlanks'
import type { Translations } from '../../i18n/translations'
import type { AccountService, SignInUnavailable } from '../../services/account'
import { CheckNotLoaded, type Verification } from '../../services/turnstile'
import { loadingDelayMs } from '../ui/loadingDelay'
import type { MessageTone } from '../ui/useToasts'
import { useDialogs, type Dialogs } from './useDialogs'
import { useKeptSettings, type DeviceSettingControls } from './useKeptSettings'

/** What signing in needs from the app shell. */
export interface AccountFlowDeps {
  account: AccountService
  messages: () => Translations
  showToast: (id: string, text: string, tone?: MessageTone, action?: undefined, options?: { persistent?: boolean }) => void
  dismissToast: (id: string) => void
  /** Opens the Menu on its Account section, or straight on the Sign in Subpanel. */
  openMenu: (on: 'account' | 'sign-in') => void
  /** The panel sections folded on this device, by id (`usePanelSection`). */
  foldedSections: Ref<readonly string[]>
  /** The device's language and theme, which a signed-in person finds the same on all their devices
   * (ticket 1086): each as it shows now, and set the way the Menu sets it. */
  settings: DeviceSettingControls
  /** The shell's dialog registry, which shows "Delete your account?"; a test's flow makes its own. */
  dialogs?: Dialogs
}

/** The Account section's id among the Menu's folding sections. */
export const ACCOUNT_SECTION = 'menu:account'

/** How long a Turnstile token is used after it was given out: Cloudflare takes one for 300 seconds. */
const TOKEN_FRESH_MS = 240_000
/** The check's whole wait, from the press on the Google button, whatever was asked before it (ticket 1230). The time
 * Cloudflare is asking the person something does not count. */
const CHECK_LIMIT_MS = 20_000
/** How long the page may stay in view after it was sent to Google before the button works again (ticket 1230). */
const STILL_HERE_MS = 10_000
/** One toast for "unavailable" and "offline": showing it again replaces it (Message card). */
const UNAVAILABLE_TOAST = 'account-unavailable'
/** The toast that says how Delete account went. */
const DELETED_TOAST = 'account-deleted'
/** Back from Google: "Signing you in…" while who is signed in is asked, then, with no answer, that it could not be loaded. */
const SIGNING_IN_TOAST = 'account-signing-in'

/** Signing in from the Menu (ticket 0078; MenuPanel and SignIn cards): who is signed in on this device, the Sign in
 * Subpanel with its Google button, coming back from Google, and Sign out. A Guest's device asks the backend nothing
 * until Sign in is pressed; a signed-in one asks who it is as the app opens and as its tab comes back into view. */
export function useAccountFlow(deps: AccountFlowDeps) {
  /** The signed-in account, from what the device remembers until the backend answers; none is a Guest. */
  const account = ref<Account | undefined>(deps.account.remembered())
  /** Why the last try at signing in didn't sign the person in, said at the top of the Subpanel. */
  const refusal = ref<SignInNotice>()
  /** Whether Cloudflare's widget is asking the person something, which is rare: a line above it says what it is. */
  const checkAsks = ref(false)
  /** Between the press on the Google button and the page leaving for Google. */
  const leaving = ref(false)

  /** The Settings kept in step (ticket 1086): a Guest's stay on the device, a signed-in person's follow the account. */
  const keptSettings = useKeptSettings({
    account: deps.account,
    device: deps.settings,
    signedIn: () => account.value !== undefined,
    onSignedOut: () => (account.value = undefined),
  })

  /** Back from Google signed in, and the backend gave no answer yet on who: the Menu's Account section says so, in the
   * place of the Guest's Sign in row (ticket 1231). Cleared by the next answer. */
  const unloaded = ref(false)

  /** Asks the backend who is signed in, and takes the account's settings from the same answer. A session that ended
   * makes the device a Guest's quietly; with no answer (offline, the backend down) the remembered account stays as it
   * is. */
  async function check() {
    const takeSettings = keptSettings.asking()
    const answer = await deps.account.check()
    if (answer.state === 'signed-in') {
      account.value = answer.account
      takeSettings(answer.settings)
    } else if (answer.state === 'signed-out') account.value = undefined
    else keptSettings.sendWaiting()
    if (answer.state !== 'no-answer') unloaded.value = false
    return answer.state
  }

  /** Asks again for an account that signing in made but the backend has not told yet: as the tab comes into view and as
   * the Menu opens (ticket 1231). */
  function askAgain() {
    if (unloaded.value) void check()
  }

  /** Back from Google signed in: the Menu opens on the Account section, unfolded, to show who is signed in. */
  function showAccount() {
    deps.foldedSections.value = deps.foldedSections.value.filter((id) => id !== ACCOUNT_SECTION)
    deps.openMenu('account')
  }

  /** Back from Google signed in (ticket 1231): "Signing you in…" shows after `loading-delay` until who is signed in is
   * known; then the Menu opens on the Account section. With no answer in time the person is told that signing in worked
   * but the account could not be loaded, and the Menu shows that in place of the Guest's Sign in. */
  async function arrive() {
    const waiting = setTimeout(() => deps.showToast(SIGNING_IN_TOAST, deps.messages().account.signingIn, 'info', undefined, { persistent: true }), loadingDelayMs())
    const state = await check()
    clearTimeout(waiting)
    deps.dismissToast(SIGNING_IN_TOAST)
    if (state === 'no-answer' && !account.value) {
      unloaded.value = true
      deps.showToast(SIGNING_IN_TOAST, deps.messages().account.loadFailed, 'warning')
    } else showAccount()
  }

  const back = deps.account.takeReturn()
  if (back === 'signed-in') void arrive()
  // The Homepage's Create free account (ticket 0391): the Sign in Subpanel, or who is signed in when someone is.
  else if (back === 'sign-in') {
    if (account.value) void check().then(showAccount)
    else deps.openMenu('sign-in')
  } else if (back) {
    refusal.value = back
    deps.openMenu('sign-in')
  } else if (account.value) void check()

  let verification: Verification | undefined
  /** What asking the check for a token came to: the token, or why there is none (the script never loaded, or the check
   * failed). */
  type Given = { token: string; at: number } | { failed: 'not-loaded' | 'failed' }
  /** The check's token, asked for as the Subpanel opens so a press finds it ready. */
  let token: Promise<Given> | undefined
  /** Ends what a press on the Google button is waiting for or watching (ticket 1230): the Subpanel's closing calls it. */
  let endTry: (() => void) | undefined

  /** Asks the check for a token; its time is kept, since Cloudflare takes one for a while only. */
  function ask(from: Verification): Promise<Given> {
    // Untimed: the press keeps the one clock of 20 seconds, which stands still while Cloudflare asks the person.
    return from.token({ untimed: true }).then(
      (given): Given => ({ token: given, at: Date.now() }),
      (error: unknown): Given => ({ failed: error instanceof CheckNotLoaded ? 'not-loaded' : 'failed' }),
    )
  }

  function askToken(from: Verification) {
    token = ask(from)
  }

  /** `pending`, or `'timed-out'` once the check has taken `CHECK_LIMIT_MS` not counting the time it asked the person
   * something. `cancel` ends the wait with `'cancelled'`. */
  function withinCheckLimit<T>(pending: Promise<T>): { result: Promise<T | 'timed-out' | 'cancelled'>; stop: () => void } {
    let left = CHECK_LIMIT_MS
    let since = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    let end: (outcome: 'timed-out' | 'cancelled') => void = () => undefined
    const ended = new Promise<'timed-out' | 'cancelled'>((resolve) => (end = resolve))
    const run = () => {
      since = Date.now()
      timer = setTimeout(() => end('timed-out'), left)
    }
    const pause = () => {
      clearTimeout(timer)
      timer = undefined
      left -= Date.now() - since
    }
    if (!checkAsks.value) run()
    const stopWatching = watch(checkAsks, (asking) => (asking ? timer !== undefined && pause() : timer === undefined && run()), { flush: 'sync' })
    const stop = () => {
      stopWatching()
      clearTimeout(timer)
      end('cancelled')
    }
    return { result: Promise.race([pending, ended]), stop }
  }

  onScopeDispose(
    deps.account.onBackInView(() => {
      if (account.value) void check()
      else askAgain()
      // Back from Google by the browser's Back: the button works again, with a token of its own.
      if (leaving.value && verification) {
        endTry?.()
        leaving.value = false
        askToken(verification)
      }
    }),
  )

  /** The toast for what can't be done now: no internet, or the backend's own wait as the time. `words` are the
   * sign-in's lines by default, Delete account's for a deletion. */
  function sayUnavailable(why: SignInUnavailable, words = { offline: deps.messages().account.offline, unavailable: deps.messages().account.unavailable }) {
    const t = deps.messages().account
    if (why.reason === 'offline') return deps.showToast(UNAVAILABLE_TOAST, words.offline, 'warning')
    const wait = waitOf(why.retryAfterSeconds)
    const time = fillBlanks(wait.unit === 'minutes' ? t.waitMinutes : t.waitSeconds, { count: wait.count })
    deps.showToast(UNAVAILABLE_TOAST, fillBlanks(words.unavailable, { time }), 'warning')
  }

  /** A press on the Menu's Sign in: whether the Subpanel may open. When the backend can't be reached the row stays as
   * it is and the press shows a toast (ticket 0381's rule). */
  async function mayOpenSignIn(): Promise<boolean> {
    const answer = await deps.account.canSignIn()
    if (!answer.ok) sayUnavailable(answer)
    return answer.ok
  }

  /** Cloudflare's check in the open Subpanel, started as it opens; returns what the Subpanel calls as it closes. */
  function verifySignIn(container: HTMLElement): () => void {
    const started = deps.account.verify(container, (asking) => (checkAsks.value = asking))
    verification = started
    askToken(started)
    return () => {
      started.dispose()
      if (verification !== started) return
      endTry?.()
      verification = undefined
      token = undefined
      checkAsks.value = false
      refusal.value = undefined
    }
  }

  /** Continue with Google: waits for the check's token, asks for Google's address with it, and the page leaves for it.
   * The button is busy from the press on, and always comes back: the check has 20 seconds from the press, and a page
   * still here and in view 10 seconds after it left for Google is given up on (ticket 1230). */
  async function onContinueWithGoogle() {
    const from = verification
    if (!from || leaving.value) return
    leaving.value = true
    refusal.value = undefined
    const limit = withinCheckLimit(waitForToken(from))
    endTry = limit.stop
    const given = await limit.result
    limit.stop()
    endTry = undefined
    token = undefined
    if (verification !== from || given === 'cancelled') return void (leaving.value = false)
    if (given === 'timed-out' || 'failed' in given) {
      leaving.value = false
      refusal.value = given !== 'timed-out' && given.failed === 'not-loaded' ? 'checkNotLoaded' : 'failed'
      return askToken(from)
    }
    const result = await deps.account.startSignIn(given.token)
    if (verification !== from) return void (leaving.value = false)
    if (result.ok) return watchForStay(from)
    leaving.value = false
    if (result.reason === 'failed') refusal.value = 'failed'
    else sayUnavailable(result)
    // The token is spent either way: the next press finds a new one.
    askToken(from)
  }

  /** The token a press uses: the one asked as the Subpanel opened, or a fresh one when that one failed or is too old.
   * A script that never loaded stays so for this press: it is said at once. */
  async function waitForToken(from: Verification): Promise<Given> {
    const first = await token
    if (first && ('token' in first ? Date.now() - first.at < TOKEN_FRESH_MS : first.failed === 'not-loaded')) return first
    return ask(from)
  }

  /** The page was sent to Google and the button stays busy; when the page is still here and in view `STILL_HERE_MS`
   * later, the button works again with a new token. A tab out of view when the time ends is brought back by the
   * browser's return (`onBackInView`), so its hidden time never counts. */
  function watchForStay(from: Verification) {
    const timer = setTimeout(() => {
      endTry = undefined
      if (verification !== from || !leaving.value || !deps.account.inView()) return
      leaving.value = false
      refusal.value = 'googleDidNotOpen'
      askToken(from)
    }, STILL_HERE_MS)
    endTry = () => clearTimeout(timer)
  }

  /** Sign out, with no confirm: nothing on the device is lost. The device forgets the account at once, also when the
   * backend can't be reached. */
  async function onSignOut() {
    account.value = undefined
    await deps.account.signOut()
  }

  /** "Delete your account?" (ticket 0082; ConfirmDialogs card): asked before anything is deleted. */
  const deleting = (deps.dialogs ?? useDialogs()).flag('delete-account')
  /** Between the confirm and the backend's answer, so a second press asks the backend nothing. */
  const deletingNow = ref(false)

  function onRequestDeleteAccount() {
    if (account.value) deleting.value = true
  }

  function onCancelDeleteAccount() {
    deleting.value = false
  }

  /** Deletes the account. Once the backend says it is gone the device is a Guest's, with its Projects as they were;
   * when the backend can't be reached nothing changes and a toast says so. */
  async function onConfirmDeleteAccount() {
    if (deletingNow.value) return
    deletingNow.value = true
    const result = await deps.account.deleteAccount()
    deletingNow.value = false
    deleting.value = false
    const t = deps.messages().account
    if (result.ok) {
      account.value = undefined
      deps.showToast(DELETED_TOAST, t.deleted, 'success')
    } else if (result.reason === 'signed-out') {
      account.value = undefined
      deps.showToast(DELETED_TOAST, t.deleteSignedOut, 'info')
    } else if (result.reason === 'unconfirmed') {
      deps.showToast(DELETED_TOAST, t.deleteUnconfirmed, 'info')
    } else sayUnavailable(result, { offline: t.deleteOffline, unavailable: t.deleteUnavailable })
  }

  return {
    account,
    accountUnloaded: unloaded,
    askAgain,
    signInRefusal: refusal,
    signInAsks: checkAsks,
    signInLeaving: leaving,
    mayOpenSignIn,
    verifySignIn,
    onContinueWithGoogle,
    onSignOut,
    onRequestDeleteAccount,
    onCancelDeleteAccount,
    onConfirmDeleteAccount,
  }
}
