import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ProjectImport from './ProjectImport.vue'

describe('ProjectImport', () => {
  it('puts no accept filter on either file input on a touch device, so an iPad does not grey out .openbeads (ticket 469)', () => {
    for (const compact of [false, true]) {
      const input = mount(ProjectImport, { props: { compact } }).find('[data-testid="import-file"]')
      expect(input.exists()).toBe(true)
      expect(input.attributes('accept')).toBeUndefined()
    }
  })

  it('offers Project files on a device with no touch (ticket 0859)', () => {
    Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 0 })
    try {
      for (const compact of [false, true]) {
        const input = mount(ProjectImport, { props: { compact } }).find('[data-testid="import-file"]')
        expect(input.attributes('accept')).toBe('.openbeads')
      }
    } finally {
      Reflect.deleteProperty(navigator, 'maxTouchPoints')
    }
  })

  it('hands the picked file to Import file\'s handler and prefixes its testid (tickets 168, 1313)', async () => {
    const wrapper = mount(ProjectImport, { props: { testidPrefix: 'menu-' } })
    const input = wrapper.get<HTMLInputElement>('[data-testid="menu-import-file"]')
    const file = new File(['x'], 'fox.openbeads')
    Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })

    await input.trigger('change')

    expect(wrapper.emitted('file')).toEqual([[file]])
  })
})
