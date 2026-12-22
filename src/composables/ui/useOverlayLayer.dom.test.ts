import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { hasOpenLayer, useOverlayLayer } from './useOverlayLayer'
import { provideShellScope, type ShellScope } from './shellScope'

function layer(open: () => boolean, close: () => void) {
  return defineComponent({
    setup() {
      useOverlayLayer({ isOpen: open, root: () => undefined, close })
      return () => h('div')
    },
  })
}

function pressEscape(): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  document.body.dispatchEvent(event)
  return event
}

describe('useOverlayLayer', () => {
  it('closes only the top-most open layer, and keeps Escape from the handlers behind it', () => {
    const closeBottom = vi.fn()
    const closeTop = vi.fn()
    const behind = vi.fn()
    window.addEventListener('keydown', behind)
    mount(layer(() => true, closeBottom))
    const top = mount(layer(() => true, closeTop))

    const event = pressEscape()

    expect(closeTop).toHaveBeenCalledTimes(1)
    expect(closeBottom).not.toHaveBeenCalled()
    expect(behind).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(true)

    top.unmount()
    pressEscape()
    expect(closeBottom).toHaveBeenCalledTimes(1)
    window.removeEventListener('keydown', behind)
  })

  it('counts a layer only while it is open', async () => {
    const open = ref(false)
    const close = vi.fn()
    mount(layer(() => open.value, close))

    expect(hasOpenLayer()).toBe(false)
    pressEscape()
    expect(close).not.toHaveBeenCalled()

    open.value = true
    await Promise.resolve()
    expect(hasOpenLayer()).toBe(true)
    pressEscape()
    expect(close).toHaveBeenCalledTimes(1)
  })

  it('leaves other keys alone', () => {
    const close = vi.fn()
    mount(layer(() => true, close))

    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    document.body.dispatchEvent(event)

    expect(close).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
  })

  it('lets go of Escape once every layer is gone', () => {
    const wrapper = mount(layer(() => true, vi.fn()))
    wrapper.unmount()

    expect(hasOpenLayer()).toBe(false)
    expect(pressEscape().defaultPrevented).toBe(false)
  })
})

