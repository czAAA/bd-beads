import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import AppButton from './AppButton.vue'
import AppSwitch from './AppSwitch.vue'
import AppTooltip from './AppTooltip.vue'
import IconButton from './IconButton.vue'
import InfoTooltipButton from './InfoTooltipButton.vue'
import { CONTROLS, type ControlDeps } from '../../composables/shell/controlRegistry'
import type { TooltipProps } from './tooltipProps'
import { TOOLTIP_HOLD_MS } from '../../domain/hold'
import { closePanel } from '../../testUtils/pill'
import { fakeMatchMedia } from '../../testUtils/fakeMatchMedia'
import { fakeTimers } from '../../testUtils/fakeClock'
import { bareProject } from '../../testUtils/layerFields'
import { withoutComments } from '../../testUtils/styleSources'

describe('AppButton', () => {
  it.each(['primary', 'secondary', 'in-box', 'toolbox', 'text', 'danger', 'link'] as const)('draws the %s variant', (variant) => {
    const button = mount(AppButton, { props: { variant }, slots: { default: 'Save Project' } }).get('button')
    expect(button.classes()).toContain(`app-button--${variant}`)
    expect(button.classes()).toContain('ui-control')
    expect(button.text()).toBe('Save Project')
    expect(button.attributes('type')).toBe('button')
  })

  it('puts the leading icon before the label and a trailing chevron after it', () => {
    const button = mount(AppButton, {
      props: { icon: 'export', trailingIcon: 'chevron-down' },
      slots: { default: 'Export' },
    }).get('button')
    const icons = button.findAll('svg').map((svg) => svg.attributes('data-icon'))
    expect(icons).toEqual(['export', 'chevron-down'])
    expect(button.findAll('svg').every((svg) => svg.attributes('aria-hidden') === 'true')).toBe(true)
  })

  it('has the three heights of the Button card', () => {
    for (const size of ['md', 'lg', 'sm'] as const) {
      expect(mount(AppButton, { props: { size } }).get('button').classes()).toContain(`app-button--${size}`)
    }
  })

  it('announces a selected segment with aria-pressed, and says nothing when it is not a toggle', () => {
    expect(mount(AppButton, { props: { selected: true } }).get('button').attributes('aria-pressed')).toBe('true')
    expect(mount(AppButton, { props: { selected: false } }).get('button').attributes('aria-pressed')).toBe('false')
    expect(mount(AppButton).get('button').attributes('aria-pressed')).toBeUndefined()
  })

  it('is aria-disabled, stays focusable, ignores a click and says why in its Tooltip', async () => {
    const onClick = vi.fn()
    const wrapper = mount(AppButton, {
      attachTo: document.body,
      props: { disabled: true, label: 'Remove Frame', disabledBody: 'There is no Frame to remove.' },
      attrs: { onClick },
      slots: { default: 'Remove Frame' },
    })
    const button = wrapper.get('button')
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('disabled')).toBeUndefined()
    await button.trigger('click')
    expect(onClick).not.toHaveBeenCalled()
    await wrapper.get('.app-tooltip').trigger('pointerenter', { pointerType: 'mouse' })
    expect(wrapper.get('.app-tooltip__body').text()).toBe('There is no Frame to remove.')
  })

  it('shows no Tooltip unless it is given one, and none when disabled without a reason', () => {
    expect(mount(AppButton, { slots: { default: 'New Project' } }).find('.app-tooltip').exists()).toBe(false)
    expect(mount(AppButton, { props: { disabled: true, tooltip: 'Start an empty canvas.' } }).find('.app-tooltip').exists()).toBe(false)
  })

  it('shows a sentence that adds to the label as its Tooltip', async () => {
    const wrapper = mount(AppButton, { attachTo: document.body, props: { tooltip: 'Start an empty canvas.' }, slots: { default: 'New Project' } })
    await wrapper.get('.app-tooltip').trigger('pointerenter', { pointerType: 'mouse' })
    expect(wrapper.get('[role="tooltip"]').text()).toBe('Start an empty canvas.')
    expect(wrapper.get('button').text()).toBe('New Project')
  })

  it('draws a link in danger without a box, and takes a registry action for its label and reason', async () => {
    const link = mount(AppButton, { props: { variant: 'link', icon: 'delete', danger: true }, slots: { default: 'Delete all' } }).get('button')
    expect(link.classes()).toEqual(expect.arrayContaining(['app-button--link', 'app-button--danger-link']))
    expect(link.get('svg').attributes('data-icon')).toBe('delete')

    const action = CONTROLS.find((c) => c.id === 'rotate')!
    const withReason = { ...action, enabled: () => false, disabledBody: () => 'Set a Frame first.' }
    const wrapper = mount(AppButton, { attachTo: document.body, props: { action: withReason, deps: {} as ControlDeps } })
    expect(wrapper.get('button').text()).not.toBe('')
    expect(wrapper.get('button').attributes('aria-disabled')).toBe('true')
    await wrapper.get('.app-tooltip').trigger('pointerenter', { pointerType: 'mouse' })
    expect(wrapper.get('.app-tooltip__body').text()).toBe('Set a Frame first.')
  })
})

