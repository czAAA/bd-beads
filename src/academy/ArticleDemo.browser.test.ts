import { afterEach, describe, expect, it, vi } from 'vitest'
import type {} from '@vitest/browser-playwright'
import { cdp } from 'vitest/browser'
import { defineComponent, h } from 'vue'
import { beadsFromColors } from '../domain/canvas'
import { createProject } from '../domain/createProject'
import { firstFrameId, withLayer } from '../domain/layerRecord'
import { marginSheetPx } from '../rendering/projectRenderer'
import { mountAt } from '../testUtils/browserFit'
import ArticleDemo from './ArticleDemo.vue'

/** A peyote Frame 4 by 4, every bead filled: 16 to fill. */
const DEMO = (() => {
  const project = createProject({ technique: 'peyote', beadId: 'miyuki/delica/11-0', size: { unit: 'beads', width: 4, height: 4 } })
  return withLayer(project, firstFrameId(project), { beads: beadsFromColors(Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => '#c03030'))) })
})()
vi.mock('./demoProject', () => ({ demoProject: async () => DEMO }))
// 'palette' is a run: a script that notes it ran; any other name is a Project's.
const played = vi.hoisted(() => ({ names: [] as string[] }))
vi.mock('./demos', async (original) => ({
  ...(await original<typeof import('./demos')>()),
  demoKind: (_: string, name: string) => (name === 'palette' ? 'run' : 'canvas'),
  demoRun: async () => ({ default: async () => void played.names.push('ran'), project: (name: string) => withLayer(DEMO, firstFrameId(DEMO), { name }) }),
}))

/** A page taller than the screen, the demo in its middle, each bead's wait made short. */
const Page = defineComponent({
  setup: () => () =>
    h('div', { style: { '--academy-demo-step': '40ms' } }, [h('div', { style: { height: '2000px' } }), h(ArticleDemo, { slug: 'an-article', name: 'peyote-bracelet' }), h('div', { style: { height: '2000px' } })]),
})

const filled = (root: HTMLElement) => Number(root.querySelector('[data-testid="academy-demo-body"]')!.getAttribute('data-filled'))
const pause = (root: HTMLElement) => root.querySelector<HTMLElement>('[data-testid="academy-demo-pause"]')!
const pass = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** The browser tests run under reduced motion; a demo plays only with motion. */
const withMotion = (on: boolean) => cdp().send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: on ? 'no-preference' : 'reduce' }] })

