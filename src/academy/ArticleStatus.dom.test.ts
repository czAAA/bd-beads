import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ArticleStatus from './ArticleStatus.vue'

vi.mock('./articles', () => ({ articleReady: (slug: string) => slug === 'finished' }))

const host = (hostname: string) => vi.stubGlobal('location', { hostname })
const tag = (slug: string) => mount(ArticleStatus, { props: { slug } }).find('[data-testid="academy-status"]')

describe('an Article’s Draft or Ready tag (ticket 1525)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('says ready for a finished article and draft for any other', () => {
    host('dev.openbeads.com')
    expect(tag('finished').text()).toBe('ready')
    expect(tag('unfinished').text()).toBe('draft')
  })

  it('never shows on openbeads.com', () => {
    host('openbeads.com')
    expect(tag('finished').exists()).toBe(false)
    expect(tag('unfinished').exists()).toBe(false)
  })
})
