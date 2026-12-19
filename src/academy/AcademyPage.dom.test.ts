import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { savedProjectsAddress } from '../domain/openingAddress'
import { en } from '../i18n/en'
import { loadLocale, useI18n } from '../i18n/useI18n'
import { fakeFeedback } from '../testUtils/fakeFeedback'
import { fakeMatchMedia } from '../testUtils/fakeMatchMedia'
import AcademyPage from './AcademyPage.vue'

const SAMPLE = 'draw-a-peyote-bracelet'

/** jsdom lays nothing out: the headings sit 500px apart from 300px down, so the page is at its top. */
function layOutHeadings() {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const at = [...document.querySelectorAll('h2')].indexOf(this as HTMLHeadingElement)
    return { top: at < 0 ? 0 : 300 + 500 * at } as DOMRect
  })
}

function page(slug = '') {
  return mount(AcademyPage, { props: { slug, projectCount: 2, feedback: fakeFeedback() }, attachTo: document.body })
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  history.replaceState(null, '', '/')
  useI18n().setLocale('en')
  document.body.innerHTML = ''
})

describe('AcademyPage (ticket 1392)', () => {
  it('is the Academy’s index of its articles, each card linking to its own address', () => {
    history.replaceState(null, '', '/academy/?stage=draw')
    const wrapper = page()
    expect(wrapper.get('h1').text()).toBe(en.academy.title)
    const card = wrapper.get('[data-testid="academy-card"]')
    expect(card.text()).toContain('Draw a peyote bracelet')
    expect(card.attributes('href')).toBe(`/academy/${SAMPLE}/?stage=draw`)
    expect(document.title).toBe(`${en.academy.title} · ${en.app.title}`)
  })

  it('keeps the stage chosen on the path in the address, and Back returns to the one before (ticket 1394)', async () => {
    history.replaceState(null, '', '/academy/?preview=academy')
    const wrapper = page()
    await wrapper.get('[data-testid="academy-stage-weave"]').trigger('click')
    expect(location.search).toBe('?preview=academy&stage=weave')
    expect(wrapper.get('[data-testid="academy-stage-weave"]').attributes('aria-pressed')).toBe('true')
    await wrapper.get('[data-testid="academy-stage-draw"]').trigger('click')
    expect(location.search).toBe('?preview=academy&stage=draw')
    history.back()
    await new Promise((settled) => window.addEventListener('popstate', settled, { once: true }))
    await flushPromises()
    expect(wrapper.get('[data-testid="academy-stage-weave"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid="academy-stage-draw"]').attributes('aria-pressed')).toBe('false')
    wrapper.unmount()
    // A shared link opens on its stage.
    expect(page().get('[data-testid="academy-stage-weave"]').attributes('aria-pressed')).toBe('true')
  })

  it('has the Homepage’s strip: Menu, Open the editor as the way back, and Language', () => {
    const strip = page().get('[data-testid="canvas-strip"]')
    expect(strip.find('[data-testid="strip-menu"]').exists()).toBe(true)
    expect(strip.get('[data-testid="academy-open-editor"]').attributes('href')).toBe('/app/')
    expect(strip.find('[data-testid="language-switcher"]').exists()).toBe(true)
  })

  it('shows an article’s title, lead and body, its picture, drawing and demo in their places, and the page’s description', async () => {
    const wrapper = page(SAMPLE)
    expect(wrapper.get('h1').text()).toBe('Draw a peyote bracelet')
    expect(wrapper.findAll('h2').map((heading) => heading.text())).toEqual(['What you are drawing', 'Start the Project', 'Pick the size for your wrist', 'Draw the pattern', 'Put a Frame round it'])
    expect(wrapper.get('[data-testid="academy-picture"] figcaption').text()).toBe('The New Project form set to Peyote and Miyuki Delica 11/0.')
    expect(wrapper.get('[data-testid="academy-picture"] img').attributes('src')).toBe('/academy/pictures/peyote-new-project.webp')
    await vi.dynamicImportSettled()
    expect(wrapper.find('[data-testid="academy-demo"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="academy-untranslated"]').exists()).toBe(false)
    expect(document.title).toBe(`Draw a peyote bracelet · ${en.app.title}`)
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toContain('Set up a Peyote Project with Delica 11/0')
  })

  it('has the Academy pill back to the index keeping the stage, and no On this page', () => {
    history.replaceState(null, '', `/academy/${SAMPLE}/?stage=weave`)
    const wrapper = page(SAMPLE)
    expect(wrapper.get('[data-testid="academy-back-to-index"]').attributes('href')).toBe('/academy/?stage=weave')
    expect(wrapper.find('nav[aria-label="On this page"]').exists()).toBe(false)
    expect(wrapper.get('h2').attributes('id')).toBe('what-you-are-drawing')
    // It is the first article, so it has a Next and no Back.
    expect(wrapper.find('[data-testid="academy-tile-back"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="academy-tile-next"]').exists()).toBe(true)
  })

  it('has the bar of the article’s main headings at its bottom: a named dot each, the first current, Back off (ticket 1410)', () => {
    layOutHeadings()
    const wrapper = page(SAMPLE)
    const bar = wrapper.get('[data-testid="academy-step-bar"]')
    expect(bar.attributes('aria-label')).toBe('Sections')
    expect(wrapper.get('[data-testid="academy-step-counter"]').text()).toBe('1/5')
    const dots = wrapper.findAll('[data-testid="academy-step-step"]')
    expect(dots.map((dot) => dot.text().toLowerCase())).toEqual(['what you are drawing', 'start the project', 'pick the size for your wrist', 'draw the pattern', 'put a frame round it'])
    expect(dots.map((dot) => dot.attributes('aria-current'))).toEqual(['step', undefined, undefined, undefined, undefined])
    expect(wrapper.get('[data-testid="academy-step-back"]').attributes('aria-disabled')).toBe('true')
  })

  it('goes to a heading from its dot and from Next, keeping it in the address (ticket 1410)', async () => {
    layOutHeadings()
    // jsdom has no scrollIntoView: give it one for the spy.
    Element.prototype.scrollIntoView ??= () => {}
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {})
    const wrapper = page(SAMPLE)
    await wrapper.findAll('[data-testid="academy-step-step"]')[2]!.trigger('click')
    expect(location.hash).toBe('#pick-the-size-for-your-wrist')
    await wrapper.get('[data-testid="academy-step-next"]').trigger('click')
    expect(location.hash).toBe('#start-the-project')
  })

  it('has the Homepage phone’s bar in place of the dots on a phone (ticket 1410)', async () => {
    layOutHeadings()
    const media = fakeMatchMedia({ '(max-width: 30rem)': true })
    vi.stubGlobal('matchMedia', media.matchMedia)
    const wrapper = page(SAMPLE)
    expect(wrapper.find('[data-testid="academy-step-step"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="phone-bar-name"]').text()).toBe('What you are drawing')
    expect(wrapper.findAll('[data-testid="phone-bar-segment"]')).toHaveLength(5)
    expect(wrapper.get('[data-testid="phone-bar-counter"]').text()).toBe('1/5')
  })

  it('shows a language its own article, with no line about English', async () => {
    await loadLocale('ru')
    useI18n().setLocale('ru')
    const wrapper = page(SAMPLE)
    expect(wrapper.get('h1').text()).toBe('Нарисуйте браслет мозаичным плетением')
    expect(wrapper.find('[data-testid="academy-untranslated"]').exists()).toBe(false)
  })

  it('shows a Weave article’s steps, its hand-drawn drawings and its link to a Finish article (ticket 1401)', () => {
    const wrapper = page('start-a-peyote-band')
    expect(wrapper.get('h1').text()).toBe('Start a peyote band')
    expect(wrapper.findAll('h2').map((heading) => heading.text())).toEqual(['What you need', 'Thread the needle', 'Add a stop bead', 'String rows 1 and 2', 'Weave row 3', 'Row 4, and every row after', 'Tension', 'Even count and odd count'])
    expect(wrapper.get('[data-testid="academy-article"] p a').attributes('href')).toBe('../weave-in-the-thread-ends/')
    expect(wrapper.findAll('[data-testid="academy-drawing"] > [aria-hidden="true"]')).toHaveLength(3)
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toContain('String the first two rows in one go')
  })

  it('leaves for the editor’s Projects library from the Menu, as the Academy holds none', async () => {
    const wrapper = page()
    await wrapper.get('[data-testid="strip-menu"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="menu-saved-projects"]').trigger('click')
    expect(wrapper.emitted('leave')).toEqual([[savedProjectsAddress('/app/')]])
  })
})
