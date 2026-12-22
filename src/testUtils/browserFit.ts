import { createApp, defineComponent, h, type Component } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { page } from 'vitest/browser'
import { TOOLTIP_HOLD_MS } from '../domain/hold'
import type { Locale } from '../domain/locale'
import { browserDevicePreferences } from '../services/devicePreferences'
import { measureOpenBubble } from './hoverInPage'
import { unexplainedFit } from './fitPending'
import { showLongestText, showRussian, type FitLocale } from './longestText'
import { MEASURE_ARGS, measureTextMisfits, settleForMeasuring, type TextMisfit } from './textFitInPage'

/** Only for `*.browser.test.ts`. */

export type { FitLocale, Locale, TextMisfit }

/** Text runs out where it is longest, so English and "longest", the most text any language puts in each place, stand
 * for all seven. The widths are the layout's breakpoint edges, not every device. */
export const FIT_LOCALES: readonly FitLocale[] = ['en', 'longest']
export const FIT_WIDTHS = [1280, 1024, 768, 390, 320] as const
/** Where a Tooltip has least room; a wider screen adds nothing it can fail on. */
export const TOOLTIP_WIDTH = 320

export interface Mounted {
  root: HTMLElement
  unmount: () => void
}

/** The `shell` container, as AppShell is, so its layout answers to the width as in the app. */
export const inShell = (component: Component, props: Record<string, unknown>): Component =>
  defineComponent({ setup: () => () => h('div', { style: { container: 'shell / inline-size', width: '100%' } }, [h(component, props)]) })

/** The tests are about width. */
const VIEWPORT_HEIGHT = 800

const mountedNow = new Set<Mounted>()

/** Run after each test by `browserSetup.ts`, so a failed assertion cannot leak into the next one. */
export function unmountAll(): void {
  for (const mounted of [...mountedNow]) mounted.unmount()
}

export async function mountAt(component: Component, props: Record<string, unknown>, { locale, width, text = true }: { locale: FitLocale; width: number; text?: boolean }): Promise<Mounted> {
  if (locale === 'longest') await showLongestText()
  else showRussian()
  // The language is one shared ref, read from storage once: setting storage again would leave the first test's language.
  browserDevicePreferences.get('locale').value = locale === 'longest' ? 'ru' : locale
  await resizeTo(width)
  const root = document.createElement('div')
  document.body.append(root)
  const app = createApp(component, props)
  app.mount(root)
  await settleForMeasuring()
  // A test that measures an empty page would pass for nothing.
  if (text && !root.textContent?.trim()) throw new Error('the component rendered no text')
  const mounted: Mounted = {
    root,
    unmount: () => {
      app.unmount()
      root.remove()
      mountedNow.delete(mounted)
    },
  }
  mountedNow.add(mounted)
  return mounted
}

/** One mount is tried at every width of a language. */
export async function resizeTo(width: number): Promise<void> {
  await page.viewport(width, VIEWPORT_HEIGHT)
  await settleForMeasuring()
  // A test that measures the wrong width would pass for nothing.
  if (window.innerWidth !== width) throw new Error(`the page is ${window.innerWidth}px wide, not ${width}px`)
}

/** By width: {} is a pass. */
export async function problemsAcrossWidths(widths: readonly number[], check: (width: number) => Promise<string[]>): Promise<Record<number, string[]>> {
  const found: Record<number, string[]> = {}
  for (const width of widths) {
    if (window.innerWidth !== width) await resizeTo(width)
    const problems = await check(width)
    if (problems.length > 0) found[width] = problems
  }
  return found
}

export async function misfitsNow(): Promise<string[]> {
  await settleForMeasuring()
  return measureTextMisfits(MEASURE_ARGS).map((misfit) => `${misfit.problem} ${misfit.element} "${misfit.text}" by ${misfit.pixels}px (${misfit.against})`)
}

/** Once the entries of `fitPending.ts` are taken out: [] is a pass. */
export async function fitProblems(name: string, locale: FitLocale, width: number): Promise<string[]> {
  return unexplainedFit(name, locale, width, await misfitsNow())
}

const LONG_PRESS_MS = TOOLTIP_HOLD_MS + 100

/** The clock is faked for the wait, as a real half second per Tooltip and language would triple the run. `triggers`
 * all open together. */
