import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import InfoDialog from './InfoDialog.vue'

const props = { title: 'Grid', overview: 'Here you choose how much of the picture becomes one bead.', entries: [{ label: 'size', text: 'Grid width is the width of one cell.' }] }

describe('InfoDialog (ticket 1388)', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('shows the overview, then each entry under its label, with Close alone when opened from its button', async () => {
    const wrapper = mount(InfoDialog, { props, attachTo: document.body })
    expect(wrapper.get('[data-testid="info-dialog-overview"]').text()).toBe(props.overview)
    expect(wrapper.get('[data-testid="info-dialog-entry"]').text()).toBe('sizeGrid width is the width of one cell.')
    expect(wrapper.find('[data-testid="info-dialog-dont-show"]').exists()).toBe(false)
    expect(document.activeElement).toBe(wrapper.get('[data-testid="info-dialog-close"]').element)
    await wrapper.get('[data-testid="info-dialog-close"]').trigger('click')
    expect(wrapper.emitted('close')).toEqual([[false]])
  })

  it('reads Don\'t show again whichever way it closes: Close or Escape', async () => {
    const ticked = mount(InfoDialog, { props: { ...props, dontShowAgain: "Don't show again" }, attachTo: document.body })
    await ticked.get('[data-testid="info-dialog-dont-show"] input').setValue(true)
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await ticked.vm.$nextTick()
    expect(ticked.emitted('close')).toEqual([[true]])
    ticked.unmount()

    const left = mount(InfoDialog, { props: { ...props, dontShowAgain: "Don't show again" }, attachTo: document.body })
    await left.get('[data-testid="info-dialog-close"]').trigger('click')
    expect(left.emitted('close')).toEqual([[false]])
  })
})
