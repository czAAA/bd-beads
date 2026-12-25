import { afterEach, describe, expect, it } from 'vitest'
import type {} from '@vitest/browser-playwright'
import { cdp } from 'vitest/browser'
import { defineComponent, h } from 'vue'
import { framesOf } from '../domain/layerRecord'
import type { Project } from '../domain/project'
import { mountAt } from '../testUtils/browserFit'
import { settleForMeasuring } from '../testUtils/textFitInPage'
import ArticleDemo from './ArticleDemo.vue'
import { SEA_GLASS } from './seaGlass'

// The demos of "Draw a peyote bracelet" (ticket 1418), played for real: the Article's own `.demo.ts` on the homepage
// demo's editor, not a mock. Each ends with what its text says it does; Open editor from here takes the Project as it is.

const SLUG = 'draw-a-peyote-bracelet'

/** The Project Open editor from here takes: the last one it emitted. */
async function mountDemo(name: string, still: boolean) {
  const opened: Project[] = []
  const Page = defineComponent({ setup: () => () => h(ArticleDemo, { slug: SLUG, name, still, onOpen: (project: Project) => opened.push(project) }) })
  const { root } = await mountAt(Page, {}, { locale: 'en', width: 1024 })
  root.scrollIntoView()
  const snapshot = async () => {
    root.querySelector<HTMLElement>('[data-testid="academy-demo-open"]')!.click()
    await new Promise((resolve) => setTimeout(resolve, 50))
    return opened.at(-1)
  }
  return { root, snapshot }
}

/** Polls the Project Open editor from here takes until `done` holds of it. */
const until = (snapshot: () => Promise<Project | undefined>, done: (project: Project) => boolean) =>
  expect.poll(async () => { const project = await snapshot(); return !!project && done(project) }, { timeout: 60000, interval: 500 }).toBe(true)

const withMotion = (on: boolean) => cdp().send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: on ? 'no-preference' : 'reduce' }] })

/** A run holds no bead outside Sea glass (ticket 1482). */
const inSeaGlass = (project: Project) => {
  const three: string[] = Object.values(SEA_GLASS).map((color) => color.hex)
  return [...project.layers, ...framesOf(project)].flatMap(({ beads }) => Object.values(beads).flatMap((row) => Object.values(row))).every((hex) => three.includes(hex as string))
}

/** What each demo ends with, of the Project and of the editor's box. */
const DEMOS: Record<string, (project: Project, root: HTMLElement) => boolean> = {
  // Its steps in one run, to the PDF button. The four after it are the translations', until they follow the English.
  'draw-frame-export': (project, root) => framesOf(project).length === 1 && Object.values(framesOf(project)[0]!.beads).flatMap((row) => Object.keys(row)).length === 24 && !!root.querySelector('[data-testid="export-pdf"]'),
  // Peyote on Miyuki Delica 11/0, as Create Project makes it.
  setup: (project) => project.layers[0]!.technique === 'peyote' && project.layers[0]!.beadId === 'miyuki/delica/11-0' && project.layers[0]!.name !== 'Ring',
  // A color picked from the Palette and painted on the Canvas, no Frame yet.
  palette: (project) => framesOf(project).length === 0 && Object.keys(project.layers[0]!.beads).length > 0,
  // The drawing inside a Frame.
  frame: (project) => framesOf(project).length === 1 && Object.keys(framesOf(project)[0]!.beads).length > 0,
  // Export opened on the Frame's sheet, its PDF button there.
  export: (project, root) => framesOf(project).length === 1 && !!root.querySelector('[data-testid="export-pdf"]'),
}

describe('the demos of Draw a peyote bracelet', () => {
  afterEach(() => withMotion(false))

  for (const [name, done] of Object.entries(DEMOS)) {
    it(`${name}: its end state, shown at once with {still}`, async () => {
      await withMotion(true)
      const { root, snapshot } = await mountDemo(name, true)
      await until(snapshot, (project) => done(project, root))
      expect(inSeaGlass((await snapshot())!)).toBe(true)
    })
  }

  // The Article's column on a 320px phone: the editor's box is narrower than the screen.
  it('keeps the Export panel inside the editor on a narrow phone', async () => {
    const Page = defineComponent({ setup: () => () => h('div', { style: { width: '284px' } }, [h(ArticleDemo, { slug: SLUG, name: 'export', still: true })]) })
    const { root } = await mountAt(Page, {}, { locale: 'en', width: 320 })
    root.scrollIntoView()
    await expect.poll(() => root.querySelector('[data-testid="export-pdf"]'), { timeout: 60000 }).not.toBeNull()
    await settleForMeasuring()
    const editor = root.querySelector('[data-testid="inside-editor"]')!.getBoundingClientRect()
    const panel = root.querySelector('[data-testid="panel-dropdown"]')!.getBoundingClientRect()
    expect(panel.left).toBeGreaterThanOrEqual(editor.left)
    expect(panel.right).toBeLessThanOrEqual(editor.right)
  })

  for (const name of ['draw-frame-export', 'setup', 'frame', 'export']) {
    it(`${name}: played by the ghost hand, as a beader watches it`, { timeout: 90000 }, async () => {
      await withMotion(true)
      const { root, snapshot } = await mountDemo(name, false)
      await until(snapshot, (project) => DEMOS[name]!(project, root))
      expect(inSeaGlass((await snapshot())!)).toBe(true)
      expect(root.querySelector('[data-testid="academy-demo-pause"]')).not.toBeNull()
    })
  }
})
