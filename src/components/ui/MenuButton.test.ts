import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import AppMenuItem from './AppMenuItem.vue'
import MenuButton from './MenuButton.vue'
import { menuTooltipBody } from './menuTooltipBody'

function mountMenu(props: Record<string, unknown> = {}, onSelect = vi.fn(), withSheet = false) {
  const Host = defineComponent({
    setup() {
      return () =>
        h(
          MenuButton,
          { label: 'Export', icon: 'export', ...props },
          {
            default: () => [
              h(AppMenuItem, { 'data-testid': 'png', onSelect: () => onSelect('png') }, () => 'PNG image'),
              h(AppMenuItem, { disabled: true, 'data-testid': 'svg', onSelect: () => onSelect('svg') }, () => 'SVG image'),
              h(AppMenuItem, { 'data-testid': 'pdf', onSelect: () => onSelect('pdf') }, () => 'PDF'),
            ],
            ...(withSheet ? { sheet: ({ close }: { close: () => void }) => h('div', { 'data-testid': 'sheet', onClick: close }, 'sheet') } : {}),
          },
        )
    },
  })
  return mount(Host, { attachTo: document.body })
}

function key(target: Element, name: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
}

describe('MenuButton', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
  })

  it('opens a menu with the right ARIA state', async () => {
    const wrapper = mountMenu()
    const button = wrapper.find('[aria-haspopup="menu"]')
    expect(button.attributes('aria-expanded')).toBe('false')

    await button.trigger('click')

    expect(button.attributes('aria-expanded')).toBe('true')
    expect(button.attributes('aria-controls')).toBe(wrapper.find('[role="menu"]').attributes('id'))
    expect(wrapper.findAll('[role="menuitem"]')).toHaveLength(3)
  })

  it('wraps an IconButton when icon-only, named by its label', async () => {
    const wrapper = mountMenu({ iconOnly: true, icon: 'menu', label: 'Menu' })
    const button = wrapper.find('[aria-haspopup]')
    expect(button.attributes('aria-label')).toBe('Menu')
    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('true')
  })

  it('announces a popover as a dialog', async () => {
    const wrapper = mountMenu({ popover: true })
    await wrapper.find('[aria-haspopup="dialog"]').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
  })

  it('gives a popover its own width and scrolls it inside the room under its button (tickets 1222, 1478)', async () => {
    const wrapper = mountMenu({ popover: true, popoverWidth: '21rem' })
    await wrapper.find('[aria-haspopup="dialog"]').trigger('click')
    await flushPromises()
    const style = wrapper.get<HTMLElement>('[role="dialog"]').element.style
    expect([style.width, style.maxHeight, style.overflowY]).toEqual(['21rem', `${window.innerHeight - 16}px`, 'auto'])
  })

  it('closes a popover when the focus leaves it, unless it stays for what it opened (ticket 1471)', async () => {
    for (const stays of [false, true]) {
      const wrapper = mountMenu({ popover: true, stays })
      const outside = document.body.appendChild(document.createElement('button'))
      await wrapper.find('[aria-haspopup="dialog"]').trigger('click')
      await wrapper.get('[role="dialog"]').trigger('focusout', { relatedTarget: outside })
      expect(wrapper.find('[role="dialog"]').exists()).toBe(stays)
      wrapper.unmount()
    }
  })

  it('hands a field being edited in a popover its Escape first, as a panel does, and closes on the next (ticket 1222)', async () => {
    const wrapper = mountMenu({ popover: true })
    await wrapper.find('[aria-haspopup="dialog"]').trigger('click')
    const field = document.createElement('input')
    field.dataset.handlesEscape = 'true'
    let heard = 0
    field.addEventListener('panel-escape', () => (heard += 1))
    wrapper.get('[role="dialog"]').element.append(field)
    field.focus()
    key(field, 'Escape')
    await wrapper.vm.$nextTick()
    expect(heard).toBe(1)
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
    field.remove()
    key(document.activeElement ?? document.body, 'Escape')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
  })

  it('closes on Escape and hands focus back to the button', async () => {
    const wrapper = mountMenu()
    await wrapper.find('[aria-haspopup]').trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(wrapper.find('[data-testid="png"]').element)

    key(document.activeElement!, 'Escape')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.find('[aria-haspopup]').element)
  })

  it('closes on a press outside, and on choosing an item with focus back on the button', async () => {
    const onSelect = vi.fn()
    const wrapper = mountMenu({}, onSelect)
    const button = wrapper.find('[aria-haspopup]')
    await button.trigger('click')
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)

    // The press that closed it swallowed its click; a fresh press on the button opens it again.
    await button.trigger('pointerdown')
    await button.trigger('click')
    await wrapper.find('[data-testid="pdf"]').trigger('click')
    expect(onSelect).toHaveBeenCalledWith('pdf')
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(button.element)
  })

  it('does nothing for a disabled item', async () => {
    const onSelect = vi.fn()
    const wrapper = mountMenu({}, onSelect)
    await wrapper.find('[aria-haspopup]').trigger('click')

    await wrapper.find('[data-testid="svg"]').trigger('click')

    expect(onSelect).not.toHaveBeenCalled()
    expect(wrapper.find('[role="menu"]').exists()).toBe(true)
  })

  it('keeps a disabled item with a reason natively disabled, in the shared Tooltip and with no native title (ADR 0035)', () => {
    const wrapper = mount(AppMenuItem, { props: { disabled: true, name: 'Paste', disabledBody: 'Copy something first.' }, slots: { default: () => 'Paste' } })

    const item = wrapper.get('[role="menuitem"]')
    expect(item.attributes('disabled')).toBeDefined()
    expect(item.attributes('title')).toBeUndefined()
    expect(wrapper.find('.app-menu-item-wrap').exists()).toBe(true)
  })

  it('does not open while disabled', async () => {
    const wrapper = mountMenu({ disabled: true, disabledBody: 'Nothing to export.' })
    await wrapper.find('[aria-haspopup]').trigger('click')
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
  })

  it('opens the sheet slot at every width, and closes it from the sheet', async () => {
    const wrapper = mountMenu({}, vi.fn(), true)
    const button = wrapper.find('[aria-haspopup]')
    expect(button.attributes('aria-haspopup')).toBe('dialog')

    await button.trigger('click')
    expect(wrapper.find('[data-testid="sheet"]').exists()).toBe(true)
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)

    await wrapper.find('[data-testid="sheet"]').trigger('click')
    expect(wrapper.find('[data-testid="sheet"]').exists()).toBe(false)
    expect(document.activeElement).toBe(button.element)
  })

  it('moves focus with the arrows, Home and End, skipping a disabled item, and closes on Tab', async () => {
    const wrapper = mountMenu()
    await wrapper.find('[aria-haspopup]').trigger('keydown', { key: 'ArrowUp' })
    const png = wrapper.find('[data-testid="png"]').element
    const pdf = wrapper.find('[data-testid="pdf"]').element
    expect(document.activeElement).toBe(pdf)
    key(pdf, 'Home')
    expect(document.activeElement).toBe(png)
    key(png, 'End')
    expect(document.activeElement).toBe(pdf)
    key(pdf, 'ArrowDown')
    expect(document.activeElement).toBe(png)
    key(png, 'ArrowDown')
    expect(document.activeElement).toBe(pdf)

    key(pdf, 'Tab')
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)
  })

  it('reports aria-expanded false again once closed', async () => {
    const wrapper = mountMenu()
    const button = wrapper.find('[aria-haspopup]')
    await button.trigger('click')
    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(button.attributes('aria-controls')).toBeUndefined()
  })

  it('shows the footer slot', async () => {
    const wrapper = mount(MenuButton, { props: { label: 'Export' }, slots: { footer: '<p data-testid="footer">x</p>' }, attachTo: document.body })
    await wrapper.find('[aria-haspopup]').trigger('click')
    expect(wrapper.find('[data-testid="footer"]').exists()).toBe(true)
  })

  it('falls back to a popover when it has no sheet', async () => {
    const wrapper = mountMenu()
    await wrapper.find('[aria-haspopup]').trigger('click')
    expect(wrapper.find('[role="menu"]').exists()).toBe(true)
  })

  it('keeps a sheet open for a press inside it, even one outside its own element', async () => {
    const wrapper = mountMenu({}, vi.fn(), true)
    const button = wrapper.find('[aria-haspopup]')
    await button.trigger('click')
    expect(button.attributes('aria-controls')).toBeUndefined()

    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[data-testid="sheet"]').exists()).toBe(true)
  })

  it('writes the Tooltip body from the names of what it opens', () => {
    expect(menuTooltipBody(['Set Frame', 'Rotate', 'Copy', 'Paste'])).toBe('Set Frame, Rotate, Copy, Paste.')
  })
})
