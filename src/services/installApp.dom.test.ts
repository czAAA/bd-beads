import { describe, expect, it, vi } from 'vitest'
import { createInstallApp, type InstallWindow } from './installApp'

const UA = {
  chrome: ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36', 'Google Inc.', 0],
  firefox: ['Mozilla/5.0 (Macintosh; Intel Mac OS X 14.0; rv:140.0) Gecko/20100101 Firefox/140.0', '', 0],
  iphone: ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148', 'Apple Computer, Inc.', 5],
  ipad: ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15', 'Apple Computer, Inc.', 5],
  safari: ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15', 'Apple Computer, Inc.', 0],
  oldSafari: ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Safari/605.1.15', 'Apple Computer, Inc.', 0],
} as const

function page(browser: keyof typeof UA, { standalone = false } = {}) {
  const events = new EventTarget()
  const [userAgent, vendor, maxTouchPoints] = UA[browser]
  const win = {
    addEventListener: events.addEventListener.bind(events),
    matchMedia: (query: string) => ({ matches: standalone && query === '(display-mode: standalone)' }) as MediaQueryList,
    navigator: { userAgent, vendor, maxTouchPoints },
  } satisfies InstallWindow
  return { events, app: createInstallApp(win) }
}

function offer(events: EventTarget) {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: vi.fn(() => Promise.resolve()) })
  events.dispatchEvent(event)
  return event
}

describe('installing the app (ticket 1385)', () => {
  it.each([
    ['chrome', 'none'],
    ['firefox', 'none'],
    ['iphone', 'ios'],
    ['ipad', 'ios'],
    ['safari', 'mac'],
    ['oldSafari', 'none'],
  ] as const)('on %s, with no dialog offered, the way is %s', (browser, way) => {
    expect(page(browser).app.way()).toBe(way)
  })

  it("holds the browser's dialog back and opens it on prompt, once", () => {
    const { events, app } = page('chrome')
    const changed = vi.fn()
    app.subscribe(changed)
    const event = offer(events)
    expect(event.defaultPrevented).toBe(true)
    expect(app.way()).toBe('prompt')
    app.prompt()
    app.prompt()
    expect(event.prompt).toHaveBeenCalledTimes(1)
    expect(app.way()).toBe('none')
    expect(changed).toHaveBeenCalledTimes(2)
  })

  it('has no way once the app is installed', () => {
    const { events, app } = page('chrome')
    offer(events)
    events.dispatchEvent(new Event('appinstalled'))
    expect(app.way()).toBe('none')
  })

  it.each([
    ['iphone', true],
    ['safari', true],
    ['chrome', false],
  ] as const)('running installed on %s has no way; a library of its own: %s', (browser, apart) => {
    const { app } = page(browser, { standalone: true })
    expect(app.way()).toBe('none')
    expect(app.installedApart()).toBe(apart)
    expect(page(browser).app.installedApart()).toBe(false)
  })
})