describe('IconButton', () => {
  it('takes its accessible name from its label and shows it as a tooltip that screen readers skip', () => {
    const wrapper = mount(IconButton, { props: { icon: 'keyboard', label: 'Keyboard shortcuts', shape: 'round', tooltip: true } })
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('Keyboard shortcuts')
    expect(button.classes()).toContain('icon-btn--round')
    expect(wrapper.get('[role="tooltip"]').text()).toBe('Keyboard shortcuts')
    expect(wrapper.get('[role="tooltip"]').attributes('aria-hidden')).toBe('true')
    expect(button.attributes('aria-describedby')).toBeUndefined()
  })

  it.each(['secondary', 'in-box', 'toolbox', 'plain'] as const)('draws the %s look', (variant) => {
    expect(mount(IconButton, { props: { icon: 'zoom-in', label: 'Zoom in', variant } }).get('button').classes()).toContain(
      `icon-btn--${variant}`,
    )
  })
})

describe('InfoTooltipButton (ticket 0651)', () => {
  it('is a plain info icon named for what it explains, with the explanation as its Tooltip', async () => {
    const wrapper = mount(InfoTooltipButton, { attachTo: document.body, props: { label: 'What Letters does', body: 'Print each letter.' } })
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('What Letters does')
    expect(button.classes()).toContain('icon-btn--info')
    expect(button.get('svg').attributes('data-icon')).toBe('info')
    await wrapper.get('.app-tooltip').trigger('pointerenter', { pointerType: 'mouse' })
    expect(wrapper.get('.app-tooltip__body').text()).toBe('Print each letter.')
  })

  it('opens its note above it on a tap, keeps it until the next tap anywhere, and a tap on it closes it (ticket 0844)', async () => {
    const wrapper = mount(InfoTooltipButton, { attachTo: document.body, props: { label: 'What Letters does', body: 'Print each letter.' } })
    const bubble = wrapper.get('[role="tooltip"]')
    const tap = async () => {
      for (const type of ['pointerdown', 'pointerup', 'pointerleave'] as const) await wrapper.get('button').trigger(type, { pointerType: 'touch' })
      await wrapper.get('button').trigger('click')
    }
    expect(wrapper.findComponent(AppTooltip).props()).toMatchObject({ placement: 'top', opensOnClick: true })

    await tap()
    expect(bubble.isVisible()).toBe(true)
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', isPrimary: true }))
    await nextTick()
    expect(bubble.isVisible()).toBe(false)

    await tap()
    expect(bubble.isVisible()).toBe(true)
    await tap()
    expect(bubble.isVisible()).toBe(false)
  })
})

