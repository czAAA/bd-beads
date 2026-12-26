import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ArticleStatus from './ArticleStatus.vue'
import { articleReady, articlesIn } from './articles'

const host = (hostname: string) => vi.stubGlobal('location', { hostname })
const tag = (slug: string) => mount(ArticleStatus, { props: { slug } }).find('[data-testid="academy-status"]')
const readySlug = articlesIn('en').find(({ slug }) => articleReady(slug))!.slug

describe('an Article’s Draft or Ready tag (ticket 1525)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('says ready for an article whose English file does, and draft for any other', () => {
    host('dev.openbeads.com')
    expect(tag(readySlug).text()).toBe('ready')
    expect(tag('no-such-article').text()).toBe('draft')
  })

  it('never shows on openbeads.com', () => {
    host('openbeads.com')
    expect(tag('no-such-article').exists()).toBe(false)
  })
})
