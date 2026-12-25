import { describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { en } from '../i18n/en'
import CoffeeScreen from './CoffeeScreen.vue'

function screen(props: { phone?: boolean; shown?: boolean } = {}) {
  return mount(CoffeeScreen, { props, attachTo: document.body })
}

describe('CoffeeScreen (tickets 0823, 0880, 0948)', () => {
  it("is the pattern sheet, What's new its last row with Open source code and Send feedback beside it (ticket 1485)", async () => {
    const wrapper = screen()
    const sheet = wrapper.get('[data-testid="homepage-coffee-sheet"]')
    expect(wrapper.find('[data-testid="homepage-coffee-band"]').exists()).toBe(false)
    const fold = sheet.get('[data-testid="homepage-whats-new"]')
    expect(fold.get('[data-testid="homepage-coffee-source"]').attributes('href')).toBe('https://github.com/czAAA/bd-beads')
    expect(fold.get('[data-testid="homepage-coffee-source"]').element.parentElement!.textContent).not.toContain('Say hello')
    await fold.get('[data-testid="homepage-send-feedback"]').trigger('click')
    expect(wrapper.emitted('feedback')).toHaveLength(1)
  })

  // What What's new does is in WhatsNewFold.test.ts; the screen closes it again.
  const opened = (wrapper: VueWrapper) => [...wrapper.findAll('[aria-expanded="true"]')].map((button) => button.attributes('data-testid'))

  it("closes What's new once it is turned away, so it starts closed each time it is shown", async () => {
    const wrapper = screen({ shown: true })
    await wrapper.get('[data-testid="homepage-whats-new-toggle"]').trigger('click')
    expect(opened(wrapper)).toEqual(['homepage-whats-new-toggle'])
    await wrapper.setProps({ shown: false })
    await wrapper.setProps({ shown: true })
    expect(opened(wrapper)).toEqual([])
  })
})

describe('CoffeeScreen on a phone (tickets 0827, 0880)', () => {
  it("lists the promises but Keyboard shortcuts under the band, then Open source and Say hello with their actions, then What's new", async () => {
    const wrapper = screen({ phone: true })
    expect(wrapper.find('[data-testid="homepage-coffee-sheet"]').exists()).toBe(false)
    const list = wrapper.get('[data-testid="homepage-promises"]')
    expect(list.classes()).toContain('grouped-list')
    const rows = list.findAll('[data-testid^="homepage-promise-"]')
    expect(rows.map((row) => row.attributes('data-testid'))).toEqual(
      ['device', 'offline', 'noAds', 'free', 'tablets', 'mouse', 'openSource', 'sayHello'].map((id) => `homepage-promise-${id}`),
    )
    expect(rows[1].text()).toBe(`${en.homepage.promises.offline.name}. ${en.homepage.promises.offline.text}`)
    expect(rows[6].get('[data-testid="homepage-coffee-source"]').attributes('href')).toBe('https://github.com/czAAA/bd-beads')
    await rows[7].get('[data-testid="homepage-send-feedback"]').trigger('click')
    expect(wrapper.emitted('feedback')).toHaveLength(1)
    const order = [...wrapper.get('[data-testid="homepage-coffee"]').element.children].map((el) => el.getAttribute('data-testid'))
    expect(order).toEqual(['homepage-coffee-band', 'homepage-promises', 'homepage-whats-new'])
  })
})
