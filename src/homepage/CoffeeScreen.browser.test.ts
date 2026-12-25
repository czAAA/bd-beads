import { afterEach, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { FIT_LOCALES, misfitsNow, mountAt, type FitLocale } from '../testUtils/browserFit'
import type { NotesFile, NotesFileNote } from '../domain/notesFile'
import type { AppUpdates } from '../services/offlineShell'
import { fakeFeedback } from '../testUtils/fakeFeedback'
import { turnToSection } from '../testUtils/homepageSection'
import { settleForMeasuring } from '../testUtils/textFitInPage'
import { tokenPx } from '../testUtils/tokenPx'
import HomePage from './HomePage.vue'

// Only Buy me a coffee opens the coffee page (ticket 1485): the cup, on the sheet the chart, does nothing.
const middle = (element: Element) => {
  const box = element.getBoundingClientRect()
  return [box.left + box.width / 2, box.top + box.height / 2] as const
}
const linkAt = ([x, y]: readonly [number, number]) => document.elementFromPoint(x, y)?.closest('a, button') ?? null

const note = (name: string, version: string, kind: NotesFileNote['kind'], line: string): NotesFileNote => ({ name, version, date: name.slice(0, 10), kind, line })
/** What's new's notes, as long as the canvas's: every kind in one block, a release between blocks (ticket 1047). */
const NOTES: NotesFile = {
  version: '2.1.2',
  releases: [{ version: '1.0.0', date: '2026-11-20' }, { version: '2.0.0', date: '2026-12-01' }],
  notes: [
    note('2026-12-04-0003', '2.1.2', 'fixed', 'На большой рамке «Ряд готов» срабатывает сразу, как и каждый шаг по полосе прогресса'),
    note('2026-12-03-0002', '2.1.1', 'changed', 'Подложка и контур детали теперь выходят на бисеринку за её крайние бусины, и там видна сетка'),
    note('2026-12-02-0001', '2.1.0', 'new', 'При увеличении штамп рамки называет её бисер, даёт кнопку «Изменить» и считает бисеринки каждого цвета'),
    note('2026-11-28-0000', '1.2.0', 'new', 'На холсте панель отражения предлагает любое число осей'),
  ],
}

/** A newer Build waiting for Reload with a note of each kind, as long as the canvas's (ticket 1049). */
const WAITING: AppUpdates = {
  onReady: (_locale, listener) => {
    listener({
      version: '2.2.1',
      notes: [
        note('2026-12-05-0006', '2.2.1', 'fixed', 'На большой рамке «Ряд готов» срабатывает сразу, как и каждый шаг по полосе прогресса'),
        note('2026-12-05-0005', '2.2.0', 'new', 'При увеличении штамп рамки называет её бисер, даёт кнопку «Изменить» и считает бисеринки'),
        note('2026-12-04-0004', '2.1.3', 'changed', 'Подложка и контур детали теперь выходят на бисеринку за её крайние бусины'),
      ],
    })
    return () => {}
  },
  apply: () => {},
}

/** The Homepage turned to the coffee screen: its layout answers to the box's width (the `homepage` container). */
async function coffeeAt(width: number, locale: FitLocale = 'en', updates?: AppUpdates): Promise<Element> {
  const { root } = await mountAt(HomePage, { projectCount: 0, feedback: fakeFeedback(), notes: async () => NOTES, updates }, { locale, width })
  await turnToSection(root, 'coffee')
  return root.querySelector('[data-testid="homepage-coffee"]')!
}

describe('CoffeeScreen, clicked', () => {
  for (const width of [1280, 390]) {
    it(`opens the Coffee link from the button, and not from the cup, at ${width}px`, async () => {
      const root = await coffeeAt(width)
      const button = root.querySelector('[data-testid="homepage-coffee-button"]')!
      button.scrollIntoView({ block: 'center' })
      expect(linkAt(middle(button))).toBe(button)
      const cup = root.querySelector(width > 480 ? '[data-testid="homepage-coffee-chart"]' : '[data-testid="coffee-cup"]')!
      cup.scrollIntoView({ block: 'center' })
      expect(linkAt(middle(cup))).toBeNull()
    })
  }
})

const box = (root: Element, selector: string) => root.querySelector(selector)!.getBoundingClientRect()
/** How many columns the legend stands in: its rows' distinct lefts. */
const columns = (root: Element) => new Set([...root.querySelectorAll('[data-testid^="homepage-coffee-promise-"]')].map((row) => Math.round(row.getBoundingClientRect().left))).size

describe('The pattern sheet at its widths (ticket 1485)', () => {
  for (const [width, wide] of [[1366, true], [1180, true], [1024, false], [820, false], [500, false]] as const) {
    it(`at ${width}px: the chart ${wide ? 'beside' : 'over'} the words`, async () => {
      const root = await coffeeAt(width)
      const chart = box(root, '[data-testid="homepage-coffee-chart"]')
      const heading = box(root, '.coffee-sheet__heading')
      if (wide) expect(chart.right).toBeLessThanOrEqual(heading.left)
      else expect(chart.bottom).toBeLessThanOrEqual(heading.top)
      expect(columns(root)).toBe(wide || width < 640 ? 1 : 2)
    })
  }

  for (const locale of FIT_LOCALES) {
    for (const width of [1366, 1180, 820, 500]) {
      it(`${locale} at ${width}px: nothing cut off, nothing past the sheet`, async () => {
        const root = await coffeeAt(width, locale)
        await settleForMeasuring()
        const sheet = box(root, '[data-testid="homepage-coffee-sheet"]')
        const parts = root.querySelectorAll('.coffee-sheet__heading, [data-testid^="homepage-coffee-promise-"], [data-testid="homepage-coffee-chart"], .app-button, .whats-new__head')
        for (const part of parts) {
          const shown = part.getBoundingClientRect()
          // What's new's closed notes aren't drawn.
          if (!shown.width) continue
          expect(shown.left >= sheet.left && shown.right <= sheet.right, `${part.textContent} within the sheet`).toBe(true)
        }
        const section = root.closest<HTMLElement>('[data-testid="homepage-section-coffee"]')!
        expect(section.scrollWidth, 'no sideways scroll').toBeLessThanOrEqual(section.clientWidth)
        expect((await misfitsNow()).filter((misfit) => misfit.includes('coffee') || misfit.includes('whats-new'))).toEqual([])
      })
    }
  }

  it("brings What's new, opened by \"Update ready\", into view under the last row", async () => {
    const { root } = await mountAt(HomePage, { projectCount: 0, feedback: fakeFeedback(), notes: async () => NOTES, atWhatsNew: true }, { locale: 'en', width: 1180 })
    await settleForMeasuring()
    const fold = root.querySelector('[data-testid="homepage-whats-new"]')!
    const section = root.querySelector('[data-testid="homepage-section-coffee"]')!.getBoundingClientRect()
    expect(fold.querySelector('[data-testid="homepage-release-note"]')).not.toBeNull()
    expect(fold.getBoundingClientRect().top).toBeGreaterThanOrEqual(section.top - 1)
    expect(fold.getBoundingClientRect().top).toBeLessThan(section.bottom)
  })
})

describe("What's new at its widths (tickets 0824, 0880, 1047, 1049)", () => {
  for (const locale of FIT_LOCALES) {
    for (const width of [1280, 820, 390]) {
      it(`${locale} at ${width}: the last row of the sheet, or under the band; open, the kind labels in one column, each line beside its label, the waiting box's chip and Reload inside it, nothing cut off`, async () => {
        const root = await coffeeAt(width, locale, WAITING)
        const fold = root.querySelector('[data-testid="homepage-whats-new"]')!.getBoundingClientRect()
        const over = root.querySelector(width > 480 ? '[data-testid="homepage-coffee-sheet"]' : '[data-testid="homepage-coffee-band"]')!.getBoundingClientRect()
        // The sheet's own edge is inside its width.
        expect(Math.abs(fold.width - over.width), 'as wide as the sheet or the band').toBeLessThanOrEqual(2)
        if (width <= 480) expect(fold.top).toBeGreaterThan(over.bottom)
        const head = root.querySelector<HTMLElement>('[data-testid="homepage-whats-new-toggle"]')!
        expect(head.getBoundingClientRect().height, 'a hit target').toBeGreaterThanOrEqual(tokenPx(head, '--touch-target') - 0.5)
        head.click()
        await settleForMeasuring()
        const rows = [...root.querySelectorAll('[data-testid="homepage-release-note"]')]
        expect(rows, 'the waiting box’s three, then the blocks’ four').toHaveLength(7)
        const waiting = root.querySelector('[data-testid="homepage-whats-new-waiting"]')!.getBoundingClientRect()
        expect(waiting.right, 'the box within the fold').toBeLessThanOrEqual(fold.right)
        for (const part of ['.whats-new__arrives', '[data-testid="homepage-whats-new-reload"]']) {
          const shown = root.querySelector(part)!.getBoundingClientRect()
          expect(shown.right, `${part} within the box`).toBeLessThanOrEqual(waiting.right)
          expect(shown.bottom, `${part} within the box`).toBeLessThanOrEqual(waiting.bottom)
        }
        const labels = rows.map((row) => row.querySelector('[data-testid="kind-label"]')!.getBoundingClientRect())
        const lines = rows.map((row) => row.querySelector('.whats-new__line')!.getBoundingClientRect())
        expect(new Set(lines.map((line) => Math.round(line.left))).size, 'the lines start in one column').toBe(1)
        for (const [i, label] of labels.entries()) {
          expect(label.right, `row ${i + 1}'s line beside its label`).toBeLessThanOrEqual(lines[i].left)
          expect(Math.abs(label.left - labels[0].left), 'the labels in one column').toBeLessThanOrEqual(1)
          expect(lines[i].right, `row ${i + 1} within the fold`).toBeLessThanOrEqual(fold.right)
        }
        const history = root.querySelector('[data-testid="homepage-history"]')!
        history.scrollIntoView({ block: 'center' })
        expect(linkAt(middle(history))).toBe(history)
        expect(getComputedStyle(history).textDecorationLine, 'underlined at rest').toBe('underline')
        expect((await misfitsNow()).filter((misfit) => misfit.includes('whats-new') || misfit.includes('kind-label')), 'nothing of What\'s new cut off').toEqual([])
      })
    }
  }
})

const ZOOM_KEY = 'openbeads:homepage-zoom'
afterEach(() => localStorage.removeItem(ZOOM_KEY))

// On a phone, Open source's and Say hello's actions keep to their rows (ticket 0880), on the narrowest under the whole
// row: a long label is wider than the words beside the icon tile.
describe("A phone's actions", () => {
  for (const locale of FIT_LOCALES) {
    for (const width of [390, 357, 341, 320]) {
      it(`keep to their rows, ${locale} at ${width}px`, async () => {
        const root = await coffeeAt(width, locale)
        const actions = [...root.querySelectorAll('[data-testid="homepage-promises"] .grouped-list__action > *')]
        expect(actions).toHaveLength(2)
        for (const action of actions) {
          const row = action.closest('li')!
          const inside = row.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(row).paddingRight)
          expect(action.getBoundingClientRect().right, `${action.textContent} within its row`).toBeLessThanOrEqual(inside + 0.5)
        }
      })
    }
  }
})

// The longer heading leaves no room for every step's name at tablet width: a hidden one must not take the pointer.
describe("The section bar's way to the coffee screen (ticket 1485)", () => {
  it('turns to it at a real click where its hidden name stands, at 820px in Russian', async () => {
    await page.viewport(820, 1180)
    const { root } = await mountAt(HomePage, { projectCount: 0, feedback: fakeFeedback() }, { locale: 'ru', width: 820 })
    await settleForMeasuring()
    const step = root.querySelector<HTMLElement>('[data-testid="section-step"][data-step="coffee"]')!
    await userEvent.click(step)
    expect(root.querySelector('.homepage__section--shown')!.getAttribute('data-testid')).toBe('homepage-section-coffee')
  })
})
