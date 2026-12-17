import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import InfoTooltipButton from '../components/ui/InfoTooltipButton.vue'
import PlanTiles from './PlanTiles.vue'
import { freeListGroups, freeListRows } from './freeList'
import { en } from '../i18n/en'

function tiles(locale: 'en' | 'ru' = 'en', props: { freeHeight?: number; freeOpen?: boolean; phone?: boolean; isNew?: boolean } = {}) {
  localStorage.setItem('openbeads:locale', locale)
  return mount(PlanTiles, { props })
}

beforeEach(() => localStorage.clear())

describe('PlanTiles', () => {
  it('shows the three plans in the design system order, with the reason written once', () => {
    const wrapper = tiles()
    expect(wrapper.find('h2').text()).toBe('Three ways to use it')
    expect(wrapper.findAll('h3').map((h) => h.text())).toEqual(['No account', 'Free account', 'Pro'])
    expect(wrapper.text().match(/isn't open yet/g)).toHaveLength(1)
    expect(wrapper.find('[data-testid="plan-no-account"]').text()).toContain('Draw, count and weave on this device.')
    expect(wrapper.find('[data-testid="plan-pro"]').text()).toContain('Price later')
  })

  it('gives each tile a strand of one to three beads', () => {
    expect(tiles().findAll('.plan__strand').map((s) => s.findAll('.plan__bead').length)).toEqual([1, 2, 3])
  })

  describe('the free list (ticket 0742)', () => {
    it('is No account’s list under "forever free:", every row read out, then "More on the way"', () => {
      const tile = tiles().get('[data-testid="plan-no-account"]')
      const list = tile.get('ul')
      expect(tile.get(`#${list.attributes('aria-labelledby')}`).text()).toBe('forever free:')
      expect(list.findAll('li').map((item) => item.text())).toEqual([...freeListRows(en, 'en'), 'More on the way'])
      expect(tile.get('[data-testid="free-more"]').classes()).toContain('free-list__item--more')
    })

    it('is as tall as the page has grown it, faded at its foot until the whole list is out', () => {
      const growing = tiles('en', { freeHeight: 140, freeOpen: false }).get('[data-testid="free-window"]')
      expect(growing.attributes('style')).toContain('height: 140px')
      expect(growing.classes()).toContain('plan__free--fading')
      expect(tiles('en', { freeHeight: 700, freeOpen: true }).get('[data-testid="free-window"]').classes()).not.toContain('plan__free--fading')
    })

    it('has no window of its own to scroll or tab to', () => {
      const window = tiles().get('[data-testid="free-window"]')
      expect(window.attributes('tabindex')).toBeUndefined()
      expect(window.attributes('role')).toBeUndefined()
    })
  })

  it('opens the editor from the No account tile, which is marked as the current one', async () => {
    const wrapper = tiles()
    const button = wrapper.find('[data-testid="plan-no-account"] button')
    expect(button.text()).toBe('Open the editor')
    expect(button.classes()).toContain('app-button--primary')
    expect(wrapper.find('[data-testid="plan-no-account"]').attributes('aria-current')).toBe('true')
    await button.trigger('click')
    expect(wrapper.emitted('openEditor')).toHaveLength(1)
  })

  it('opens Free account: Create free account, which asks for sign-in (ticket 0391), then what it holds as a list', async () => {
    const wrapper = tiles()
    const tile = wrapper.get('[data-testid="plan-free-account"]')
    expect(tile.attributes('aria-disabled')).toBeUndefined()
    const list = tile.get('[data-testid="plan-free-account-list"]')
    expect(list.findAll('li').map((item) => item.text())).toEqual(['Everything in No account', 'Plus your settings, the same on all your devices'])
    expect(tile.get(`#${list.get('ul').attributes('aria-labelledby')}`).text()).toBe('forever free:')
    const order = tile.findAll('[data-testid="plan-create-account"], [data-testid="plan-free-account-list"]').map((el) => el.attributes('data-testid'))
    expect(order).toEqual(['plan-create-account', 'plan-free-account-list'])
    expect(tile.find('[role="img"]').exists()).toBe(false)
    const button = tile.get('[data-testid="plan-create-account"]')
    expect(button.text()).toBe('Create free account')
    await button.trigger('click')
    expect(wrapper.emitted('createAccount')).toHaveLength(1)
    expect(wrapper.emitted('openEditor')).toBeUndefined()
  })

  it('greys Pro out: disabled, listing nothing, a Coming soon stamp where the list was', async () => {
    const wrapper = tiles()
    const tile = wrapper.get('[data-testid="plan-pro"]')
    expect(tile.attributes('aria-disabled')).toBe('true')
    expect(tile.classes()).toContain('plan--off')
    expect(tile.text()).toContain('Same as Free account, plus more')
    expect(tile.find('ul').exists()).toBe(false)
    expect(tile.get('[role="img"]').attributes('aria-label')).toBe('Coming soon')
    expect(tile.get('[role="img"]').text()).toBe('COMING SOON')
    expect(wrapper.findAll('[role="img"]')).toHaveLength(1)
    const button = tile.get('button')
    expect(button.attributes('aria-disabled')).toBe('true')
    await button.trigger('click')
    expect(wrapper.emitted('openEditor')).toBeUndefined()
    expect(wrapper.emitted('createAccount')).toBeUndefined()
  })

  it('hides the "you are here" note from screen readers', () => {
    const note = tiles().find('[data-testid="plan-you-are-here"]')
    expect(note.text()).toBe('you are here')
    expect(note.attributes('aria-hidden')).toBe('true')
  })

  it('says it in Russian too', () => {
    const wrapper = tiles('ru')
    expect(wrapper.find('h2').text()).toBe('Три способа работать')
    expect(wrapper.findAll('h3').map((h) => h.text())).toEqual(['Без аккаунта', 'Бесплатный аккаунт', 'Pro'])
    expect(wrapper.find('[data-testid="plan-pro"] button').text()).toBe('Появится позже')
    expect(wrapper.get('[data-testid="plan-pro"] [role="img"]').text()).toBe('СКОРО')
    expect(wrapper.get('[data-testid="plan-no-account"]').text()).toContain('бесплатно навсегда:')
  })

  describe('for a new visitor (ticket 0871)', () => {
    it('shows no plan tiles and no Coming soon, under its own heading', () => {
      for (const phone of [false, true]) {
        const wrapper = tiles('en', { isNew: true, phone })
        expect(wrapper.get('h2').text()).toBe('Free to use')
        expect(wrapper.text()).not.toMatch(/coming soon/i)
      }
    })

    it("keeps Accounts and Pro in the heading's Info button only, never a line beside free (ticket 0946)", () => {
      for (const phone of [false, true]) {
        const wrapper = tiles('en', { isNew: true, phone })
        expect(wrapper.find('[data-testid="plans-why"]').exists()).toBe(false)
        const shown = wrapper.findAll('h2, p, li').filter((part) => part.find('[role="tooltip"]').exists() === false)
        expect(shown.map((part) => part.text()).join(' ')).not.toMatch(/comes later/i)
        const info = wrapper.get('[data-testid="plans-info"]')
        expect(info.attributes('aria-label')).toBe('About accounts and Pro')
        expect(wrapper.getComponent(InfoTooltipButton).props('body')).toBe(en.homepage.plans.alone.why)
      }
    })

    it('keeps No account\'s tile on a phone, its first six rows shown', () => {
      const wrapper = tiles('en', { isNew: true, phone: true })
      expect(wrapper.findAll('h3').map((h) => h.text().replace('you are here', ''))).toEqual(['No account'])
      expect(wrapper.get('[data-testid="plan-no-account"] ul').findAll('li').map((item) => item.text())).toEqual(freeListRows(en, 'en').slice(0, 6))
    })

    describe('off a phone, Free to use with no tile (ticket 0947)', () => {
      const alone = () => tiles('en', { isNew: true })

      it('has no plan tile, no "you are here" and nothing that grows', () => {
        const wrapper = alone()
        expect(wrapper.find('.plan').exists()).toBe(false)
        expect(wrapper.find('[data-testid="plan-you-are-here"]').exists()).toBe(false)
        expect(wrapper.find('[data-testid="free-window"]').exists()).toBe(false)
      })

      it('lists every row in the four chapters, each under its name, then "More on the way"', () => {
        const wrapper = alone()
        const groups = freeListGroups(en, 'en')
        expect(wrapper.findAll('h3').map((h) => h.text())).toEqual(['Draw', 'Start from something', 'Real bead colors', 'Weave and keep'])
        for (const group of groups) {
          const section = wrapper.get(`[data-testid="free-group-${group.id}"]`)
          const list = section.get('ul')
          expect(section.get(`#${list.attributes('aria-labelledby')}`).text()).toBe(group.name)
          expect(list.findAll('li:not([data-testid="free-more"])').map((item) => item.text())).toEqual(group.rows)
        }
        expect(wrapper.findAll('[data-testid="free-more"]').map((more) => more.text())).toEqual(['More on the way'])
      })

      it('says what it costs and makes the first Project, the strip\'s way in (ticket 0923)', async () => {
        const wrapper = alone()
        expect(wrapper.text()).toContain('Free')
        expect(wrapper.text()).toContain('Draw, count and weave on this device.')
        const button = wrapper.get('[data-testid="free-to-use-way-in"]')
        expect(button.text()).toBe('Make your first Project')
        expect(button.classes()).toContain('app-button--primary')
        await button.trigger('click')
        expect(wrapper.emitted('makeFirstProject')).toHaveLength(1)
        expect(wrapper.emitted('openEditor')).toBeUndefined()
      })
    })
  })

  describe('on a phone (ticket 0827)', () => {
    const phone = () => tiles('en', { phone: true })

    it('keeps No account whole but its button, "you are here" a chip after its name, hidden from screen readers', () => {
      const tile = phone().get('[data-testid="plan-no-account"]')
      expect(tile.find('button.plan__button').exists()).toBe(false)
      const chip = tile.get('h3 [data-testid="plan-here-chip"]')
      expect(chip.text()).toBe('you are here')
      expect(chip.attributes('aria-hidden')).toBe('true')
      expect(tile.text()).toContain('Draw, count and weave on this device.')
    })

    it('shows the free list\'s first six rows, then Show all {n}, which opens the rest in place', async () => {
      const wrapper = phone()
      const rows = freeListRows(en, 'en')
      const items = () => wrapper.get('[data-testid="free-window"] ul').findAll('li').map((item) => item.text())
      expect(items()).toEqual(rows.slice(0, 6))
      const showAll = wrapper.get('[data-testid="free-show-all"]')
      expect(showAll.text()).toBe(`Show all ${rows.length}`)
      await showAll.trigger('click')
      expect(items()).toEqual([...rows, 'More on the way'])
      expect(wrapper.find('[data-testid="free-show-all"]').exists()).toBe(false)
    })

    it('makes Free account and Pro a row each: Free account with its small button, Pro with a Coming soon chip and no button', () => {
      const wrapper = phone()
      const free = wrapper.get('[data-testid="plan-free-account"]')
      expect(free.find('[data-testid="plan-coming-soon"]').exists()).toBe(false)
      expect(free.get('[data-testid="plan-create-account"]').classes()).toContain('app-button--sm')
      const pro = wrapper.get('[data-testid="plan-pro"]')
      expect(pro.get('[data-testid="plan-coming-soon"]').text()).toBe('Coming soon')
      expect(pro.find('[role="img"]').exists()).toBe(false)
      expect(pro.find('button').exists()).toBe(false)
    })

    it('has no chip, no Show all and the whole list off a phone', () => {
      const wrapper = tiles()
      expect(wrapper.find('[data-testid="plan-here-chip"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="plan-coming-soon"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="free-show-all"]').exists()).toBe(false)
    })
  })
})