describe('a press outside', () => {
  const pressOn = (target: Element, init: PointerEventInit = {}) => {
    const event = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, ...init })
    target.dispatchEvent(event)
    return event
  }

  function panel(options: { close: () => void; outside?: 'close' | 'swallow' | 'through'; isOpener?: (target: Element) => boolean }) {
    return defineComponent({
      setup() {
        const el = ref<HTMLElement>()
        useOverlayLayer({ isOpen: () => true, root: () => el.value, ...options })
        return () => h('div', { ref: el, class: 'panel' }, [h('button', { class: 'inside' })])
      },
    })
  }

  /** Another control on the page: a press on it goes on once the layer has closed (ticket 1171). */
  function page() {
    const outside = document.createElement('button')
    document.body.append(outside)
    return outside
  }

  /** The Canvas, or any other part that is no control: a press on it only closes the layer. */
  function surface() {
    const outside = document.createElement('canvas')
    document.body.append(outside)
    return outside
  }

  it('closes the top-most layer only, stops the press and swallows the click, then the next press closes the one beneath', () => {
    const outside = surface()
    const closeBottom = vi.fn()
    const closeTop = vi.fn()
    mount(panel({ close: closeBottom }), { attachTo: document.body })
    mount(panel({ close: closeTop }), { attachTo: document.body })
    const behind = vi.fn()
    outside.addEventListener('pointerdown', behind)
    const clicked = vi.fn()
    outside.addEventListener('click', clicked)

    const first = pressOn(outside)
    outside.click()

    expect(closeTop).toHaveBeenCalledTimes(1)
    expect(closeBottom).not.toHaveBeenCalled()
    expect(first.defaultPrevented).toBe(true)
    expect(behind).not.toHaveBeenCalled()
    expect(clicked).not.toHaveBeenCalled()
  })

  it('leaves a press inside the layer, on its opener and on a dialog that is not a layer alone', () => {
    const outside = page()
    outside.className = 'opener'
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'alertdialog')
    document.body.append(dialog)
    const close = vi.fn()
    const wrapper = mount(panel({ close, isOpener: (target) => target.classList.contains('opener') }), { attachTo: document.body })

    pressOn(wrapper.get('.inside').element)
    pressOn(outside)
    pressOn(dialog)

    expect(close).not.toHaveBeenCalled()
  })

  it('closes the layer and lets the press go on when it lands on another control (ticket 1171)', () => {
    const outside = page()
    const behind = vi.fn()
    outside.addEventListener('pointerdown', behind)
    const clicked = vi.fn()
    outside.addEventListener('click', clicked)
    const close = vi.fn()
    mount(panel({ close }), { attachTo: document.body })

    const press = pressOn(outside)
    outside.click()

    expect(close).toHaveBeenCalledTimes(1)
    expect(press.defaultPrevented).toBe(false)
    expect(behind).toHaveBeenCalledTimes(1)
    expect(clicked).toHaveBeenCalledTimes(1)
  })

  it('treats an element with a control role as a control', () => {
    const close = vi.fn()
    mount(panel({ close }), { attachTo: document.body })
    const item = document.body.appendChild(document.createElement('div'))
    item.setAttribute('role', 'menuitem')

    expect(pressOn(item).defaultPrevented).toBe(false)
    expect(close).toHaveBeenCalledTimes(1)
  })

  it('treats a bare tabindex as no control: the Canvas takes focus and must never draw (ADR 0101)', () => {
    const close = vi.fn()
    mount(panel({ close }), { attachTo: document.body })
    const focusable = document.body.appendChild(document.createElement('div'))
    focusable.tabIndex = 0

    expect(pressOn(focusable).defaultPrevented).toBe(true)
    expect(close).toHaveBeenCalledTimes(1)
  })

  it('closes every layer a press on another control reaches, each by its own rules (a popover in a panel)', () => {
    const open = ref(true)
    const layerOf = defineComponent({
      setup() {
        const el = ref<HTMLElement>()
        useOverlayLayer({ isOpen: () => open.value, root: () => el.value, close: () => (open.value = false) })
        return () => h('div', { ref: el })
      },
    })
    const closePanel = vi.fn()
    mount(panel({ close: closePanel }), { attachTo: document.body })
    mount(layerOf, { attachTo: document.body })

    pressOn(page())

    expect(open.value).toBe(false)
    expect(closePanel).toHaveBeenCalledTimes(1)
  })

  it('swallows without closing when the layer demands an answer, even on another control', () => {
    const close = vi.fn()
    mount(panel({ close, outside: 'swallow' }), { attachTo: document.body })

    const press = pressOn(page())

    expect(press.defaultPrevented).toBe(true)
    expect(close).not.toHaveBeenCalled()
  })

  it('closes and lets the press go on when the layer stands aside for it', () => {
    const outside = surface()
    const behind = vi.fn()
    outside.addEventListener('pointerdown', behind)
    const close = vi.fn()
    mount(panel({ close, outside: 'through' }), { attachTo: document.body })

    const press = pressOn(outside)

    expect(close).toHaveBeenCalledTimes(1)
    expect(press.defaultPrevented).toBe(false)
    expect(behind).toHaveBeenCalledTimes(1)
  })

  it('hands the press on to the layer beneath once it has closed (an Info tip open in the Menu panel, ticket 0955)', () => {
    const outside = surface()
    const closeMenu = vi.fn()
    mount(panel({ close: closeMenu }), { attachTo: document.body })
    const tipOpen = ref(true)
    const tip = defineComponent({
      setup() {
        const el = ref<HTMLElement>()
        useOverlayLayer({ isOpen: () => tipOpen.value, root: () => el.value, close: () => (tipOpen.value = false), outside: 'through' })
        return () => h('span', { ref: el })
      },
    })
    mount(tip, { attachTo: document.body })

    const press = pressOn(outside)

    expect(tipOpen.value).toBe(false)
    expect(closeMenu).toHaveBeenCalledTimes(1)
    expect(press.defaultPrevented).toBe(true)
  })

  it('keeps the press from the layer beneath while a layer that stands aside stays open', () => {
    const closeBottom = vi.fn()
    mount(panel({ close: closeBottom }), { attachTo: document.body })
    mount(panel({ close: () => undefined, outside: 'through' }), { attachTo: document.body })

    pressOn(page())

    expect(closeBottom).not.toHaveBeenCalled()
  })

  it.each(['mouse', 'touch', 'pen'])('closes on a %s press on the Canvas, which never reaches it', (pointerType) => {
    const outside = surface()
    const drawn = vi.fn()
    outside.addEventListener('pointerdown', drawn)
    const close = vi.fn()
    mount(panel({ close }), { attachTo: document.body })

    pressOn(outside, { pointerType, isPrimary: true })

    expect(close).toHaveBeenCalledTimes(1)
    expect(drawn).not.toHaveBeenCalled()
  })

  it("ignores a pinch's second finger", () => {
    const close = vi.fn()
    mount(panel({ close }), { attachTo: document.body })

    pressOn(page(), { pointerType: 'touch', isPrimary: false })

    expect(close).not.toHaveBeenCalled()
  })
})

