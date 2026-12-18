import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { savedProjectsAddress } from '../domain/openingAddress'
import { en } from '../i18n/en'
import { ru } from '../i18n/ru'
import { loadLocale, useI18n } from '../i18n/useI18n'
import { fakeFeedback } from '../testUtils/fakeFeedback'
import AcademyPage from './AcademyPage.vue'

const FIRST = 'your-first-project'

// Every article is written in every language, so a language with no file is made up here: the English one, marked.
const untranslated = vi.hoisted(() => ({ on: false }))
vi.mock('./articles', async (importOriginal) => {
  const original = await importOriginal<typeof import('./articles')>()
  return { ...original, articleIn: (slug: string, locale: Parameters<typeof original.articleIn>[1]) => (untranslated.on ? { ...original.articleIn(slug, 'en')!, fallback: true } : original.articleIn(slug, locale)) }
})

function page(slug = '') {
  return mount(AcademyPage, { props: { slug, projectCount: 2, feedback: fakeFeedback() }, attachTo: document.body })
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  history.replaceState(null, '', '/')
  useI18n().setLocale('en')
  document.body.innerHTML = ''
  untranslated.on = false
})

describe('AcademyPage (ticket 1392)', () => {
  it('is the Academy’s index of its articles, each card linking to its own address', () => {
    const wrapper = page()
    expect(wrapper.get('h1').text()).toBe(en.academy.title)
    const card = wrapper.get('[data-testid="academy-area-start"] [data-testid="academy-card"]')
    expect(card.text()).toContain('Your first Project')
    expect(card.attributes('href')).toBe(`/academy/${FIRST}/`)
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

  it('shows an article’s title, lead and body, its pictures in their places, and the page’s description', () => {
    const wrapper = page(FIRST)
    expect(wrapper.get('h1').text()).toBe('Your first Project')
    expect(wrapper.findAll('h2').map((heading) => heading.text())).toEqual(['Start a Project', 'Put beads on the Canvas', 'Set a Frame when you need one', 'Where your work is kept', 'What to read next'])
    expect(wrapper.get('[data-testid="academy-article"] a').attributes('href')).toBe('/academy/saved-projects-and-files/')
    expect(wrapper.get('[data-testid="academy-picture"] figcaption').text()).toBe('New Project: a name, a Technique and a Bead, then Create Project.')
    expect(wrapper.get('[data-testid="academy-picture"] img').attributes('src')).toBe('/academy/pictures/first-project-new-en.webp')
    expect(wrapper.find('[data-testid="academy-untranslated"]').exists()).toBe(false)
    expect(document.title).toBe(`Your first Project · ${en.app.title}`)
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toContain('Make a Project, put the first beads')
  })

  it('has the Academy pill back to the index keeping the stage, On this page, and Try it in the editor in this tab', () => {
    history.replaceState(null, '', `/academy/${FIRST}/?stage=weave`)
    const wrapper = page(FIRST)
    expect(wrapper.get('[data-testid="academy-back-to-index"]').attributes('href')).toBe('/academy/?stage=weave')
    const outline = wrapper.get('nav[aria-label="On this page"]')
    expect(outline.findAll('a').map((link) => [link.text(), link.attributes('href')])).toEqual([['Start a Project', '#start-a-project'], ['Put beads on the Canvas', '#put-beads-on-the-canvas'], ['Set a Frame when you need one', '#set-a-frame-when-you-need-one'], ['Where your work is kept', '#where-your-work-is-kept'], ['What to read next', '#what-to-read-next']])
    expect(wrapper.get('h2').attributes('id')).toBe('start-a-project')
    const editor = wrapper.get('[data-testid="academy-try-editor"]')
    expect(editor.attributes('href')).toBe('/app/')
    expect(editor.attributes('target')).toBe('_self')
    // The first of the four has none before it and Starters after it.
    expect(wrapper.find('[data-testid="academy-tile-back"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="academy-tile-next"]').attributes('href')).toBe('/academy/starters/?stage=weave')
  })

  it('shows the English article where the language has none, saying so in the language', async () => {
    await loadLocale('ru')
    useI18n().setLocale('ru')
    untranslated.on = true
    const wrapper = page(FIRST)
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
