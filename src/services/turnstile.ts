// The script loads the first time a check is rendered, so a person who opens no form makes no outside request.

/** Public, not a secret; the one `wrangler.jsonc` gives both Workers. @internal Its test checks it against
 * `wrangler.jsonc`. */
export const TURNSTILE_SITE_KEY = '0x4AAAAAAFUZenzE5M2N5bxC'
const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const TOKEN_WAIT_MS = 20_000

/** The part of Cloudflare's API the app uses. */
interface TurnstileApi {
  render: (container: HTMLElement, options: Record<string, unknown>) => string
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
}

/** The script never loaded (a content blocker, a private DNS, no route to Cloudflare), told apart from a check that
 * ran and failed. */
export class CheckNotLoaded extends Error {
  constructor() {
    super('turnstile unavailable')
  }
}

/** `token` hands out one token (each is good for one request), giving up after 20 seconds unless it is `untimed`:
 * the caller then keeps its own clock. */
export interface Verification {
  token: (options?: { untimed?: boolean }) => Promise<string>
  dispose: () => void
}

let script: Promise<TurnstileApi> | undefined

/** A load that fails is tried again next time. */
function loadTurnstile(): Promise<TurnstileApi> {
  script ??= new Promise<TurnstileApi>((resolve, reject) => {
    const element = document.createElement('script')
    element.src = TURNSTILE_SCRIPT
    element.async = true
    element.onload = () => {
      const api = (window as unknown as { turnstile?: TurnstileApi }).turnstile
      if (api) resolve(api)
      else reject(new Error('turnstile missing'))
    }
    element.onerror = () => reject(new Error('turnstile unavailable'))
    document.head.append(element)
  }).catch((error: unknown) => {
    script = undefined
    throw error
  })
  return script
}

export interface VerifyOptions {
  /** A token solved for another form is refused where the route checks it. */
  action?: string
  /** Told as Cloudflare's widget starts asking the person something, and as it is done. */
  onAsks?: (asking: boolean) => void
}

/** Invisible unless Cloudflare asks the person something. One token is asked for at a time. */
export function verify(container: HTMLElement, { action, onAsks }: VerifyOptions = {}): Verification {
  let widgetId: string | undefined
  let api: TurnstileApi | undefined
  let ready: string | undefined
  let failed = false
  let notLoaded = false
  let waiting: { resolve: (token: string) => void; reject: (error: Error) => void } | undefined
  let disposed = false

  /** A token is spent once given out: the widget makes the next one, for a retry. */
  const take = (): string | undefined => {
    const token = ready
    ready = undefined
    if (token !== undefined && api && widgetId !== undefined) api.reset(widgetId)
    return token
  }
  const answer = () => {
    if (!waiting) return
    const { resolve, reject } = waiting
    if (ready !== undefined) resolve(take()!)
    else if (failed) reject(notLoaded ? new CheckNotLoaded() : new Error('turnstile failed'))
    else return
    waiting = undefined
  }

  const start = () =>
    loadTurnstile().then(
      (loaded) => {
        if (disposed || api) return
        api = loaded
        widgetId = loaded.render(container, {
          sitekey: TURNSTILE_SITE_KEY,
          ...(action ? { action } : {}),
          appearance: 'interaction-only',
          callback: (token: string) => {
            failed = false
            ready = token
            answer()
          },
          'error-callback': () => {
            failed = true
            notLoaded = false
            answer()
          },
          'expired-callback': () => void take(),
          'before-interactive-callback': () => onAsks?.(true),
          'after-interactive-callback': () => onAsks?.(false),
        })
      },
      () => {
        failed = true
        notLoaded = true
        answer()
      },
    )
  void start()

  return {
    token: ({ untimed = false } = {}) => {
      if (ready !== undefined) return Promise.resolve(take()!)
      if (failed) {
        // Asked again after a failure: start the widget over (or load it again) and wait for its next answer.
        failed = false
        notLoaded = false
        if (api && widgetId !== undefined) api.reset(widgetId)
        else void start()
      }
      return new Promise<string>((resolve, reject) => {
        const entry = { resolve, reject }
        waiting = entry
        answer()
        if (untimed) return
        setTimeout(() => {
          if (waiting !== entry) return
          waiting = undefined
          reject(new Error('turnstile timed out'))
        }, TOKEN_WAIT_MS)
      })
    },
    dispose: () => {
      disposed = true
      if (api && widgetId !== undefined) api.remove(widgetId)
    },
  }
}