describe('useOverlayLayer in a boxed shell (ticket 0797)', () => {
  /** A layer of a shell living in `box`, as the Homepage's demo editor is. */
  /** An open layer with an element of its own, in `scope` when given. */
  function rootedLayer(close: () => void, scope?: ShellScope) {
    const own = document.body.appendChild(document.createElement('div'))
    const child = defineComponent({
      setup() {
        useOverlayLayer({ isOpen: () => true, root: () => own, close })
        return () => h('div')
      },
    })
    return defineComponent({
      setup() {
        if (scope) provideShellScope(scope)
        return () => h(child)
      },
    })
  }

  function press(target: Element): PointerEvent {
    const event = new PointerEvent('pointerdown', { bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    return event
  }

  it('hears presses and Escape only inside its box, and the page layer beneath hears the rest', () => {
    const box = document.body.appendChild(document.createElement('div'))
    const inside = box.appendChild(document.createElement('button'))
    const outside = document.body.appendChild(document.createElement('canvas'))
    const scope: ShellScope = { root: () => box, teleportTo: 'body' }
    const closePage = vi.fn()
    const closeBoxed = vi.fn()
    const page = mount(rootedLayer(closePage))
    const boxed = mount(rootedLayer(closeBoxed, scope))

    const outsidePress = press(outside)
    expect(closePage).toHaveBeenCalledTimes(1)
    expect(closeBoxed).not.toHaveBeenCalled()
    expect(outsidePress.defaultPrevented).toBe(true)

    press(inside)
    expect(closeBoxed).toHaveBeenCalledTimes(1)
    inside.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(closeBoxed).toHaveBeenCalledTimes(2)
    expect(closePage).toHaveBeenCalledTimes(1)

    expect(hasOpenLayer()).toBe(true)
    expect(hasOpenLayer(scope)).toBe(true)
    page.unmount()
    expect(hasOpenLayer()).toBe(false)
    expect(hasOpenLayer(scope)).toBe(true)
    boxed.unmount()
    box.remove()
    outside.remove()
  })

  it("leaves a press on the page's own control in the box alone: the layer stays open and the press goes on (ticket 0830)", () => {
    const box = document.body.appendChild(document.createElement('div'))
    const own = box.appendChild(document.createElement('button'))
    const other = box.appendChild(document.createElement('canvas'))
    const scope: ShellScope = { root: () => box, teleportTo: 'body', pagesOwn: (target) => target === own }
    const close = vi.fn()
    const boxed = mount(rootedLayer(close, scope))

    const ownPress = press(own)
    expect(close).not.toHaveBeenCalled()
    expect(ownPress.defaultPrevented).toBe(false)

    const otherPress = press(other)
    expect(close).toHaveBeenCalledTimes(1)
    expect(otherPress.defaultPrevented).toBe(true)
    boxed.unmount()
    box.remove()
  })
})
