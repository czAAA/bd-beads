import { afterEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import type { NotesFile } from '../domain/notesFile'
import { fakeFeedback } from '../testUtils/fakeFeedback'
import { mountAt, unmountAll, type FitLocale } from '../testUtils/browserFit'
import { turnToSection } from '../testUtils/homepageSection'
import { settleForMeasuring } from '../testUtils/textFitInPage'
import HomePage from './HomePage.vue'

// On a big screen (from 1920 × 1200, zoom 100% or less; ticket 1329) Welcome is two halves with What's new open beside it,
// and the coffee screen a story page beside its grouped list; anywhere else both are as before.
const LOCALES: readonly FitLocale[] = ['en', 'ru', 'uk', 'be', 'zh', 'es', 'pl']
const NOTES: NotesFile = {
  version: '2.1.2',
  releases: [],
  notes: [{ name: '2026-12-04-0003', version: '2.1.2', date: '2026-12-04', kind: 'fixed', line: 'A line of the notes' }],
}

afterEach(() => {
  unmountAll()
  localStorage.clear()
})

async function open(width: number, height: number, projectCount = 0, locale: FitLocale = 'en', notes = async () => NOTES as NotesFile | null) {
  const { root } = await mountAt(HomePage, { projectCount, feedback: fakeFeedback(), notes }, { locale, width })
  // Mounting sets the viewport's height, so the screen's own is set after.
  await page.viewport(width, height)
  await settleForMeasuring()
  return root
}
const box = (root: Element, id: string) => root.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect()
const has = (root: Element, id: string) => root.querySelector(`[data-testid="${id}"]`) !== null
/** What's new beside Welcome, which only a big screen draws in Welcome's section. */
const besideWelcome = (root: Element) => root.querySelector('[data-testid="homepage-section-welcome"] [data-testid="homepage-whats-new"]')

describe('Welcome and the coffee screen on a big screen (ticket 1329)', () => {
  for (const [width, height] of [[2560, 1440], [1920, 1200]] as const) {
    it(`draws Welcome as two halves at ${width} × ${height}, for a new visitor and for one with Projects`, async () => {
      for (const projectCount of [0, 3]) {
        const root = await open(width, height, projectCount)
        const welcome = box(root, 'homepage-welcome')
        const main = root.querySelector('.welcome__main')!.getBoundingClientRect()
        const beside = box(root, 'homepage-whats-new')
        expect(main.width).toBeCloseTo(beside.width, 0)
        expect(beside.height, 'as tall as the section').toBeCloseTo(welcome.height, 0)
        expect(has(root, projectCount ? 'welcome-open-editor' : 'welcome-make-first')).toBe(true)
        expect(has(root, projectCount ? 'welcome-saved-projects' : 'welcome-start-from-starter')).toBe(true)
        expect(besideWelcome(root)!.querySelector('button.whats-new__head'), 'its head is no button').toBeNull()
        expect(root.querySelectorAll('[data-testid="homepage-release-note"]')).toHaveLength(1)
        const section = root.querySelector('[data-testid="homepage-section-welcome"]')!
        expect(section.scrollHeight).toBeLessThanOrEqual(section.clientHeight + 1)
        unmountAll()
      }
    })

    it(`draws the coffee screen as a story page at ${width} × ${height}`, async () => {
      const root = await open(width, height)
      await turnToSection(root, 'coffee')
      const band = box(root, 'homepage-coffee-band')
      const list = box(root, 'homepage-promises')
      expect(band.width / list.width).toBeCloseTo(5 / 7, 1)
      expect(root.querySelectorAll('[data-testid^="homepage-promise-"]')).toHaveLength(9)
      expect(has(root, 'homepage-coffee-promises'), 'no chips in the band').toBe(false)
      expect(root.querySelector('[data-testid="homepage-section-coffee"] [data-testid="homepage-whats-new"]')!.getBoundingClientRect().top).toBeGreaterThan(Math.max(band.bottom, list.bottom))
      // The left panel's edge stays where Welcome's was.
      await turnToSection(root, 'welcome')
      expect(root.querySelector('.welcome__main')!.getBoundingClientRect().left).toBeCloseTo(band.left, 0)
    })
  }

  it('leaves the body empty while the notes are read', async () => {
    const root = await open(2560, 1440, 0, 'en', () => new Promise(() => {}))
    expect(besideWelcome(root)!.querySelector('[data-testid="homepage-whats-new-notes"]')!.children.length).toBe(0)
  })

  it('shows the new line when the notes can\'t be read', async () => {
    const root = await open(2560, 1440, 0, 'en', async () => null)
    expect(root.querySelector('[data-testid="homepage-whats-new-unreadable"]')?.textContent).toBe(
      "The notes couldn't be loaded. Open Every change to read them.",
    )
  })

  it('keeps today\'s layouts on a smaller screen and when zoomed in', async () => {
    for (const [width, height] of [[1920, 1080], [1440, 900]] as const) {
      const root = await open(width, height)
      expect(besideWelcome(root), `Welcome at ${width} × ${height}`).toBeNull()
      await turnToSection(root, 'coffee')
      expect(has(root, 'homepage-coffee-promises'), `coffee at ${width} × ${height}`).toBe(true)
      unmountAll()
    }
    localStorage.setItem('openbeads:homepage-zoom', '110')
    const root = await open(2560, 1440)
    expect(besideWelcome(root)).toBeNull()
    expect(root.querySelector('.homepage__section--big')).toBeNull()
  })

  for (const locale of LOCALES) {
    it(`fits both sections at 1920 × 1200 in ${locale}`, async () => {
      const root = await open(1920, 1200, 3, locale)
      for (const id of ['welcome', 'coffee'] as const) {
        await turnToSection(root, id)
        const section = root.querySelector(`[data-testid="homepage-section-${id}"]`)!
        expect(section.scrollWidth, `${id} sideways`).toBeLessThanOrEqual(section.clientWidth + 1)
        expect(section.scrollHeight, `${id} tall`).toBeLessThanOrEqual(section.clientHeight + 1)
      }
    }, 60000)
  }
})
