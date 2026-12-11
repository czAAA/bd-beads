import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, effectScope, h } from 'vue'
import ConvertImageWizard from './ConvertImageWizard.vue'
import { useConvertImageWizard, type ConvertImageWizard as Wizard } from '../../composables/import/useConvertImageWizard'
import { photoPicture } from '../../testUtils/samplerPictures'

beforeEach(() => localStorage.setItem('openbeads:locale', 'en'))
afterEach(() => {
  document.body.innerHTML = ''
})

const Page = defineComponent({
  props: { wizard: { type: Object as () => Wizard, required: true } },
  setup: (props) => () => h(ConvertImageWizard, { wizard: props.wizard, readClipboardImage: async () => undefined }),
})

function page() {
  const wizard = effectScope().run(() =>
    useConvertImageWizard({
      start: { technique: 'loom', beadId: 'toho/cube/1.5mm', name: '', makerName: '' },
      decodeImage: async () => photoPicture(),
      loadCatalog: () => Promise.reject(new Error('no catalog')),
    }),
  )!
  const wrapper = mount(Page, { props: { wizard }, attachTo: document.body })
  return { wrapper, wizard }
}

describe('The Lighting row on the converter page (ticket 0908, DS-3)', () => {
  /** The picture read, on the Colors step. */
  async function onColors() {
    const opened = page()
    await opened.wizard.setFile(new File(['x'], 'night.png', { type: 'image/png' }))
    opened.wizard.goToStep('colors')
    await flushPromises()
    return opened
  }

  it('opens its three sliders under the row from the sun button, at 0 with their resets off (tickets 0908, 1353)', async () => {
    const { wrapper } = await onColors()
    const row = wrapper.get('[data-testid="convert-lighting"]')
    expect(row.get('.convert-lighting__name').text()).toBe('Lighting')
    expect(row.find('[role="switch"]').exists()).toBe(false)
    const sun = row.get('[data-testid="convert-lighting-more"]')
    expect(sun.attributes('aria-label')).toBe('More for the lighting')
    await sun.trigger('click')
    await flushPromises()
    const sliders = wrapper.get('[data-testid="convert-lighting-sliders"]')
    expect(sun.attributes('aria-expanded')).toBe('true')
    for (const name of ['Brightness', 'Contrast', 'Saturation']) {
      const slug = name.toLowerCase()
      expect(sliders.get(`[data-testid="convert-lighting-${slug}-range"]`).attributes()).toMatchObject({ 'aria-label': name, 'aria-valuetext': '0' })
      const reset = sliders.get(`[data-testid="convert-lighting-${slug}-reset"]`)
      expect(reset.attributes()).toMatchObject({ 'aria-label': `Reset ${name}`, 'aria-disabled': 'true' })
    }
    expect(sliders.text()).toContain('darker')
    expect(sliders.text()).toContain('brighter colors')

    await sun.trigger('click')
    expect(wrapper.find('[data-testid="convert-lighting-sliders"]').exists()).toBe(false)
  })

  it('moves a slider by its keys, names the moved ones under the row, and a reset puts back its own, focus staying on it', async () => {
    const { wrapper, wizard } = await onColors()
    await wrapper.get('[data-testid="convert-lighting-more"]').trigger('click')
    await flushPromises()
    const range = (name: string) => wrapper.get(`[data-testid="convert-lighting-${name}-range"]`)
    expect(wrapper.find('[data-testid="convert-lighting-moved"]').exists()).toBe(false)

    await range('brightness').trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    await range('contrast').trigger('keydown', { key: 'PageDown' })
    expect(range('brightness').attributes('aria-valuetext')).toBe('+10')
    expect(wrapper.get('[data-testid="convert-lighting-moved"]').text()).toBe('brightness +10 · contrast \u221210')

    const reset = wrapper.get('[data-testid="convert-lighting-brightness-reset"]')
    expect(reset.attributes('aria-disabled')).toBeUndefined()
    ;(reset.element as HTMLElement).focus()
    await reset.trigger('click')
    expect(wizard.lighting.sliders.value).toEqual({ brightness: 0, contrast: -10, saturation: 0 })
    expect(reset.attributes('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(reset.element)
    expect(wrapper.get('[data-testid="convert-lighting-moved"]').text()).toBe('contrast \u221210')
  })
})
