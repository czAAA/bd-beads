import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import type { Article, Stage } from '../domain/academyArticle'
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
  shown('draw-a-cuff', { kind: 'pattern-to-piece', stage: 'draw', technique: 'all' }),
  shown('weave-peyote', { kind: 'pattern-to-piece', stage: 'weave', technique: 'peyote' }, 12),
  shown('weave-loom', { kind: 'pattern-to-piece', stage: 'weave', technique: 'loom' }),
  shown('first-row', { kind: 'app', area: 'start', icon: 'pencil', stage: 'draw' }, 2),
  shown('save-it', { kind: 'app', area: 'keep', icon: 'save' }),
]

const index = (chosen?: Stage) => mount(AcademyIndex, { props: { articles: ARTICLES, chosen } })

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

  it('shows every article on open, From pattern to piece first by Stage, then The app by area', () => {
    const wrapper = index()
    expect(wrapper.findAll('h2').map((head) => head.text())).toEqual(['From pattern to piece3 articles', 'The app2 articles'])
    expect(wrapper.findAll('h3').map((head) => head.text())).toEqual(['Draw1 article', 'Weave2 articles', 'Start1 article', 'Keep1 article'])
    expect(wrapper.findAll('[data-testid="academy-card"]')).toHaveLength(5)
  })

  it('names each stage by its name alone, its count only in its label and Tooltip, a stage with no article counting 0', () => {
    const wrapper = index()
    const stages = wrapper.findAll('button[data-testid^="academy-stage-"]')
    expect(stages.map((stage) => stage.attributes('aria-label'))).toEqual(['Draw, 2 articles', 'Export, 0 articles', 'Weave, 2 articles', 'Finish, 0 articles'])
    expect(stages.map((stage) => stage.text())).toEqual(['Draw', 'Export', 'Weave', 'Finish'])
    expect(stages.every((stage) => stage.find('svg[aria-hidden="true"]').exists())).toBe(true)
  })

  it('counts in each language’s plural forms', async () => {
    await loadLocale('ru')
    useI18n().setLocale('ru')
    const labels = index().findAll('button[data-testid^="academy-stage-"]').map((stage) => stage.attributes('aria-label'))
    expect(labels).toEqual([`${ru.academy.stages.draw}, 2 статьи`, `${ru.academy.stages.export}, 0 статей`, `${ru.academy.stages.weave}, 2 статьи`, `${ru.academy.stages.finish}, 0 статей`])
  })

  it('chooses a stage on a press, and none on a second press on the chosen one', async () => {
    const none = index()
    await none.get('[data-testid="academy-stage-weave"]').trigger('click')
    expect(none.emitted('choose')).toEqual([['weave']])
    const chosen = index('weave')
    await chosen.get('[data-testid="academy-stage-weave"]').trigger('click')
    await chosen.get('[data-testid="academy-stage-draw"]').trigger('click')
    expect(chosen.emitted('choose')).toEqual([[undefined], ['draw']])
  })

  it('filters both sections to the chosen stage, hiding the groups, sections and app articles without it', () => {
    const chosen = index('weave')
    expect(chosen.get('[data-testid="academy-stage-weave"]').attributes('aria-pressed')).toBe('true')
    expect(chosen.findAll('h2').map((head) => head.text())).toEqual(['From pattern to piece2 articles'])
    expect(chosen.findAll('h3').map((head) => head.text())).toEqual(['Weave2 articles'])
    expect(chosen.findAll('[data-testid="academy-card"] .article-card__meta').map((meta) => meta.text())).toEqual(['WeavePeyote12 min read', 'WeaveLoom4 min read'])
    const draw = index('draw')
    expect(draw.findAll('h2').map((head) => head.text())).toEqual(['From pattern to piece1 article', 'The app1 article'])
    expect(draw.findAll('h3').map((head) => head.text())).toEqual(['Draw1 article', 'Start1 article'])
    expect(index('export').findAll('h2')).toHaveLength(0)
  })

  it('groups The app by area, showing only the areas with articles, each card with its icon and area chip', () => {
    const wrapper = index()
    const card = wrapper.get('[data-testid="academy-area-start"] [data-testid="academy-card"]')
    expect(card.attributes('href')).toBe('/academy/first-row/')
    expect(card.find('[data-icon="pencil"]').exists()).toBe(true)
    expect(card.find('.article-card__title').text()).toBe('Title of first-row')
    expect(card.find('.article-card__meta').text()).toBe('Start2 min read')
  })

  it('marks an article for every technique All, and shows a piece of beads for a pattern-to-piece article', () => {
    const card = index('draw').get('[data-testid="academy-stage-group-draw"] [data-testid="academy-card"]')
    expect(card.find('.article-meta__chip--technique').text()).toBe('All')
    expect(card.find('.bead-piece').exists()).toBe(true)
  })

  it('reaches the search, the stages, then the cards in order', () => {
    const order = index('weave')
      .findAll('button, a, input')
      .map((control) => control.attributes('href') ?? control.attributes('data-testid'))
    expect(order).toEqual([
      'academy-search',
      'academy-stage-draw',
      'academy-stage-export',
      'academy-stage-weave',
      'academy-stage-finish',
      '/academy/weave-peyote/?stage=weave',
      '/academy/weave-loom/?stage=weave',
    ])
  })

  describe('searching (ticket 1395)', () => {
    const type = async (wrapper: ReturnType<typeof index>, text: string) => wrapper.get('[data-testid="academy-search"]').setValue(text)

    it('filters both categories as it is typed, keeping their heads with the counts of the results', async () => {
      const wrapper = index()
      await type(wrapper, 'WEAVE')
      expect(wrapper.findAll('h2').map((head) => head.text())).toEqual(['From pattern to piece2 articles'])
      expect(wrapper.findAll('[data-testid="academy-card"]')).toHaveLength(2)
      await type(wrapper, 'keep')
      expect(wrapper.findAll('h2').map((head) => head.text())).toEqual(['The app1 article'])
      expect(wrapper.findAll('h3').map((head) => head.text())).toEqual(['Keep1 article'])
    })

    it('keeps the stage path shown and pressable while searching, and narrows within the chosen stage', async () => {
      const wrapper = index('weave')
      await type(wrapper, 'peyote')
      expect(wrapper.get('[data-testid="academy-stage-weave"]').attributes('aria-pressed')).toBe('true')
      expect(wrapper.findAll('[data-testid="academy-card"]')).toHaveLength(1)
      await wrapper.get('[data-testid="academy-stage-draw"]').trigger('click')
      expect(wrapper.emitted('choose')).toEqual([['draw']])
      await type(wrapper, 'title')
      expect(wrapper.findAll('[data-testid="academy-card"]')).toHaveLength(2)
      await type(wrapper, '')
      expect(wrapper.findAll('[data-testid="academy-card"]')).toHaveLength(2)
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
      expect(wrapper.find('[data-testid="academy-stage-path"]').exists()).toBe(true)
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