export function longPress(...triggers: HTMLElement[]): void {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    for (const trigger of triggers) trigger.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', isPrimary: true }))
    vi.advanceTimersByTime(LONG_PRESS_MS)
  } finally {
    vi.useRealTimers()
  }
}

type Way = 'hover' | 'focus' | 'long press'
const WAYS: [name: Way, open: (trigger: HTMLElement) => void, close: (trigger: HTMLElement) => void][] = [
  ['hover', (trigger) => trigger.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' })), (trigger) => trigger.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))],
  ['focus', (trigger) => trigger.dispatchEvent(new FocusEvent('focusin', { bubbles: true })), (trigger) => trigger.dispatchEvent(new FocusEvent('focusout'))],
  [
    'long press',
    () => {},
    (trigger) => {
      trigger.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch' }))
      trigger.dispatchEvent(new FocusEvent('focusout'))
    },
  ],
]

/** All three ways in English, hover alone in "longest": whether a Tooltip opens does not depend on the language,
 * only how much room its text needs. */
export const waysIn = (locale: FitLocale): readonly Way[] => (locale === 'en' ? WAYS.map(([way]) => way) : ['hover'])

/** Triggers are found by the page (`.app-tooltip`), so a Tooltip a component adds is checked with no list. */
export async function tooltipProblems(root: HTMLElement, ways: readonly Way[]): Promise<string[]> {
  // A trigger off the screen's side is reached by a swipe first.
  const onScreen = (trigger: HTMLElement) => {
    const box = trigger.getBoundingClientRect()
    return box.right > 0 && box.left < window.innerWidth
  }
  const triggers = [...root.querySelectorAll<HTMLElement>('.app-tooltip')].filter((trigger) => trigger.getClientRects().length > 0 && onScreen(trigger))
  triggers.forEach((trigger, index) => trigger.setAttribute('data-hover-probe', String(index)))
  const problems: string[] = []
  for (const [way, open, close] of WAYS.filter(([way]) => ways.includes(way))) {
    if (way === 'long press') longPress(...triggers)
    else for (const trigger of triggers) open(trigger)
    await vi.waitFor(() => { if (triggers.some((_, index) => !measureOpenBubble(index))) throw new Error('not all open yet') }, { timeout: 1000 }).catch(() => undefined)
    // A hover opens after its delay, and a bubble is placed a tick after it shows.
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined)))
    triggers.forEach((_, index) => {
      const bubble = measureOpenBubble(index)
      const name = triggers[index]!.querySelector('button, a, [role="button"]')?.getAttribute('data-testid') ?? triggers[index]!.textContent?.trim().slice(0, 30)
      if (!bubble) problems.push(`${way}: the Tooltip of ${name} did not open`)
      else for (const cut of bubble.cuts) problems.push(`${way}: the Tooltip of ${name} "${bubble.text}" is cut by ${cut.pixels}px (${cut.against})`)
    })
    for (const trigger of triggers) close(trigger)
  }
  return problems
}

/** Its name (as `fitPending.ts` knows it), props, and what a person does to it before the check. */
export type FitCase = [name: string, component: Component, props: Record<string, unknown>, act?: (root: HTMLElement) => Promise<void> | void]

/** Mounted once and tried at every width, and must fit its box at each, bar what `fitPending.ts` lists. */
export function describeFits(cases: FitCase[]): void {
  describe.each(cases)('%s text fit', (name, component, props, act) => {
    for (const locale of FIT_LOCALES) {
      it(`fits its box in ${locale} at ${FIT_WIDTHS.join(', ')}px`, async () => {
        const mounted = await mountAt(component, props, { locale, width: FIT_WIDTHS[0] })
        if (act) {
          await act(mounted.root)
          await settleForMeasuring()
        }
        const found = await problemsAcrossWidths(FIT_WIDTHS, async (width) => [
          // Where a Tooltip has least room; opening each in every language and width would add nothing a Tooltip can fail on.
          ...(width === TOOLTIP_WIDTH ? unexplainedFit(`${name} Tooltips`, locale, width, await tooltipProblems(mounted.root, waysIn(locale))).map((problem) => `hover text: ${problem}`) : []),
          ...(await fitProblems(name, locale, width)),
        ])
        expect(found).toEqual({})
      })
    }
  })
}
