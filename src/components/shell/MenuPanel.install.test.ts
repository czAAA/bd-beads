import { mount } from '@vue/test-utils'
import { defineComponent, h, provide, shallowRef } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import MenuPanel from './MenuPanel.vue'
import { PANEL_CONTEXT } from './panelContext'
import type { InstallWay } from '../../services/installApp'
import { en } from '../../i18n/en'

const way = shallowRef<InstallWay>('none')
const prompt = vi.fn()
vi.mock('../../composables/shell/useInstallApp', () => ({ useInstallApp: () => ({ way, installedApart: false, prompt }) }))

const openSub = vi.fn()
function menu(props: Record<string, unknown> = {}) {
  const Host = defineComponent({
    setup() {
      provide(PANEL_CONTEXT, { close: () => {}, openSub })
      return () => h(MenuPanel, props)
    },
  })
  return mount(Host)
}
const ROW = '[data-testid="menu-item-install"]'

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('openbeads:locale', 'en')
  prompt.mockClear()
  openSub.mockClear()
})

describe("the Menu's Install app (ticket 1385)", () => {
  it.each(['editor', 'homepage'] as const)('is the first row of Help on the %s', (page) => {
    way.value = 'ios'
    const help = menu({ page }).findAll('section').find((section) => section.text().startsWith(en.panels.menu.help))!
    expect(help.get('.panel-item').text()).toBe(en.panels.install.title)
  })

  it('is absent where there is no way to install, and in the demo', () => {
    way.value = 'none'
    expect(menu().find(ROW).exists()).toBe(false)
    way.value = 'ios'
    expect(menu({ demo: true }).find(ROW).exists()).toBe(false)
  })

  it("opens the browser's dialog where it can be asked", async () => {
    way.value = 'prompt'
    const wrapper = menu()
    await wrapper.get(ROW).trigger('click')
    expect(prompt).toHaveBeenCalledOnce()
    expect(openSub).not.toHaveBeenCalled()
  })

  it('pushes the steps where it cannot', async () => {
    way.value = 'mac'
    const wrapper = menu()
    await wrapper.get(ROW).trigger('click')
    expect(wrapper.getComponent(MenuPanel).emitted('install-steps')).toEqual([['mac']])
    expect(openSub).toHaveBeenCalledOnce()
    expect(prompt).not.toHaveBeenCalled()
  })
})
