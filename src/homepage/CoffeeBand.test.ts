import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import CoffeeBand from './CoffeeBand.vue'

const coffee = vi.hoisted(() => ({ url: 'https://buymeacoffee.com/openbeads' }))
vi.mock('../data/coffeeLink', () => ({
  get COFFEE_URL() {
    return coffee.url
  },
}))

function band(locale: 'en' | 'ru' = 'en') {
  localStorage.setItem('openbeads:locale', locale)
  return mount(CoffeeBand)
}

beforeEach(() => {
  coffee.url = 'https://buymeacoffee.com/openbeads'
})

describe('CoffeeBand', () => {
  it('says who made it, in one line, in English', () => {
    const wrapper = band()
    expect(wrapper.find('h2').text()).toBe('Help openbeads keep growing')
    expect(wrapper.get('.coffee__text').text()).toContain('stays free and fully local')
  })

  it('says it in Russian too', () => {
    const wrapper = band('ru')
    expect(wrapper.find('h2').text()).toBe('Помогите openbeads расти')
    expect(wrapper.get('.coffee__text').text()).toContain('остаётся бесплатным и полностью локальным')
    expect(wrapper.get('[data-testid="homepage-coffee-button"]').text()).toBe('Угостить кофе')
  })

  it('has a primary Buy me a coffee link that opens the Coffee link in a new tab', () => {
    const link = band().get('[data-testid="homepage-coffee-button"]')
    expect(link.element.tagName).toBe('A')
    expect(link.text()).toBe('Buy me a coffee')
    expect(link.classes()).toContain('app-button--primary')
    expect(link.attributes('href')).toBe('https://buymeacoffee.com/openbeads')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toBe('noopener')
  })

  it('draws the cup as a picture only, no link (ticket 1485)', () => {
    const wrapper = band()
    expect(wrapper.find('[data-testid="coffee-cup"]').exists()).toBe(true)
    expect(wrapper.findAll('a')).toHaveLength(1)
  })

  it('does nothing while the Coffee link is empty', async () => {
    coffee.url = ''
    const button = band().get('[data-testid="homepage-coffee-button"]')
    expect(button.element.tagName).toBe('BUTTON')
    expect(button.attributes('href')).toBeUndefined()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await button.trigger('click')
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
  })

  it('hides the cup and steam from screen readers, with three beads of steam', () => {
    const cup = band().find('[data-testid="coffee-cup"]')
    expect(cup.attributes('aria-hidden')).toBe('true')
    expect(cup.findAll('.coffee-cup__steam')).toHaveLength(3)
  })
})
