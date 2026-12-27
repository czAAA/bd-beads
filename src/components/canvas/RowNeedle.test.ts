import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { en } from '../../i18n/en'
import RowNeedle from './RowNeedle.vue'

const anchor = { x: 100, y: 60, length: 32, scale: 1, degrees: 90, seen: true }
const mountNeedle = (props: Partial<InstanceType<typeof RowNeedle>['$props']> = {}) => mount(RowNeedle, { props: { anchor, threaded: false, ...props }, attachTo: document.body })

describe('the needle\'s button (ticket 1519)', () => {
  it('turns into Clear the thread and back as one button, so the focus stays on it', async () => {
    const wrapper = mountNeedle()
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe(en.rowProgress.showThread)
    button.element.focus()
    await button.trigger('click')
    expect(wrapper.emitted('press')).toHaveLength(1)

    await wrapper.setProps({ threaded: true })
    expect(document.activeElement).toBe(button.element)
    expect(button.attributes('aria-label')).toBe(en.rowProgress.clearThread)
    expect(wrapper.find('svg').exists()).toBe(true)
    await wrapper.setProps({ threaded: false })
    expect(document.activeElement).toBe(button.element)
  })

  it('asks for the view to come to it when Tab reaches it out of sight', async () => {
    const wrapper = mountNeedle()
    wrapper.get('button').element.focus()
    expect(wrapper.emitted('reveal')).toBeUndefined()
    wrapper.get('button').element.blur()

    await wrapper.setProps({ anchor: { ...anchor, seen: false } })
    wrapper.get('button').element.focus()
    expect(wrapper.emitted('reveal')).toHaveLength(1)
  })
})