describe('IconButton disabled (ticket 327)', () => {
  it('is aria-disabled, stays focusable, ignores a click and says why in its Tooltip', async () => {
    const onClick = vi.fn()
    const wrapper = mount(IconButton, {
      attachTo: document.body,
      props: { icon: 'undo', label: 'Undo', disabled: true, disabledBody: 'Nothing to undo.', tooltip: true },
      attrs: { onClick },
    })
    const button = wrapper.get('button')
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('disabled')).toBeUndefined()
    await button.trigger('click')
    expect(onClick).not.toHaveBeenCalled()
    await wrapper.get('.app-tooltip').trigger('pointerenter', { pointerType: 'mouse' })
    expect(wrapper.get('.app-tooltip__body').text()).toBe('Nothing to undo.')
  })

  it('shows no Tooltip when disabled with no reason given', () => {
    const wrapper = mount(IconButton, { props: { icon: 'undo', label: 'Undo', disabled: true, tooltip: true } })
    expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
  })
})

describe('IconButton variants and registry action (ticket 330)', () => {
  it('shows no Tooltip unless it is given one', () => {
    const wrapper = mount(IconButton, { props: { icon: 'zoom-in', label: 'Zoom in' } })
    expect(wrapper.find('[role="tooltip"]').exists()).toBe(false)
    expect(wrapper.get('button').attributes('aria-label')).toBe('Zoom in')
  })

  it('passes a body and a key through to its Tooltip', async () => {
    const wrapper = mount(IconButton, {
      attachTo: document.body,
      props: { icon: 'paint', label: 'Paint', hotkey: '1', tooltip: { body: 'Click or drag to paint.' } },
    })
    await wrapper.get('.app-tooltip').trigger('pointerenter', { pointerType: 'mouse' })
    expect(wrapper.get('.app-tooltip__name').text()).toBe('Paint')
    expect(wrapper.get('.app-tooltip__body').text()).toBe('Click or drag to paint.')
    expect(wrapper.text()).toContain('1')
  })

  it('draws the tool tab: underline when selected, and the key badge, drawn not written, only with showHotkey', () => {
    const tool = (props: object) => mount(IconButton, { props: { icon: 'paint', label: 'Paint', variant: 'tool', hotkey: '1', ...props } })
    const selected = tool({ selected: true, showHotkey: true })
    expect(selected.get('button').classes()).toEqual(expect.arrayContaining(['icon-btn--tool', 'icon-btn--selected']))
    expect(selected.get('button').attributes('aria-pressed')).toBe('true')
    expect(selected.get('button').attributes('aria-keyshortcuts')).toBe('1')
    expect(selected.get('.icon-btn__key').attributes('data-key')).toBe('1')
    // The key is drawn, not text: the tab's name stays its own words, the label it shows (ticket 0856).
    expect(selected.get('button').text()).toBe('')
    expect(tool({}).find('.icon-btn__key').exists()).toBe(false)
    expect(tool({ showHotkey: true, hotkey: undefined }).find('.icon-btn__key').exists()).toBe(false)
  })

  it('reads its name, key and body from a registry action', async () => {
    const action = CONTROLS.find((c) => c.id === 'tool-paint')!
    const wrapper = mount(IconButton, { attachTo: document.body, props: { action } })
    expect(wrapper.get('button').attributes('aria-label')).toBe('Paint')
    expect(wrapper.get('svg').attributes('data-icon')).toBe('paint')
    await wrapper.get('.app-tooltip').trigger('pointerenter', { pointerType: 'mouse' })
    expect(wrapper.get('.app-tooltip__name').text()).toBe('Paint')
  })

  it('reads the action\'s touch line on a touch device, its own line with a mouse (ticket 0845)', async () => {
    const action = CONTROLS.find((c) => c.id === 'tool-paste')!
    const bodyOn = async (coarse: boolean) => {
      vi.stubGlobal('matchMedia', fakeMatchMedia({ '(pointer: coarse)': coarse }).matchMedia)
      const wrapper = mount(IconButton, { attachTo: document.body, props: { action } })
      try {
        await wrapper.get('.app-tooltip').trigger('pointerenter', { pointerType: 'mouse' })
        return wrapper.get('.app-tooltip__body').text()
      } finally {
        wrapper.unmount()
        vi.unstubAllGlobals()
      }
    }
    expect(await bodyOn(true)).toBe('Tap where the copy goes.')
    expect(await bodyOn(false)).toBe('Hover to preview the copied piece, then stamp it with a click.')
  })

  it('reads its enabled state and disabled reason from a registry action', async () => {
    const action = CONTROLS.find((c) => c.id === 'rotate')!
    const withReason = { ...action, enabled: () => false, disabledBody: () => 'Set a Frame first.' }
    const onClick = vi.fn()
    const wrapper = mount(IconButton, { attachTo: document.body, props: { action: withReason, deps: {} as ControlDeps }, attrs: { onClick } })
    expect(wrapper.get('button').attributes('aria-disabled')).toBe('true')
    await wrapper.get('button').trigger('click')
    expect(onClick).not.toHaveBeenCalled()
    await wrapper.get('.app-tooltip').trigger('pointerenter', { pointerType: 'mouse' })
    expect(wrapper.get('.app-tooltip__body').text()).toBe('Set a Frame first.')
  })
})

