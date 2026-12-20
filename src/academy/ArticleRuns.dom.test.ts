import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ArticleRuns from './ArticleRuns.vue'

describe('an Article’s runs (ticket 1416)', () => {
  it('draws an Article link under the reader’s language and an https link as written', () => {
    const wrapper = mount(ArticleRuns, { props: { runs: [{ kind: 'link', text: 'Convert', href: '/academy/convert-image/' }, { kind: 'link', text: 'Out', href: 'https://example.com/' }] } })
    expect(wrapper.findAll('a').map((a) => a.attributes('href'))).toEqual(['/academy/convert-image/', 'https://example.com/'])
  })

  it('draws :icon[name] as the app’s icon, hidden from screen readers, before the bold name', () => {
    const wrapper = mount(ArticleRuns, { props: { runs: [{ kind: 'icon', name: 'paint' }, { kind: 'text', text: ' ' }, { kind: 'strong', text: 'Paint' }] } })
    const icon = wrapper.get('svg[data-icon="paint"]')
    expect(icon.attributes('aria-hidden')).toBe('true')
    expect(icon.attributes('style')).toContain('width: 1em')
    expect(wrapper.text()).toBe('Paint')
  })
})
