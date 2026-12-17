import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { Article } from '../domain/academyArticle'
import AcademyArticle from './AcademyArticle.vue'
import type { ShownArticle } from './articles'

const category: Article['category'] = { kind: 'pattern-to-piece', stage: 1, technique: 'all' }
const shown = (slug: string, order: number, fallback = false): ShownArticle => ({
  slug, fallback,
  article: { title: `Title of ${slug}`, lead: 'Lead', category, readTime: 3, order, blocks: [] },
})
const ALL = [shown('first', 1), shown('second', 2), shown('third', 3, true)]
const article = (slug: string, stage?: 1 | 3) => mount(AcademyArticle, { props: { shown: ALL.find((one) => one.slug === slug)!, articles: ALL, editor: '/app/', stage } })

describe('an Article’s end (ticket 1396)', () => {
  it('has Back and Next tiles to its neighbours, keeping the chosen stage, Next on the right', () => {
    const wrapper = article('second', 3)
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