describe('AppTooltip props (ticket 327)', () => {
  it('types `disabledBody` as required when `disabled` is set', () => {
    const ok: TooltipProps[] = [{ name: 'Undo' }, { name: 'Undo', hotkey: 'Z', body: 'x' }, { name: 'Undo', disabled: true, disabledBody: 'Why' }]
    // @ts-expect-error a disabled Tooltip has to say why
    const missing: TooltipProps = { name: 'Undo', disabled: true }
    expect([ok.length, missing.name]).toEqual([3, 'Undo'])
  })
})

describe('AppTooltip', () => {
  /** A mouse or hovering pen resting on the trigger past the hover delay. */
  async function hover(wrapper: VueWrapper, init: PointerEventInit = { pointerType: 'mouse' }) {
    fakeTimers()
    await wrapper.trigger('pointerenter', init)
    vi.advanceTimersByTime(400)
    await nextTick()
  }

  function tooltip() {
    return mount(AppTooltip, {
      attachTo: document.body,
      props: { name: 'An estimate' },
      slots: { default: '<button type="button" :aria-describedby="params.describedby">?</button>' },
    })
  }

  it('shows while a mouse hovers its trigger and hides when it leaves', async () => {
    const wrapper = tooltip()
    const bubble = wrapper.get('[role="tooltip"]')
    expect(bubble.isVisible()).toBe(false)

    await hover(wrapper)
    expect(bubble.isVisible()).toBe(true)
    await wrapper.trigger('pointerleave')
    expect(bubble.isVisible()).toBe(false)
  })

  it('shows the name, a key chip and a description line when given them (ticket 251)', async () => {
    const wrapper = mount(AppTooltip, {
      attachTo: document.body,
      props: { name: 'Paint', hotkey: '1', body: 'Click or drag to paint.' },
      slots: { default: '<button type="button">x</button>' },
    })
    await hover(wrapper)

    expect(wrapper.get('.app-tooltip__name').text()).toBe('Paint')
    expect(wrapper.get('.app-tooltip__key').text()).toBe('1')
    expect(wrapper.get('.app-tooltip__body').text()).toBe('Click or drag to paint.')
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(true)
  })

  it('shows the name and the reason, with no key chip, for a disabled trigger (ticket 327)', async () => {
    const wrapper = mount(AppTooltip, {
      attachTo: document.body,
      props: { name: 'Undo', hotkey: undefined, body: 'Hidden', disabled: true, disabledBody: 'Nothing to undo.' },
      slots: { default: '<button type="button" aria-disabled="true">x</button>' },
    })
    await hover(wrapper)

    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(true)
    expect(wrapper.get('.app-tooltip__name').text()).toBe('Undo')
    expect(wrapper.get('.app-tooltip__body').text()).toBe('Nothing to undo.')
    expect(wrapper.get('.app-tooltip__body').classes()).toContain('app-tooltip__body--disabled')
    expect(wrapper.find('.app-tooltip__key').exists()).toBe(false)
  })

  it('shows a disabled trigger\'s reason on focus and on a long press', async () => {
    fakeTimers()
    const wrapper = mount(AppTooltip, {
      attachTo: document.body,
      props: { name: 'Undo', disabled: true, disabledBody: 'Nothing to undo.' },
      slots: { default: '<button type="button" aria-disabled="true">x</button>' },
    })
    await wrapper.get('button').trigger('focusin')
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(true)
    await wrapper.trigger('focusout')
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(false)

    await wrapper.trigger('pointerdown', { pointerType: 'touch' })
    vi.advanceTimersByTime(TOOLTIP_HOLD_MS)
    await nextTick()
    expect(wrapper.get('.app-tooltip__body').text()).toBe('Nothing to undo.')
  })

  it('shows a disabled trigger\'s reason on a click or tap, though the click is swallowed, and hides on Escape (ticket 453)', async () => {
    const wrapper = mount(AppTooltip, {
      attachTo: document.body,
      props: { name: 'Undo', disabled: true, disabledBody: 'Nothing to undo.' },
      slots: { default: '<button type="button" aria-disabled="true" @click.capture.stop>x</button>' },
    })
    await wrapper.get('button').trigger('pointerdown', { pointerType: 'touch' })
    await wrapper.get('button').trigger('pointerup', { pointerType: 'touch' })
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(false)
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(true)
    expect(wrapper.get('.app-tooltip__body').text()).toBe('Nothing to undo.')

    await wrapper.trigger('keydown', { key: 'Escape' })
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(false)
  })

  it('closes a click-shown tip on a press elsewhere, and shows nothing on a click of an enabled trigger', async () => {
    const wrapper = mount(AppTooltip, {
      attachTo: document.body,
      props: { name: 'Undo', disabled: true, disabledBody: 'Nothing to undo.' },
      slots: { default: '<button type="button" aria-disabled="true">x</button>' },
    })
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(true)
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', isPrimary: true }))
    await nextTick()
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(false)
    wrapper.unmount()

    const enabled = tooltip()
    await enabled.get('button').trigger('click')
    expect(enabled.get('[role="tooltip"]').isVisible()).toBe(false)
  })

  it('waits 0.4 s of hover before showing, and not at all if the pointer leaves first', async () => {
    fakeTimers()
    const wrapper = tooltip()
    const bubble = wrapper.get('[role="tooltip"]')
    await wrapper.trigger('pointerenter', { pointerType: 'mouse' })
    vi.advanceTimersByTime(399)
    await nextTick()
    expect(bubble.isVisible()).toBe(false)
    vi.advanceTimersByTime(1)
    await nextTick()
    expect(bubble.isVisible()).toBe(true)
    await wrapper.trigger('pointerleave')

    await wrapper.trigger('pointerenter', { pointerType: 'mouse' })
    vi.advanceTimersByTime(200)
    await wrapper.trigger('pointerleave')
    vi.advanceTimersByTime(1000)
    await nextTick()
    expect(bubble.isVisible()).toBe(false)
  })

  it('hides on a press of its trigger, and hover shows it again only once the pointer has left and come back', async () => {
    const wrapper = tooltip()
    const bubble = wrapper.get('[role="tooltip"]')
    await hover(wrapper)
    expect(bubble.isVisible()).toBe(true)
    await wrapper.trigger('pointerdown', { pointerType: 'mouse' })
    expect(bubble.isVisible()).toBe(false)
    await wrapper.trigger('pointerup', { pointerType: 'mouse' })

    await hover(wrapper)
    expect(bubble.isVisible()).toBe(false)

    await wrapper.trigger('pointerleave', { clientX: 500, clientY: 500 })
    await hover(wrapper)
    expect(bubble.isVisible()).toBe(true)
  })

  it('stays hidden after a drag that captured the pointer, whose leave and enter come with the pointer still on the trigger', async () => {
    const wrapper = tooltip()
    const bubble = wrapper.get('[role="tooltip"]')
    vi.spyOn(wrapper.element, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: 100, y: 100, width: 56, height: 28 }))
    await hover(wrapper)
    expect(bubble.isVisible()).toBe(true)
    await wrapper.trigger('pointerdown', { pointerType: 'mouse', buttons: 1 })
    await wrapper.trigger('pointerleave', { clientX: 128, clientY: 114 })
    await hover(wrapper)
    expect(bubble.isVisible()).toBe(false)
  })

  it('still shows for a mouse after a tap, whose leave comes where the finger lifted', async () => {
    const wrapper = tooltip()
    vi.spyOn(wrapper.element, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: 100, y: 100, width: 56, height: 28 }))
    await wrapper.trigger('pointerdown', { pointerType: 'touch' })
    await wrapper.trigger('pointerup', { pointerType: 'touch' })
    await wrapper.trigger('pointerleave', { pointerType: 'touch', clientX: 128, clientY: 114 })
    await hover(wrapper)
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(true)
  })

  it('does not show for a touch', async () => {
    const wrapper = tooltip()
    await wrapper.trigger('pointerenter', { pointerType: 'touch' })
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(false)
  })

  it('shows for a hovering pen, like a mouse', async () => {
    const wrapper = tooltip()
    await hover(wrapper, { pointerType: 'pen', buttons: 0 })
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(true)
    await wrapper.trigger('pointerleave', { pointerType: 'pen' })
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(false)
  })

  it('does not show for a pen that enters with its tip down (a pen that cannot hover)', async () => {
    const wrapper = tooltip()
    await hover(wrapper, { pointerType: 'pen', buttons: 1 })
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(false)
  })

  it('shows on a long touch or pen press and hides on release (ticket 166: tooltips become long-press)', async () => {
    fakeTimers()
    for (const pointerType of ['touch', 'pen'] as const) {
      const wrapper = tooltip()
      await wrapper.trigger('pointerdown', { pointerType })
      expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(false)

      vi.advanceTimersByTime(TOOLTIP_HOLD_MS)
      await wrapper.vm.$nextTick()
      expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(true)

      await wrapper.trigger('pointerup', { pointerType })
      expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(false)
    }
  })

  it('does not press the control on the release of a long press that showed the tip, and does on a tap (ticket 0844)', async () => {
    const pressed = vi.fn()
    const wrapper = mount(AppTooltip, {
      attachTo: document.body,
      props: { name: 'Row highlight' },
      slots: { default: '<button type="button">x</button>' },
      attrs: { onClick: pressed },
    })
    const button = wrapper.get('button')
    fakeTimers()
    await button.trigger('pointerdown', { pointerType: 'touch' })
    vi.advanceTimersByTime(TOOLTIP_HOLD_MS)
    await button.trigger('pointerup', { pointerType: 'touch' })
    await button.trigger('click')
    expect(pressed).not.toHaveBeenCalled()

    await button.trigger('pointerdown', { pointerType: 'touch' })
    await button.trigger('pointerup', { pointerType: 'touch' })
    await button.trigger('click')
    expect(pressed).toHaveBeenCalledTimes(1)
  })

  it('does not open from a long-press timer whose press already lifted', async () => {
    fakeTimers()
    const wrapper = tooltip()
    await wrapper.trigger('pointerdown', { pointerType: 'touch' })
    await wrapper.trigger('pointerup', { pointerType: 'touch' })
    vi.advanceTimersByTime(TOOLTIP_HOLD_MS)
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(false)
  })

  it('shows on keyboard focus, hides on Escape, and describes its trigger', async () => {
    const wrapper = tooltip()
    const button = wrapper.get('button')
    await button.trigger('focusin')
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(true)
    expect(button.attributes('aria-describedby')).toBe(wrapper.get('[role="tooltip"]').attributes('id'))

    await button.trigger('keydown', { key: 'Escape' })
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(false)
  })

  it('shows nothing while suppressed, and hides a showing tip once it is (ticket 0857)', async () => {
    const wrapper = tooltip()
    const button = wrapper.get('button')
    await button.trigger('focusin')
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(true)

    await wrapper.setProps({ suppressed: true })
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(false)
    await hover(wrapper)
    await button.trigger('focusin')
    expect(wrapper.get('[role="tooltip"]').isVisible()).toBe(false)
  })
})

