import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, inject, nextTick } from 'vue'
import AppPanel from './AppPanel.vue'
import { mountWithReplaceColor, replaceColorHarness } from '../../testUtils/replaceColorHarness'
import PanelItem from './PanelItem.vue'
import { PANEL_CONTEXT } from './panelContext'
import { fakeMatchMedia } from '../../testUtils/fakeMatchMedia'
import { resetKeyHintsDevice, useKeyHints } from '../../composables/ui/useKeyHints'

/** The shell's subpanel (spec 0478): Back, title swap, reset, Escape levels, focus. */

const Root = defineComponent({
  setup() {
    const context = inject(PANEL_CONTEXT)!
    return () => h('button', { type: 'button', 'data-testid': 'root-row', onClick: () => context.openSub() }, 'Row')
  },
})

function mountShell(props: Record<string, unknown> = {}) {
  return mount(AppPanel, {
    attachTo: document.body,
    props: { title: 'Menu', anchor: 'strip-menu', subTitle: 'New Project', ...props },
    slots: {
      default: () => h(Root),
      sub: () => h('input', { 'data-testid': 'field' }),
      footer: () => h('button', { type: 'submit', 'data-testid': 'create' }, 'Create'),
    },
  })
}

const escape = async () => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await nextTick()
}

afterEach(() => {
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('AppSubpanel', () => {
  it('swaps the body for the subpanel under a Back arrow and its title, with the footer pinned', async () => {
    const wrapper = mountShell()
    expect(wrapper.find('[data-testid="panel-back"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="panel-footer"]').exists()).toBe(false)

    await wrapper.get('[data-testid="root-row"]').trigger('click')
    await nextTick()

    expect(wrapper.get('[data-testid="panel-sub-title"]').text()).toBe('New Project')
    expect(wrapper.find('[data-testid="root-row"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="panel-footer"]').find('[data-testid="create"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="panel-body"]').find('[data-testid="create"]').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('[data-testid="field"]').element)
  })

  it('widens to the subpanel\'s own width with its key at the header\'s right, and narrows again on Back (ticket 1159)', async () => {
    const wrapper = mountShell({ subWidth: 'var(--panel-width-wide)', subKey: '?' })
    const panel = () => wrapper.get<HTMLElement>('[data-testid="panel-dropdown"]').element
    expect(panel().style.width).toBe('')

    await wrapper.get('[data-testid="root-row"]').trigger('click')
    expect(panel().style.width).toBe('var(--panel-width-wide)')
    expect(wrapper.get('[data-testid="panel-sub-key"]').text()).toBe('?')

    await wrapper.get('[data-testid="panel-back"]').trigger('click')
    expect(panel().style.width).toBe('')
  })

  it('shows the subpanel\'s key only where key hints show, as the row that pushes it does (ticket 1159)', async () => {
    useKeyHints().setShown(false)
    try {
      const wrapper = mountShell({ subKey: '?' })
      await wrapper.get('[data-testid="root-row"]').trigger('click')
      expect(wrapper.find('[data-testid="panel-sub-key"]').exists()).toBe(false)
    } finally {
      resetKeyHintsDevice()
    }
  })

  it('opens a subpanel on the panel, not its first field, on a touch device, so the keyboard stays down (ticket 0688)', async () => {
    vi.stubGlobal('matchMedia', fakeMatchMedia({ '(pointer: coarse)': true }).matchMedia)
    const wrapper = mountShell()
    await wrapper.get('[data-testid="root-row"]').trigger('click')
    await nextTick()
    expect(document.activeElement).toBe(wrapper.get('[data-testid="panel-dropdown"]').element)
  })

  it('goes back onto the panel, not a field that comes first, on a touch device (ticket 0688)', async () => {
    vi.stubGlobal('matchMedia', fakeMatchMedia({ '(pointer: coarse)': true }).matchMedia)
    const wrapper = mount(AppPanel, {
      attachTo: document.body,
      props: { title: 'Menu', anchor: 'strip-menu', subTitle: 'New Project' },
      slots: { default: () => [h('input', { 'data-testid': 'root-field' }), h(Root)], sub: () => h('input', { 'data-testid': 'field' }) },
    })
    await wrapper.get('[data-testid="root-row"]').trigger('click')
    await wrapper.get('[data-testid="panel-back"]').trigger('click')
    await nextTick()
    expect(document.activeElement).toBe(wrapper.get('[data-testid="panel-dropdown"]').element)
  })

  it('goes back once on a click anywhere in the subpanel header row, not only on the chevron', async () => {
    const wrapper = mountShell()
    await wrapper.get('[data-testid="root-row"]').trigger('click')
    await wrapper.get('[data-testid="panel-sub-title"]').trigger('click')
    await nextTick()
    expect(wrapper.find('[data-testid="root-row"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="panel-back"]').exists()).toBe(false)

    await wrapper.get('[data-testid="root-row"]').trigger('click')
    await wrapper.get('[data-testid="panel-back"]').trigger('click')
    await nextTick()
    expect(wrapper.find('[data-testid="root-row"]').exists()).toBe(true) // the chevron still goes back, and only one level
  })

  it('goes back with the arrow or Escape, focusing the row it came from and dropping the subpanel, and closes on the next Escape', async () => {
    const wrapper = mountShell()
    const row = () => wrapper.get('[data-testid="root-row"]').element
    ;(row() as HTMLElement).focus()
    await wrapper.get('[data-testid="root-row"]').trigger('click')
    await wrapper.get('[data-testid="panel-back"]').trigger('click')
    await nextTick()
    expect(document.activeElement).toBe(row())
    expect(wrapper.find('[data-testid="field"]').exists()).toBe(false) // unmounted, so a draft in it is gone

    await wrapper.get('[data-testid="root-row"]').trigger('click')
    await escape()
    expect(wrapper.find('[data-testid="root-row"]').exists()).toBe(true)
    expect(wrapper.emitted('close')).toBeUndefined()

    await escape()
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('opens on the subpanel when asked and then closes on Escape instead of going back', async () => {
    const wrapper = mountShell({ startInSub: true })
    await nextTick()
    expect(wrapper.find('[data-testid="field"]').exists()).toBe(true)
    expect(document.activeElement).toBe(wrapper.get('[data-testid="field"]').element)

    await escape()
    expect(wrapper.emitted('close')).toHaveLength(1)

    await wrapper.get('[data-testid="panel-back"]').trigger('click')
    expect(wrapper.find('[data-testid="root-row"]').exists()).toBe(true)
  })

  it('goes back from a subpanel it opened on to the row that pushes it, with focus there (ticket 1159)', async () => {
    const wrapper = mountShell({ startInSub: true, subOpener: 'root-row' })
    await nextTick()
    await wrapper.get('[data-testid="panel-back"]').trigger('click')
    await nextTick()
    expect(document.activeElement).toBe(wrapper.get('[data-testid="root-row"]').element)
  })

  it('is a plain region as the Menu, its rows buttons, and a dialog in a subpanel or otherwise', async () => {
    const role = (wrapper: ReturnType<typeof mountShell>) => wrapper.get('[data-testid="panel-dropdown"]').attributes('role')
    expect(role(mountShell())).toBe('dialog')
    const menu = mountShell({ menu: true })
    expect(role(menu)).toBe('region')
    await menu.get('[data-testid="root-row"]').trigger('click')
    expect(role(menu)).toBe('dialog')
  })

  it("gives the Menu's rows no menu item role: they are buttons", () => {
    const menu = mount(AppPanel, { attachTo: document.body, props: { title: 'Menu', anchor: 'strip-menu', menu: true }, slots: { default: () => h(PanelItem, null, () => 'Theme') } })
    expect(menu.get('.panel-item').attributes('role')).toBeUndefined()
  })

  it('has no header or footer element in it, which in a dialog would be a second banner and contentinfo', async () => {
    const wrapper = mountShell({ startInSub: true })
    await nextTick()
    expect(wrapper.find('[data-testid="panel-back"]').exists()).toBe(true)
    expect(wrapper.find('header').exists()).toBe(false)
    expect(wrapper.find('footer').exists()).toBe(false)
  })

  it('gives focus back to its strip button when it closes', async () => {
    const button = document.createElement('button')
    button.dataset.testid = 'strip-menu'
    document.body.append(button)
    const wrapper = mountShell()
    await nextTick()
    expect(document.activeElement).not.toBe(button)

    wrapper.unmount()
    await nextTick()
    expect(document.activeElement).toBe(button)
  })

  it('resets to the root when the panel is swapped to another', async () => {
    const wrapper = mountShell()
    await wrapper.get('[data-testid="root-row"]').trigger('click')
    await wrapper.setProps({ anchor: 'strip-project' })
    expect(wrapper.find('[data-testid="root-row"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="panel-back"]').exists()).toBe(false)
  })

  it('stacks subpanels: a second level has its own title, and Back and Escape pop one level at a time', async () => {
    const Deeper = defineComponent({
      setup() {
        const context = inject(PANEL_CONTEXT)!
        return () => h('button', { type: 'button', 'data-testid': 'deeper-row', onClick: () => context.openSub('Setup') }, 'Deeper')
      },
    })
    const wrapper = mount(AppPanel, {
      attachTo: document.body,
      props: { title: 'Menu', anchor: 'strip-menu', subTitle: 'New Project' },
      slots: {
        default: () => h(Root),
        sub: (slot: { depth: number }) => (slot.depth === 1 ? h(Deeper) : h('input', { 'data-testid': 'setup-field' })),
      },
    })
    await wrapper.get('[data-testid="root-row"]').trigger('click')
    ;(wrapper.get('[data-testid="deeper-row"]').element as HTMLElement).focus()
    await wrapper.get('[data-testid="deeper-row"]').trigger('click')
    await nextTick()
    expect(wrapper.get('[data-testid="panel-sub-title"]').text()).toBe('Setup')
    expect(document.activeElement).toBe(wrapper.get('[data-testid="setup-field"]').element)

    await escape()
    expect(wrapper.get('[data-testid="panel-sub-title"]').text()).toBe('New Project')
    expect(document.activeElement).toBe(wrapper.get('[data-testid="deeper-row"]').element)

    await wrapper.get('[data-testid="panel-back"]').trigger('click')
    expect(wrapper.find('[data-testid="root-row"]').exists()).toBe(true)
    expect(wrapper.emitted('close')).toBeUndefined()
  })
})

describe('an open panel keeps focus (ticket 563, ADR 0075, ticket 0939)', () => {
  const tab = (target: Element, shiftKey = false) => {
    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    return event
  }
  const mountRows = (props: Record<string, unknown>) =>
    mount(AppPanel, {
      attachTo: document.body,
      props: { title: 'Menu', anchor: 'strip-menu', ...props },
      slots: { default: () => [h('button', { type: 'button', 'data-testid': 'first' }, 'One'), h('button', { type: 'button', 'data-testid': 'second' }, 'Two'), h('button', { type: 'button', 'data-testid': 'last' }, 'Three')] },
    })

  it.each([
    ['the Menu', { menu: true }],
    ['every other panel (ticket 0939)', { title: 'Project', anchor: 'strip-project' }],
  ])('wraps Tab from the last item to the first, and Shift+Tab back, in %s', (_name, props) => {
    const wrapper = mountRows(props)
    const first = wrapper.get('[data-testid="first"]').element
    const last = wrapper.get('[data-testid="last"]').element
    expect(tab(last).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(first)
    expect(tab(first, true).defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(last)
  })

  it('leaves Tab to the browser between the items', () => {
    const menu = mountRows({ menu: true })
    expect(tab(menu.get('[data-testid="second"]').element).defaultPrevented).toBe(false)
  })

})

describe('↓ and ↑ step past a dropdown row', () => {
  it('moves focus from a haspopup button to the next control instead of stopping on it', () => {
    const wrapper = mount(AppPanel, {
      attachTo: document.body,
      props: { title: 'Menu', anchor: 'strip-menu', menu: true },
      slots: { default: () => [h('button', { type: 'button', 'aria-haspopup': 'menu', 'data-testid': 'lang' }, 'Language'), h('button', { type: 'button', 'data-testid': 'theme' }, 'Theme')] },
    })
    const lang = wrapper.get('[data-testid="lang"]').element as HTMLElement
    lang.focus()
    lang.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    expect(document.activeElement).toBe(wrapper.get('[data-testid="theme"]').element)
  })
})

describe('↓ and ↑ leave a choice group', () => {
  it('moves focus from a radio to the control below, while Home stays with the group', () => {
    const wrapper = mount(AppPanel, {
      attachTo: document.body,
      props: { title: 'Project', anchor: 'strip-menu' },
      slots: { default: () => [h('div', { role: 'radiogroup' }, [h('button', { type: 'button', role: 'radio', 'data-testid': 'shape' }, 'Real')]), h('button', { type: 'button', 'data-testid': 'next' }, 'Next')] },
    })
    const shape = wrapper.get('[data-testid="shape"]').element as HTMLElement
    shape.focus()
    const home = new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true })
    shape.dispatchEvent(home)
    expect(home.defaultPrevented).toBe(false)
    shape.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    expect(document.activeElement).toBe(wrapper.get('[data-testid="next"]').element)
  })
})

describe('the canvas box\'s bottom bar (ticket 0850)', () => {
  /** A panel hung from a strip button in a canvas box whose bottom bar holds Row done. */
  async function mountOverBar() {
    const box = document.createElement('div')
    box.dataset.testid = 'app-canvas'
    box.innerHTML = '<button data-testid="strip-frame"></button><div data-bottom-bar><button data-testid="row-done"></button></div>'
    document.body.append(box)
    const wrapper = mount(AppPanel, { attachTo: document.body, props: { title: 'Frame', anchor: 'strip-frame' }, slots: { default: () => h('button', 'Row') } })
    await nextTick()
    return wrapper
  }

  it('lets a press on the bar work and stays open, where a press anywhere else closes it', async () => {
    const wrapper = await mountOverBar()
    const rowDone = document.querySelector<HTMLElement>('[data-testid="row-done"]')!
    const pressed = vi.fn()
    rowDone.addEventListener('click', pressed)

    rowDone.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    rowDone.focus()
    rowDone.click()
    await nextTick()
    expect(pressed).toHaveBeenCalledOnce()
    expect(wrapper.emitted('close')).toBeUndefined()

    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await nextTick()
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})

describe('the notice row (ticket 0985)', () => {
  it('lets a press on a notice\'s button act at once and stays open', async () => {
    const notices = document.createElement('div')
    notices.setAttribute('data-notice-row', '')
    notices.innerHTML = '<button data-testid="missed-project-export"></button>'
    document.body.append(notices)
    const wrapper = mountShell()
    await nextTick()
    const save = document.querySelector<HTMLElement>('[data-testid="missed-project-export"]')!
    const pressed = vi.fn()
    save.addEventListener('click', pressed)

    const down = new PointerEvent('pointerdown', { bubbles: true, cancelable: true })
    save.dispatchEvent(down)
    save.click()
    await nextTick()
    expect(down.defaultPrevented).toBe(false)
    expect(pressed).toHaveBeenCalledOnce()
    expect(wrapper.emitted('close')).toBeUndefined()
  })
})

describe('AppPanel opened on a section (ticket 0935)', () => {
  it('scrolls its body until the section it opens on starts at the top, and focuses that section\'s first control', async () => {
    const rect = (top: number, bottom: number) => ({ top, bottom, left: 0, right: 100, width: 100, height: bottom - top, x: 0, y: top }) as DOMRect
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.dataset.testid === 'panel-body') return rect(100, 400)
      if (this.hasAttribute('data-panel-entry')) return rect(700, 900)
      return rect(0, 0)
    })
    const wrapper = mount(AppPanel, {
      attachTo: document.body,
      props: { title: 'Frame', anchor: 'strip-frame' },
      slots: { default: () => [h('button', { type: 'button' }, 'Top'), h('section', { 'data-panel-entry': '' }, [h('p', 'Settings'), h('button', { type: 'button', 'data-testid': 'section-header' }, 'Settings')])] },
    })
    await nextTick()
    await nextTick()
    expect((wrapper.get('[data-testid="panel-body"]').element as HTMLElement).scrollTop).toBe(600)
    expect(document.activeElement).toBe(wrapper.get('[data-testid="section-header"]').element)
  })
})

describe('AppPanel placed (ticket 0971)', () => {
  it('tells its box on the screen once, as it first has its place under its button', async () => {
    const button = document.createElement('button')
    button.dataset.testid = 'strip-frame'
    document.body.append(button)
    const wrapper = mountShell({ anchor: 'strip-frame' })
    expect(wrapper.emitted('placed')).toBeUndefined()
    await flushPromises()
    await nextTick()
    expect(wrapper.emitted('placed')).toEqual([[{ x: expect.any(Number), y: expect.any(Number), width: expect.any(Number), height: expect.any(Number) }]])
    ;(wrapper.vm as unknown as { place: () => void }).place()
    await flushPromises()
    await nextTick()
    expect(wrapper.emitted('placed')).toHaveLength(1)
  })
})

describe('AppPanel taller than its room shows that it scrolls', () => {
  /** Gives the body a scroll of `whole` px shown `shown` px at a time, at `scrolled`, and tells it it scrolled. */
  async function scrollBody(wrapper: ReturnType<typeof mountShell>, { shown, whole, scrolled }: { shown: number; whole: number; scrolled: number }) {
    const body = wrapper.get('[data-testid="panel-body"]').element as HTMLElement
    Object.defineProperty(body, 'clientHeight', { configurable: true, value: shown })
    Object.defineProperty(body, 'scrollHeight', { configurable: true, value: whole })
    Object.defineProperty(body, 'scrollTop', { configurable: true, value: scrolled })
    body.dispatchEvent(new Event('scroll'))
    await nextTick()
    return body
  }

  it('fades no edge and shows no thumb when everything fits', async () => {
    const wrapper = mountShell()
    const body = await scrollBody(wrapper, { shown: 400, whole: 400, scrolled: 0 })
    expect(body.dataset.cut).toBe('none')
    expect(wrapper.find('[data-testid="panel-scroll-thumb"]').exists()).toBe(false)
  })

  it('fades the foot and shows a thumb, its share of the rail what shows, at the top before it is scrolled', async () => {
    const wrapper = mountShell()
    const body = await scrollBody(wrapper, { shown: 400, whole: 1000, scrolled: 0 })
    expect(body.dataset.cut).toBe('end')
    const thumb = wrapper.get('[data-testid="panel-scroll-thumb"]').element as HTMLElement
    expect(thumb.getAttribute('aria-hidden')).toBe('true')
    expect(thumb.style.getPropertyValue('--thumb-size')).toBe('0.4')
    expect(thumb.style.getPropertyValue('--thumb-at')).toBe('0')
  })

  it("fades both edges and moves the thumb down as it scrolls, to the rail's foot at the end", async () => {
    const wrapper = mountShell()
    const body = await scrollBody(wrapper, { shown: 400, whole: 1000, scrolled: 300 })
    expect(body.dataset.cut).toBe('both')
    const thumb = wrapper.get('[data-testid="panel-scroll-thumb"]').element as HTMLElement
    expect(thumb.style.getPropertyValue('--thumb-at')).toBe('0.5')

    await scrollBody(wrapper, { shown: 400, whole: 1000, scrolled: 600 })
    expect(body.dataset.cut).toBe('start')
    expect(thumb.style.getPropertyValue('--thumb-at')).toBe('1')
  })
})

describe('Under the Replace color strip (ticket 1470)', () => {
  it('ends above the strip and stays open while focus goes into it, not elsewhere', async () => {
    const harness = replaceColorHarness()
    const onClose = vi.fn()
    document.body.innerHTML = '<button data-testid="strip-project"></button>'
    const wrapper = mountWithReplaceColor(AppPanel, harness, () => ({ title: 'Project', anchor: 'strip-project', onClose }))
    const panel = wrapper.get<HTMLElement>('[data-testid="panel-dropdown"]')
    await flushPromises()
    harness.flow.menuTop.value = 300
    await flushPromises()
    const under = panel.element.style.maxHeight
    harness.flow.menuTop.value = 400
    await flushPromises()
    expect(parseFloat(panel.element.style.maxHeight) - parseFloat(under)).toBe(100)

    const elsewhere = document.createElement('button')
    const strip = document.createElement('button')
    strip.dataset.replaceStrip = ''
    document.body.append(strip, elsewhere)
    await panel.trigger('focusout', { relatedTarget: strip })
    expect(onClose).not.toHaveBeenCalled()
    await panel.trigger('focusout', { relatedTarget: elsewhere })
    expect(onClose).toHaveBeenCalledOnce()
    wrapper.unmount()
  })
})
