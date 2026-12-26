import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { createProject } from '../domain/createProject'
import type { Article, Stage } from '../domain/academyArticle'
import { ru } from '../i18n/ru'
import { loadLocale, useI18n } from '../i18n/useI18n'
import AcademyArticle from './AcademyArticle.vue'
import type { ShownArticle } from './articles'

const DEMO = createProject({ name: 'Demo heart', technique: 'peyote', beadId: 'miyuki/delica/11-0', size: { unit: 'beads', width: 4, height: 4 } })
vi.mock('./demoProject', () => ({ demoProject: vi.fn(async () => DEMO) }))

const category: Article['category'] = { kind: 'pattern-to-piece', stage: 'draw', technique: 'all' }
const shown = (slug: string, order: number, fallback = false): ShownArticle => ({
  slug, fallback,
  article: { title: `Title of ${slug}`, lead: 'Lead', category, readTime: 3, order, blocks: [] },
})
const ALL = [shown('first', 1), shown('second', 2), shown('third', 3, true)]
const article = (slug: string, stage?: Stage) => mount(AcademyArticle, { props: { shown: ALL.find((one) => one.slug === slug)!, articles: ALL, editor: '/app/', stage } })

describe('an Article’s end (ticket 1396)', () => {
  it('has Back and Next tiles to its neighbours, keeping the chosen stage, Next on the right', () => {
    const wrapper = article('second', 'weave')
    const [back, next] = [wrapper.get('[data-testid="academy-tile-back"]'), wrapper.get('[data-testid="academy-tile-next"]')]
    expect(back.text()).toBe('BackTitle of first')
    expect(back.attributes('href')).toBe('/academy/first/?stage=weave')
    expect(next.text()).toBe('NextTitle of third')
    expect(next.attributes('lang')).toBe('en')
    expect(next.classes()).toContain('academy-article__tile--next')
  })

  it('has no Back on the first Article and no Next on the last', () => {
    expect(article('first').find('[data-testid="academy-tile-back"]').exists()).toBe(false)
    expect(article('first').find('[data-testid="academy-tile-next"]').exists()).toBe(true)
    expect(article('third').find('[data-testid="academy-tile-next"]').exists()).toBe(false)
  })
})

describe('an Article’s demo (tickets 1397, 1417)', () => {
  const withDemo: ShownArticle = { slug: 'with-demo', fallback: false, article: { ...ALL[0]!.article, blocks: [{ kind: 'paragraph', text: [{ kind: 'text', text: 'Before' }] }, { kind: 'demo', name: 'heart' }] } }
  const demoArticle = () => mount(AcademyArticle, { props: { shown: withDemo, articles: [withDemo], editor: '/app/' } })

  it('shows the demo where the article names it, and its Open editor from here opens a copy of its Project', async () => {
    const wrapper = demoArticle()
    await vi.dynamicImportSettled()
    await flushPromises()
    const demo = wrapper.get('[data-testid="academy-demo"]')
    expect(demo.element.previousElementSibling?.textContent).toBe('Before')
    expect(demo.get('[data-testid="academy-demo-body"]').attributes()).toHaveProperty('inert')
    await demo.get('[data-testid="academy-demo-open"]').trigger('click')
    expect(wrapper.emitted('openDemoCopy')).toEqual([[DEMO]])
  })

  it('has Try it in the editor open a copy of its demo’s Project, and a plain link where the article has no demo', async () => {
    const wrapper = demoArticle()
    const tryIt = wrapper.get('[data-testid="academy-try-editor"]')
    expect(tryIt.attributes('href')).toBeUndefined()
    await tryIt.trigger('click')
    await vi.dynamicImportSettled()
    await flushPromises()
    expect(wrapper.emitted('openDemoCopy')).toEqual([[DEMO]])
    const link = article('first').get('[data-testid="academy-try-editor"]')
    expect(link.attributes('href')).toBe('/app/')
    expect(link.attributes('target')).toBe('_self')
  })
})

// The English shown in another language, drawn from a made-up Article, as every written one is translated.
describe('an Article’s fallback (ticket 1396)', () => {
  it('shows the English article where the language has none, saying so in the language', async () => {
    await loadLocale('ru')
    useI18n().setLocale('ru')
    const wrapper = article('third')
    const line = wrapper.get('[data-testid="academy-untranslated"]')
    expect(line.text()).toBe(ru.academy.notTranslated)
    expect(line.attributes('lang')).toBe('ru')
    expect(wrapper.get('[data-testid="academy-article"]').attributes('lang')).toBe('en')
  })
})

describe('a picture enlarged (ticket 1523)', () => {
  const pictured: ShownArticle = {
    slug: 'pictured', fallback: false,
    article: {
      ...ALL[0]!.article,
      blocks: [
        { kind: 'heading', level: 2, text: [{ kind: 'text', text: 'The bead' }] },
        { kind: 'drawing', name: 'bead-sizes' },
        { kind: 'picture', file: 'a.webp', caption: '', marks: [{ step: 1, x: 1, y: 2, width: 3, height: 4 }] },
        { kind: 'picture', file: 'b.webp', caption: 'The chart' },
      ],
    },
  }

  it('opens each picture and Drawing in a dialog with its caption, else the heading it stands under, and Close shuts it', async () => {
    const wrapper = mount(AcademyArticle, { props: { shown: pictured, articles: [pictured], editor: '/app/' }, attachTo: document.body })
    const titles: string[] = []
    for (const button of wrapper.findAll('[data-testid="academy-enlarge"]')) {
      await button.trigger('click')
      await flushPromises()
      titles.push(wrapper.get('[data-testid="academy-enlarged"] h2').text())
      expect(wrapper.get('[data-testid="academy-enlarged-picture"]').html()).toContain(button.find('img').exists() ? button.get('img').attributes('src') : '1.6 mm')
      await wrapper.get('[data-testid="academy-enlarged-close"]').trigger('click')
      expect(wrapper.find('[data-testid="academy-enlarged"]').exists()).toBe(false)
    }
    expect(titles).toEqual(['The bead', 'The bead', 'The chart'])
    wrapper.unmount()
  })
})
