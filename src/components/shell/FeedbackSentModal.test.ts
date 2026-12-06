import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import FeedbackSentModal from './FeedbackSentModal.vue'

describe('FeedbackSentModal', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('thanks the sender and closes on Done', async () => {
    const wrapper = mount(FeedbackSentModal, { attachTo: document.body })
    expect(wrapper.text()).toContain('Thanks, your report was sent')
    await wrapper.get('[data-testid="feedback-sent-done"]').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('closes on Escape too', async () => {
    const wrapper = mount(FeedbackSentModal, { attachTo: document.body })
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wrapper.vm.$nextTick()
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})
