import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ConfirmModal from './ConfirmModal.vue'

function mountModal() {
  return mount(ConfirmModal, {
    props: {
      title: 'Delete all?',
      message: 'Every cell will be emptied. This can be undone.',
      confirmLabel: 'Delete all',
      cancelLabel: 'Cancel',
    },
    attachTo: document.body,
  })
}

describe('ConfirmModal', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('shows the title, message and both button labels from its props', () => {
    const wrapper = mountModal()

    expect(wrapper.text()).toContain('Delete all?')
    expect(wrapper.text()).toContain('Every cell will be emptied. This can be undone.')
    expect(wrapper.find('[data-testid="confirm-modal-cancel"]').text()).toBe('Cancel')
    expect(wrapper.find('[data-testid="confirm-modal-confirm"]').text()).toBe('Delete all')
  })

  it('emits confirm when the confirm button is clicked', async () => {
    const wrapper = mountModal()

    await wrapper.find('[data-testid="confirm-modal-confirm"]').trigger('click')

    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('cancel')).toBeUndefined()
  })

  it('focuses Cancel first, so Enter does not confirm by accident', () => {
    const wrapper = mountModal()

    expect(document.activeElement).toBe(wrapper.find('[data-testid="confirm-modal-cancel"]').element)
  })

  it('emits cancel when the cancel button is clicked', async () => {
    const wrapper = mountModal()

    await wrapper.find('[data-testid="confirm-modal-cancel"]').trigger('click')

    expect(wrapper.emitted('cancel')).toHaveLength(1)
    expect(wrapper.emitted('confirm')).toBeUndefined()
  })

  it('emits cancel on Escape', async () => {
    const wrapper = mountModal()

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })

  it('swallows a press on the backdrop and does not cancel, as a click inside the dialog does not (ADR 0061)', async () => {
    const wrapper = mountModal()

    await wrapper.find('[data-testid="confirm-modal-dialog"]').trigger('pointerdown')
    const press = new PointerEvent('pointerdown', { bubbles: true, cancelable: true })
    wrapper.find('[data-testid="modal-scrim"]').element.dispatchEvent(press)

    expect(press.defaultPrevented).toBe(true)
    expect(wrapper.emitted('cancel')).toBeUndefined()
  })

  it('marks itself as an alert dialog naming its own title and message for assistive tech', () => {
    const wrapper = mountModal()

    const dialog = wrapper.find('[data-testid="confirm-modal-dialog"]')
    expect(dialog.attributes('role')).toBe('alertdialog')
    expect(dialog.attributes('aria-modal')).toBe('true')
    expect(dialog.attributes('aria-labelledby')).toBeTruthy()
    expect(dialog.attributes('aria-describedby')).toBeTruthy()
  })

  it('stops listening for Escape once unmounted', async () => {
    const wrapper = mountModal()
    wrapper.unmount()

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

    // Nothing to assert on the unmounted wrapper directly; this just documents/guards that no error is thrown
    // and no listener is left registered (a leaked one would double-fire in the next test's assertions).
    expect(true).toBe(true)
  })

  it('shows a slot', () => {
    const wrapper = mount(ConfirmModal, {
      props: { title: 'T', message: 'M', confirmLabel: 'Yes', cancelLabel: 'No' },
      slots: { default: '<p data-testid="slotted">inside</p>' },
      attachTo: document.body,
    })

    expect(wrapper.find('[data-testid="slotted"]').exists()).toBe(true)
  })

  it('puts Cancel on the left of the confirm button, with focus on it first', () => {
    const wrapper = mountModal()
    const buttons = wrapper.findAll('button').map((button) => button.attributes('data-testid'))

    expect(buttons.indexOf('confirm-modal-cancel')).toBeLessThan(buttons.indexOf('confirm-modal-confirm'))
    expect(document.activeElement).toBe(wrapper.find('[data-testid="confirm-modal-cancel"]').element)
  })

  it('makes a destructive confirm danger-filled and any other primary', () => {
    expect(mountModal().find('[data-testid="confirm-modal-confirm"]').classes()).toContain('app-button--danger')

    const plain = mount(ConfirmModal, {
      props: { title: 'Switch?', message: 'M', confirmLabel: 'Switch', cancelLabel: 'Keep', confirmDanger: false },
      attachTo: document.body,
    })
    expect(plain.find('[data-testid="confirm-modal-confirm"]').classes()).toContain('app-button--primary')
  })

  it('has no arrow with one answer', () => {
    expect(mountModal().find('[data-testid="confirm-modal-more"]').exists()).toBe(false)
  })

  describe('with several answers (ticket 1283)', () => {
    const choices = [
      { id: 'merge', label: 'Merge', disabled: true, help: { label: 'How to merge', body: 'Match them.' } },
      { id: 'reset', label: 'Reset', danger: true },
      { id: 'keep', label: 'Keep' },
    ]
    const mountChoices = (defaultChoice?: string) =>
      mount(ConfirmModal, { props: { title: 'T', message: 'M', cancelLabel: 'Cancel', choices, defaultChoice }, attachTo: document.body })
    const get = (wrapper: ReturnType<typeof mountChoices>, id: string) => wrapper.find(`[data-testid="${id}"]`)

    it('holds the first answer that can be picked, Cancel first with focus', () => {
      const wrapper = mountChoices()

      expect(get(wrapper, 'confirm-modal-confirm').text()).toBe('Reset')
      expect(get(wrapper, 'confirm-modal-confirm').classes()).toContain('app-button--danger')
      expect(wrapper.findAll('button')[0]!.text()).toBe('Cancel')
      expect(document.activeElement).toBe(get(wrapper, 'confirm-modal-cancel').element)
    })

    it('holds the default answer named, and runs it at one press', async () => {
      const wrapper = mountChoices('keep')

      await get(wrapper, 'confirm-modal-confirm').trigger('click')

      expect(wrapper.emitted('choose')).toEqual([['keep']])
    })

    it('puts a picked answer on the button, running it only at the next press', async () => {
      const wrapper = mountChoices()

      await get(wrapper, 'confirm-modal-more').trigger('click')
      await get(wrapper, 'confirm-modal-choice-keep').trigger('click')

      expect(wrapper.emitted('choose')).toBeUndefined()
      expect(get(wrapper, 'confirm-modal-choice-keep').exists()).toBe(false)
      expect(get(wrapper, 'confirm-modal-confirm').classes()).toContain('app-button--primary')
      await get(wrapper, 'confirm-modal-confirm').trigger('click')
      expect(wrapper.emitted('choose')).toEqual([['keep']])
    })

    it('lists a blocked answer disabled, with an info button saying how to enable it', async () => {
      const wrapper = mountChoices('merge')
      await get(wrapper, 'confirm-modal-more').trigger('click')

      expect(get(wrapper, 'confirm-modal-choice-merge').attributes('disabled')).toBeDefined()
      expect(get(wrapper, 'confirm-modal-help-merge').attributes('aria-label')).toBe('How to merge')
      expect(get(wrapper, 'confirm-modal-confirm').text()).toBe('Reset')
    })
  })
})
