import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import type { Article } from '../domain/academyArticle'
import { ru } from '../i18n/ru'
import { loadLocale, useI18n } from '../i18n/useI18n'
import AcademyIndex from './AcademyIndex.vue'
import type { ShownArticle } from './articles'

/** A synthetic Article filed as `category`. */
const shown = (slug: string, category: Article['category'], readTime = 4): ShownArticle => ({
  slug,
  fallback: false,
  article: { title: `Title of ${slug}`, lead: '', category, readTime, order: 0, blocks: [] },
})

const ARTICLES = [
  shown('draw-a-cuff', { kind: 'pattern-to-piece', stage: 1, technique: 'all' }),
  shown('weave-peyote', { kind: 'pattern-to-piece', stage: 3, technique: 'peyote' }, 12),
  shown('weave-loom', { kind: 'pattern-to-piece', stage: 3, technique: 'loom' }),
  shown('first-row', { kind: 'app', area: 'start', icon: 'pencil' }, 2),
  shown('save-it', { kind: 'app', area: 'keep', icon: 'save' }),
]

const index = (chosen?: 1 | 2 | 3 | 4) => mount(AcademyIndex, { props: { articles: ARTICLES, chosen } })

afterEach(() => useI18n().setLocale('en'))

describe('the Academy’s index (ticket 1394)', () => {
  it('has the hero: the title, its line, and the search field labelled by its placeholder', () => {
    const wrapper = index()
    expect(wrapper.get('h1').text()).toBe('Academy')
    expect(wrapper.text()).toContain('Learn the app, then weave your pattern into a piece.')
    const search = wrapper.get('[data-testid="academy-search"]')
    expect(search.attributes('placeholder')).toBe('Search the Academy')
    expect(search.attributes('aria-label')).toBe('Search the Academy')
  })

  it('heads each category with its count, From pattern to piece first', () => {
    expect(index().findAll('h2').map((head) => head.text())).toEqual(['From pattern to piece3 articles', 'The app2 articles'])
  })

  it('names each stage by its number, name and count, a stage with no article counting 0', () => {
    const stages = index().findAll('[data-testid^="academy-stage-"]').filter((stage) => stage.element.tagName === 'BUTTON')
    expect(stages.map((stage) => stage.attributes('aria-label'))).toEqual(['1 Draw, 1 article', '2 Export, 0 articles', '3 Weave, 2 articles', '4 Finish, 0 articles'])
    expect(stages.every((stage) => stage.find('svg[aria-hidden="true"]').exists())).toBe(true)
  })

  it('counts in each language’s plural forms', async () => {
    await loadLocale('ru')
    useI18n().setLocale('ru')
    const labels = index().findAll('button[data-testid^="academy-stage-"]').map((stage) => stage.attributes('aria-label'))
    expect(labels).toEqual([`1 ${ru.academy.stages[1]}, 1 статья`, `2 ${ru.academy.stages[2]}, 0 статей`, `3 ${ru.academy.stages[3]}, 2 статьи`, `4 ${ru.academy.stages[4]}, 0 статей`])
  })

  it('chooses a stage on a press, and none on a second press on the chosen one', async () => {
    const none = index()
    await none.get('[data-testid="academy-stage-3"]').trigger('click')
    expect(none.emitted('choose')).toEqual([[3]])
    const chosen = index(3)
    await chosen.get('[data-testid="academy-stage-3"]').trigger('click')
    await chosen.get('[data-testid="academy-stage-1"]').trigger('click')
    expect(chosen.emitted('choose')).toEqual([[undefined], [1]])
  })

  it('shows the chosen stage’s articles as cards under the path, and nothing for a stage with none', () => {
    expect(index().find('[data-testid="academy-stage-articles"]').exists()).toBe(false)
    const chosen = index(3)
    expect(chosen.get('[data-testid="academy-stage-3"]').attributes('aria-pressed')).toBe('true')
    const cards = chosen.findAll('[data-testid="academy-stage-articles"] [data-testid="academy-card"]')
    expect(cards.map((card) => card.find('.article-card__meta').text())).toEqual(['WeavePeyote12 min read', 'WeaveLoom4 min read'])
    expect(index(2).find('[data-testid="academy-stage-articles"]').exists()).toBe(false)
  })

  it('groups The app by area, showing only the areas with articles, each card with its icon and area chip', () => {
    const wrapper = index()
    expect(wrapper.findAll('h3').map((head) => head.text())).toEqual(['Start', 'Keep'])
    const card = wrapper.get('[data-testid="academy-area-start"] [data-testid="academy-card"]')
    expect(card.attributes('href')).toBe('/academy/first-row/')
    expect(card.find('[data-icon="pencil"]').exists()).toBe(true)
    expect(card.find('.article-card__title').text()).toBe('Title of first-row')
    expect(card.find('.article-card__meta').text()).toBe('Start2 min read')
  })

  it('marks an article for every technique All, and shows a piece of beads for a pattern-to-piece article', () => {
    const card = index(1).get('[data-testid="academy-stage-articles"] [data-testid="academy-card"]')
    expect(card.find('.article-meta__chip--technique').text()).toBe('All')
    expect(card.find('.bead-piece').exists()).toBe(true)
  })

  it('reaches every stage, then the chosen stage’s cards, then The app’s, in order', () => {
    const order = index(3)
      .findAll('button, a, input')
      .map((control) => control.attributes('href') ?? control.attributes('data-testid'))
    expect(order).toEqual([
      'academy-search',
      'academy-stage-1',
      'academy-stage-2',
      'academy-stage-3',
      'academy-stage-4',
      '/academy/weave-peyote/?stage=weave',
      '/academy/weave-loom/?stage=weave',
      '/academy/first-row/?stage=weave',
      '/academy/save-it/?stage=weave',
    ])
  })

  describe('searching (ticket 1395)', () => {
    const type = async (wrapper: ReturnType<typeof index>, text: string) => wrapper.get('[data-testid="academy-search"]').setValue(text)

    it('filters both categories as it is typed, keeping their heads with the counts of the results', async () => {
      const wrapper = index()
      await type(wrapper, 'WEAVE')
      expect(wrapper.findAll('h2').map((head) => head.text())).toEqual(['From pattern to piece2 articles'])
      expect(wrapper.findAll('[data-testid="academy-results"] [data-testid="academy-card"]')).toHaveLength(2)
      await type(wrapper, 'keep')
      expect(wrapper.findAll('h2').map((head) => head.text())).toEqual(['The app1 article'])
      expect(wrapper.findAll('h3').map((head) => head.text())).toEqual(['Keep'])
    })

    it('hides the stage path and the chosen stage’s cards while searching, and brings them back when it ends', async () => {
      const wrapper = index(3)
      await type(wrapper, 'title')
      expect(wrapper.find('[data-testid="academy-stage-3"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="academy-stage-articles"]').exists()).toBe(false)
      await type(wrapper, '')
      expect(wrapper.get('[data-testid="academy-stage-3"]').attributes('aria-pressed')).toBe('true')
      expect(wrapper.find('[data-testid="academy-stage-articles"]').exists()).toBe(true)
    })

    it('marks the matched words in a card’s title and chips', async () => {
      const wrapper = index()
      await type(wrapper, 'peyote')
      const card = wrapper.get('[data-testid="academy-card"]')
      expect(card.find('.article-meta__chip--technique mark').text()).toBe('Peyote')
      await type(wrapper, 'ti')
      expect(wrapper.get('.article-card__title mark').text()).toBe('Ti')
    })

    it('matches without regard to accents or case in another language', async () => {
      await loadLocale('ru')
      useI18n().setLocale('ru')
      const wrapper = index()
      await type(wrapper, 'ПЛЕТЕНИЕ')
      expect(wrapper.findAll('[data-testid="academy-card"]')).toHaveLength(2)
    })

    it('announces the count of the results politely, and nothing when there is no search', async () => {
      const wrapper = index()
      const announcer = wrapper.get('[data-testid="academy-search-announcer"]')
      expect(announcer.attributes('aria-live')).toBe('polite')
      expect(announcer.text()).toBe('')
      await type(wrapper, 'weave')
      expect(announcer.text()).toBe('2 articles')
    })

    it('says nothing matched, with the query, and clears the search from its link button', async () => {
      const wrapper = index()
      await type(wrapper, 'zzz')
      expect(wrapper.get('[data-testid="academy-empty"]').text()).toContain('No articles match “zzz”.')
      expect(wrapper.find('h2').exists()).toBe(false)
      await wrapper.get('[data-testid="academy-empty-clear"]').trigger('click')
      expect((wrapper.get('[data-testid="academy-search"]').element as HTMLInputElement).value).toBe('')
      expect(wrapper.find('[data-testid="academy-empty"]').exists()).toBe(false)
    })

    it('clears with its button or Escape, and puts the focus back in the field', async () => {
      const wrapper = mount(AcademyIndex, { props: { articles: ARTICLES }, attachTo: document.body })
      const field = wrapper.get('[data-testid="academy-search"]')
      expect(wrapper.find('[data-testid="academy-search-clear"]').exists()).toBe(false)
      await type(wrapper, 'weave')
      await wrapper.get('[data-testid="academy-search-clear"]').trigger('click')
      expect((field.element as HTMLInputElement).value).toBe('')
      expect(document.activeElement).toBe(field.element)
      await type(wrapper, 'weave')
      ;(field.element as HTMLInputElement).blur()
      await field.trigger('keydown', { key: 'Escape' })
      expect((field.element as HTMLInputElement).value).toBe('')
      expect(document.activeElement).toBe(field.element)
      wrapper.unmount()
    })
  })
})