describe('the controls follow the interaction rules and use only tokens', () => {
  const files = ['AppButton', 'IconButton', 'AppTooltip']
  const styleOf = (name: string) => {
    const source = readFileSync(resolve(__dirname, `${name}.vue`), 'utf8')
    return withoutComments(/<style scoped>([\s\S]*)<\/style>/.exec(source)![1])
  }

  it.each(files)('%s hovers only with a fine pointer', (name) => {
    const style = styleOf(name)
    const outsideHoverMedia = style.replace(/@media \(hover: hover\) \{[\s\S]*?\n\}/g, '')
    expect(outsideHoverMedia).not.toContain(':hover')
  })

  it.each(files)('%s writes no raw colors, durations, shadows or z-index', (name) => {
    const style = styleOf(name)
    expect(style).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i)
    expect(style).not.toMatch(/\d+m?s\b/)
    expect(style).not.toMatch(/box-shadow:(?!\s*var\()|z-index:\s*\d/)
    // px only for hairline borders and the focus ring's offset.
    for (const px of style.match(/[\d.]+px/g) ?? []) expect(['1px', '2px', '3px']).toContain(px)
  })

  it.each(files.filter((name) => name !== 'AppTooltip'))('%s shows the focus ring from the keyboard only', (name) => {
    const style = styleOf(name)
    expect(style).toContain(':focus-visible')
    expect(style).toContain('var(--focus-ring)')
    expect(style).not.toMatch(/:focus(?!-visible)/)
  })

  it.each(files.filter((name) => name !== 'AppTooltip'))(
    '%s drops the pressed shrink under reduced motion',
    (name) => {
      expect(styleOf(name)).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*transform: none/)
    },
  )
})