// A demo plays only while it is on screen (ticket 1397; Academy card, Demo).
describe('an Article’s demo', () => {
  afterEach(() => withMotion(false))

  it('shows its end with reduced motion, with nothing to pause', async () => {
    const { root } = await mountAt(Page, {}, { locale: 'en', width: 1024 })
    await expect.poll(() => filled(root)).toBe(16)
    expect(root.querySelector('[data-testid="academy-demo-pause"]')).toBeNull()
    // The bar holds only Open editor from here, on the right.
    const bar = root.querySelector('[data-testid="academy-demo-bar"]')!.getBoundingClientRect()
    const open = root.querySelector('[data-testid="academy-demo-open"]')!.getBoundingClientRect()
    expect(open.right).toBeCloseTo(bar.right, 0)
  })

  it('is no wider than its Frame plus 16px, with the bar right under it, quiet and as wide', async () => {
    const { root } = await mountAt(Page, {}, { locale: 'en', width: 1024 })
    await expect.poll(() => filled(root)).toBe(16)
    const box = root.querySelector('[data-testid="academy-demo-body"]')!.getBoundingClientRect()
    const canvas = root.querySelector('canvas')!.getBoundingClientRect()
    const bar = root.querySelector('[data-testid="academy-demo-bar"]')!.getBoundingClientRect()
    const figure = root.querySelector('[data-testid="academy-demo"]') as HTMLElement
    expect(box.width).toBeLessThanOrEqual(canvas.width)
    // A small Frame is enlarged to the most, zoom 200%.
    const frameWidth = marginSheetPx(DEMO, firstFrameId(DEMO))!.footprint.width * 2
    expect(box.width).toBeLessThanOrEqual(frameWidth + 16 + 1)
    expect(box.width).toBeGreaterThan(frameWidth / 2)
    expect(bar.top).toBeCloseTo(box.bottom, 0)
    expect(bar.width).toBeCloseTo(box.width, 0)
    expect(figure.getAttribute('aria-label')).toBe('Demo: peyote bracelet')
    expect(getComputedStyle(figure).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    const open = root.querySelector('[data-testid="academy-demo-open"]')!.getBoundingClientRect()
    expect(open.right).toBeCloseTo(bar.right, 0)
  })

  it('plays when scrolled into view, pauses when scrolled away, and Play after the end starts again', async () => {
    await withMotion(true)
    const { root } = await mountAt(Page, {}, { locale: 'en', width: 1024 })
    await pass(300)
    expect(filled(root), 'still below the screen').toBe(0)

    root.querySelector('[data-testid="academy-demo"]')!.scrollIntoView({ block: 'center' })
    await expect.poll(() => filled(root)).toBeGreaterThan(0)

    window.scrollTo(0, 0)
    await pass(100)
    const away = filled(root)
    await pass(300)
    expect(filled(root), 'scrolled away, it waits').toBe(away)
    expect(away).toBeLessThan(16)

    root.querySelector('[data-testid="academy-demo"]')!.scrollIntoView({ block: 'center' })
    await expect.poll(() => filled(root), { timeout: 5000 }).toBe(16)
    expect(pause(root).textContent).toBe('Play')

    pause(root).click()
    await expect.poll(() => filled(root)).toBeLessThan(16)
    expect(pause(root).textContent).toBe('Pause')
  })
})

// A run of the editor (ticket 1417; Academy card, Demo): a `.demo.ts` beside the Article, played by the homepage demo's tour.
describe('an Article’s demo run of the editor', () => {
  afterEach(() => withMotion(false))

  const runs = played.names
  const RunPage = (still: boolean) => defineComponent({ setup: () => () => h(ArticleDemo, { slug: 'an-article', name: 'palette', still }) })

  it('shows its end at once with reduced motion or {still}, with nothing to pause', async () => {
    for (const still of [false, true]) {
      // Reduced motion for the first pass; motion on, so only {still} keeps it from playing, for the second.
      await withMotion(still)
      played.names.length = 0
      const { root } = await mountAt(RunPage(still), {}, { locale: 'en', width: 1024 })
      root.scrollIntoView()
      await expect.poll(() => runs.length, { timeout: 15000 }).toBe(1)
      expect(root.querySelector('[data-testid="academy-demo-pause"]')).toBeNull()
      expect(root.querySelector('[data-testid="academy-demo-body"]')!.hasAttribute('inert')).toBe(true)
    }
  })

  it('names the Frame of the script’s own Project as the app does, in the page’s language', async () => {
    const { root } = await mountAt(RunPage(true), {}, { locale: 'es', width: 1024 })
    root.scrollIntoView()
    await expect.poll(() => root.querySelector('[data-testid="margin-frame-name"]')?.textContent, { timeout: 15000 }).toBe('Marco 1')
  })

  it('plays with the ghost hand while on screen, and Pause stops it', async () => {
    await withMotion(true)
    played.names.length = 0
    const { root } = await mountAt(RunPage(false), {}, { locale: 'en', width: 1024 })
    root.scrollIntoView()
    await expect.poll(() => runs.length, { timeout: 15000 }).toBeGreaterThan(0)
    const button = root.querySelector<HTMLElement>('[data-testid="academy-demo-pause"]')!
    expect(button.textContent).toBe('Pause')
    // On the script's own Project, not the demo's library.
    expect(root.querySelector('[data-testid="academy-demo-body"]')!.textContent).toContain('Rows 1&2 of 8')
    button.click()
    await expect.poll(() => button.textContent).toBe('Play')
  })
})
