import { afterEach, describe, expect, it, vi } from 'vitest'
import type {} from '@vitest/browser-playwright'
import { cdp } from 'vitest/browser'
import { defineComponent, h } from 'vue'
import { beadsFromColors } from '../domain/canvas'
import { createProject } from '../domain/createProject'
import { firstFrameId, withLayer } from '../domain/layerRecord'
import { mountAt } from '../testUtils/browserFit'
import ArticleDemo from './ArticleDemo.vue'

/** A peyote Frame 4 by 4, every bead filled: 16 to fill. */
const DEMO = (() => {
  const project = createProject({ technique: 'peyote', beadId: 'miyuki/delica/11-0', size: { unit: 'beads', width: 4, height: 4 } })
  return withLayer(project, firstFrameId(project), { beads: beadsFromColors(Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => '#c03030'))) })
})()
vi.mock('./demoProject', () => ({ demoProject: async () => DEMO }))

/** A page taller than the screen, the demo in its middle, each bead's wait made short. */
const Page = defineComponent({
  setup: () => () =>
    h('div', { style: { '--academy-demo-step': '40ms' } }, [h('div', { style: { height: '2000px' } }), h(ArticleDemo, { slug: 'an-article', name: 'heart' }), h('div', { style: { height: '2000px' } })]),
})

const filled = (root: HTMLElement) => Number(root.querySelector('[data-testid="academy-demo-body"]')!.getAttribute('data-filled'))
const pause = (root: HTMLElement) => root.querySelector<HTMLElement>('[data-testid="academy-demo-pause"]')!
const pass = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** The browser tests run under reduced motion; a demo plays only with motion. */
const withMotion = (on: boolean) => cdp().send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: on ? 'no-preference' : 'reduce' }] })

// A live demo plays only while it is on screen (ticket 1397; Academy card, Live demo).
describe('an Article’s live demo', () => {
  afterEach(() => withMotion(false))

  it('shows its end with reduced motion, with nothing to pause', async () => {
    const { root } = await mountAt(Page, {}, { locale: 'en', width: 1024 })
    await expect.poll(() => filled(root)).toBe(16)
    expect(root.querySelector('[data-testid="academy-demo-pause"]')).toBeNull()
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
