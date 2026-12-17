import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { savedProjectsAddress } from '../domain/openingAddress'
import { en } from '../i18n/en'
import { ru } from '../i18n/ru'
import { loadLocale, useI18n } from '../i18n/useI18n'
import { fakeFeedback } from '../testUtils/fakeFeedback'
import AcademyPage from './AcademyPage.vue'

const SAMPLE = 'how-an-article-is-written'

function page(slug = '') {
  return mount(AcademyPage, { props: { slug, projectCount: 2, feedback: fakeFeedback() }, attachTo: document.body })
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  useI18n().setLocale('en')
  document.body.innerHTML = ''
})

describe('AcademyPage (ticket 1392)', () => {
  it('is the Academy’s index of its articles, each card linking to its own address', () => {
    const wrapper = page()
    expect(wrapper.get('h1').text()).toBe(en.academy.title)
    const card = wrapper.get('[data-testid="academy-area-start"] [data-testid="academy-card"]')
    expect(card.text()).toContain('How an Academy article is written')
    expect(card.attributes('href')).toBe(`/academy/${SAMPLE}/`)
    expect(document.title).toBe(`${en.academy.title} · ${en.app.title}`)
  })

  it('keeps the stage chosen on the path in the address, and Back returns to the one before (ticket 1394)', async () => {
    history.replaceState(null, '', '/academy/?preview=academy')
    const wrapper = page()
    await wrapper.get('[data-testid="academy-stage-3"]').trigger('click')
    expect(location.search).toBe('?preview=academy&stage=weave')
    expect(wrapper.get('[data-testid="academy-stage-3"]').attributes('aria-pressed')).toBe('true')
    await wrapper.get('[data-testid="academy-stage-1"]').trigger('click')
    expect(location.search).toBe('?preview=academy&stage=draw')
    history.back()
    await new Promise((settled) => window.addEventListener('popstate', settled, { once: true }))
    await flushPromises()
    expect(wrapper.get('[data-testid="academy-stage-3"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid="academy-stage-1"]').attributes('aria-pressed')).toBe('false')
    wrapper.unmount()
    // A shared link opens on its stage.
    expect(page().get('[data-testid="academy-stage-3"]').attributes('aria-pressed')).toBe('true')
    history.replaceState(null, '', '/')
  })

  it('has the Homepage’s strip: Menu, Open the editor as the way back, and Language', () => {
    const strip = page().get('[data-testid="canvas-strip"]')
    expect(strip.find('[data-testid="strip-menu"]').exists()).toBe(true)
    expect(strip.get('[data-testid="academy-open-editor"]').attributes('href')).toBe('/app/')
    expect(strip.find('[data-testid="language-switcher"]').exists()).toBe(true)
  })

  it('shows an article’s title, lead and body, and names a picture, a drawing and a demo in their places', () => {
    const wrapper = page(SAMPLE)
    expect(wrapper.get('h1').text()).toBe('How an Academy article is written')
    expect(wrapper.findAll('h2').map((heading) => heading.text())).toEqual(['The file', 'What the body holds'])
    expect(wrapper.get('[data-testid="academy-article"] a').attributes('href')).toBe('/app/')
    expect(wrapper.findAll('[data-testid="academy-placeholder"]').map((block) => block.text())).toEqual([
      'picture: peyote-cuff.webp, A peyote cuff, three rows in.',
      'drawing: needle-through-bead',
      'demo: fill-one-row',
    ])
    expect(wrapper.find('[data-testid="academy-untranslated"]').exists()).toBe(false)
    expect(document.title).toBe(`How an Academy article is written · ${en.app.title}`)
  })

  it('shows the English article where the language has none, saying so in the language', async () => {
    await loadLocale('ru')
    useI18n().setLocale('ru')
    const wrapper = page(SAMPLE)
    const line = wrapper.get('[data-testid="academy-untranslated"]')
    expect(line.text()).toBe(ru.academy.notTranslated)
    expect(line.attributes('lang')).toBe('ru')
    expect(wrapper.get('[data-testid="academy-article"]').attributes('lang')).toBe('en')
  })

  it('leaves for the editor’s Projects library from the Menu, as the Academy holds none', async () => {
    const wrapper = page()
    await wrapper.get('[data-testid="strip-menu"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="menu-saved-projects"]').trigger('click')
    expect(wrapper.emitted('leave')).toEqual([[savedProjectsAddress('/app/')]])
  })
})
