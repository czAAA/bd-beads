import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { savedProjectsAddress } from '../domain/openingAddress'
import { en } from '../i18n/en'
import { loadLocale, useI18n } from '../i18n/useI18n'
import { fakeFeedback } from '../testUtils/fakeFeedback'
import AcademyPage from './AcademyPage.vue'

const SAMPLE = 'start-a-peyote-band'
/** Its headings, each with its address on the page. */
const HEADINGS = [
  ['What you need', 'what-you-need'],
  ['Thread the needle', 'thread-the-needle'],
  ['Add a stop bead', 'add-a-stop-bead'],
  ['String rows 1 and 2', 'string-rows-1-and-2'],
  ['Weave row 3', 'weave-row-3'],
  ['Row 4, and every row after', 'row-4-and-every-row-after'],
  ['Tension', 'tension'],
  ['Even count and odd count', 'even-count-and-odd-count'],
]

function page(slug = '') {
  return mount(AcademyPage, { props: { slug, projectCount: 2, feedback: fakeFeedback() }, attachTo: document.body })
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  history.replaceState(null, '', '/')
  useI18n().setLocale('en')
  document.body.innerHTML = ''
})

describe('AcademyPage (ticket 1392)', () => {
  it('is the Academy’s index of its articles, each card linking to its own address', async () => {
    const wrapper = page()
    expect(wrapper.get('h1').text()).toBe(en.academy.title)
    await wrapper.get('[data-testid="academy-stage-3"]').trigger('click')
    const card = wrapper.get('[data-testid="academy-stage-articles"] [data-testid="academy-card"]')
    expect(card.text()).toContain('Start a peyote band')
    expect(card.attributes('href')).toBe(`/academy/${SAMPLE}/?stage=weave`)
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
  })

  it('has the Homepage’s strip: Menu, Open the editor as the way back, and Language', () => {
    const strip = page().get('[data-testid="canvas-strip"]')
    expect(strip.find('[data-testid="strip-menu"]').exists()).toBe(true)
    expect(strip.get('[data-testid="academy-open-editor"]').attributes('href')).toBe('/app/')
    expect(strip.find('[data-testid="language-switcher"]').exists()).toBe(true)
  })

  it('shows an article’s title, lead and body, its drawings in their places, and the page’s description', () => {
    const wrapper = page(SAMPLE)
    expect(wrapper.get('h1').text()).toBe('Start a peyote band')
    expect(wrapper.findAll('h2').map((heading) => heading.text())).toEqual(HEADINGS.map(([title]) => title))
    expect(wrapper.get('[data-testid="academy-article"] p a').attributes('href')).toBe('../weave-in-the-thread-ends/')
    expect(wrapper.findAll('[data-testid="academy-drawing"] > [aria-hidden="true"]')).toHaveLength(3)
    expect(wrapper.find('[data-testid="academy-untranslated"]').exists()).toBe(false)
    expect(document.title).toBe(`Start a peyote band · ${en.app.title}`)
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toContain('String the first two rows in one go')
  })

  it('has the Academy pill back to the index keeping the stage, and On this page', () => {
    history.replaceState(null, '', `/academy/${SAMPLE}/?stage=weave`)
    const wrapper = page(SAMPLE)
    expect(wrapper.get('[data-testid="academy-back-to-index"]').attributes('href')).toBe('/academy/?stage=weave')
    const outline = wrapper.get('nav[aria-label="On this page"]')
    expect(outline.findAll('a').map((link) => [link.text(), link.attributes('href')])).toEqual(HEADINGS.map(([title, id]) => [title, `#${id}`]))
    expect(wrapper.get('h2').attributes('id')).toBe('what-you-need')
    expect(wrapper.get('[data-testid="academy-tile-next"]').text()).toBe('NextFollow the pattern row by row')
  })

  it('shows a language its own article, with no line saying it isn’t translated', async () => {
    await loadLocale('ru')
    useI18n().setLocale('ru')
    const wrapper = page(SAMPLE)
    expect(wrapper.get('h1').text()).toBe('Начните полосу мозаичным плетением')
    expect(wrapper.find('[data-testid="academy-untranslated"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="academy-article"]').attributes('lang')).toBeUndefined()
  })

  it('leaves for the editor’s Projects library from the Menu, as the Academy holds none', async () => {
    const wrapper = page()
    await wrapper.get('[data-testid="strip-menu"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="menu-saved-projects"]').trigger('click')
    expect(wrapper.emitted('leave')).toEqual([[savedProjectsAddress('/app/')]])
  })
})