describe('New Project', () => {
  it('is the primary Button with the plus icon', async () => {
    const { default: App } = await import('../../App.vue')
    const wrapper = mount(App)
    // The Menu opens on its New Project form over the empty Canvas, which shows its buttons once it is put away.
    await closePanel(wrapper)
    const button = wrapper.get('[data-testid="phone-bar-new-project"]')
    expect(button.classes()).toEqual(expect.arrayContaining(['app-button', 'app-button--primary']))
    expect(button.get('svg').attributes('data-icon')).toBe('plus')
  })
})

describe('AppSwitch', () => {
  it('is a switch that follows its model and flips it on a click', async () => {
    const wrapper = mount(AppSwitch, { props: { modelValue: false, label: 'Row highlight' } })
    const button = wrapper.get('button')
    expect(button.attributes('role')).toBe('switch')
    expect(button.attributes('aria-label')).toBe('Row highlight')
    expect(button.attributes('aria-checked')).toBe('false')
    await button.trigger('click')
    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
    await wrapper.setProps({ modelValue: true })
    expect(button.attributes('aria-checked')).toBe('true')
  })

  it('does nothing on a click while it is disabled, and stays focusable', async () => {
    const wrapper = mount(AppSwitch, { props: { modelValue: false, label: 'Row highlight', disabled: true } })
    const button = wrapper.get('button')
    await button.trigger('click')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('disabled')).toBeUndefined()
  })

  it('shows its registry action as a Tooltip', () => {
    const wrapper = mount(AppSwitch, { props: { modelValue: true, action: CONTROLS.find((control) => control.id === 'row-highlight') } })
    expect(wrapper.findComponent(AppTooltip).exists()).toBe(true)
  })

  it('has no Tooltip of its name alone, which stands beside it, but says why it is off limits', () => {
    const action = CONTROLS.find((control) => control.id === 'color-counts')
    const at = (rowMarks: boolean) => {
      const project = bareProject({ beads: {}, frame: { row: 0, column: 0, rows: 2, columns: 2, technique: 'loom', beads: {}, ...(rowMarks ? {} : { rowMarks: false }) } })
      return mount(AppSwitch, { props: { modelValue: true, action, deps: { activeProject: () => project } } }).findComponent(AppTooltip)
    }
    expect(at(true).exists()).toBe(false)
    expect(at(false).props()).toMatchObject({ disabled: true, disabledBody: 'Row marks are hidden.' })
  })
})
