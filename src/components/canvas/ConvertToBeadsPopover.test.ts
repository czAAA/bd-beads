import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { colorCatalogIds } from '../../domain/beads'
import { catalogName } from '../../domain/palette'
import { en } from '../../i18n/en'
import { FakeResizeObserver } from '../../testUtils/fakeResizeObserver'
import ConvertToBeadsPopover from './ConvertToBeadsPopover.vue'

beforeEach(() => {
  localStorage.setItem('openbeads:locale', 'en')
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
})

function mountPopover(props: Record<string, unknown> = {}) {
  return mount(ConvertToBeadsPopover, {
    props: {
      picture: { left: 100, top: 100, width: 200, height: 100 },
      barTop: 46,
      viewport: { width: 1000, height: 800 },
      size: { grid: '26×18', measure: '3.9 × 2.7 cm' },
      source: 'exact',
      colors: 14,
      colorsMax: 14,
      swatches: ['#ff0000', '#0000ff'],
      convertLabel: 'Convert 468 beads',
      ready: true,
      ...props,
    },
    attachTo: document.body,
  })
}

describe('ConvertToBeadsPopover (ReferenceImage card, ticket 0883)', () => {
  it('waits for the colors to be found: Convert is off while they are reduced (ticket 1163)', async () => {
    const wrapper = mountPopover({ reducing: true })
    expect(wrapper.get('[data-testid="convert-to-beads-convert"]').attributes('aria-disabled')).toBe('true')
    await wrapper.setProps({ reducing: false })
    expect(wrapper.get('[data-testid="convert-to-beads-convert"]').attributes('aria-disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('is a dialog with its size and color count, its first control focused', () => {
    const wrapper = mountPopover()
    const dialog = wrapper.get('[data-testid="convert-to-beads"]')
    expect(dialog.attributes('role')).toBe('dialog')
    expect(document.activeElement).toBe(wrapper.get('[data-testid="convert-to-beads-close"]').element)
    expect(wrapper.get('[data-testid="convert-to-beads-size"]').text()).toBe('26×18 beads')
    expect(wrapper.get('[data-testid="convert-to-beads-count"]').text()).toBe('14 of 14')
    wrapper.unmount()
  })

  it('offers Picture\'s own first and a chip per Color catalog the app has, and emits the one pressed (ticket 1339)', async () => {
    const wrapper = mountPopover()
    const chips = wrapper.findAll('[data-testid="convert-to-beads-source"] [role="radio"]')
    expect(chips.map((option) => option.text())).toEqual([en.convertImage.wizard.exactShort, ...colorCatalogIds().map(catalogName)])
    expect(chips.find((chip) => chip.attributes('aria-checked') === 'true')!.text()).toBe(en.convertImage.wizard.exactShort)
    await chips[1]!.trigger('click')
    expect(wrapper.emitted('source')).toEqual([[colorCatalogIds()[0]]])
    wrapper.unmount()
  })

  it('notes the catalog, the size its codes are taken in and where its colors were read from (tickets 0886, 1068, 1339)', async () => {
    const note = async (props: Record<string, unknown>) => {
      const wrapper = mountPopover({ source: 'miyuki-delica', sourceSize: '11/0', ...props })
      const text = wrapper.find('.convert-popover__note').text()
      wrapper.unmount()
      return text
    }
    expect(await note({})).toBe('The codes are real Miyuki Delica beads in size 11/0. Their colors are approximate, made from the color family and the finish.')
    expect(await note({ measuredFrom: 'photographs' })).toBe("The codes are real Miyuki Delica beads in size 11/0. Their colors were read from MIYUKI's photographs: close to the real beads, not exact.")
    expect(await note({ source: 'toho', sourceSize: '15/0', measuredFrom: 'sample-cards' })).toBe("The codes are real TOHO beads in size 15/0. Their colors were read from TOHO's sample cards: close to the real beads, not exact.")
    expect(await note({ source: 'exact', sourceSize: undefined })).toBe(en.convertImage.wizard.exactNote)
  })

  it('says what it replaces, and asks for Convert, All settings and close', async () => {
    const wrapper = mountPopover({ replacedLabel: 'Replaces 3 beads already there.' })
    expect(wrapper.get('[data-testid="convert-to-beads-replaces"]').text()).toBe('Replaces 3 beads already there.')
    await wrapper.get('[data-testid="convert-to-beads-convert"]').trigger('click')
    await wrapper.get('[data-testid="convert-to-beads-all-settings"]').trigger('click')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(wrapper.emitted('convert')).toHaveLength(1)
    expect(wrapper.emitted('all-settings')).toHaveLength(1)
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })
})
