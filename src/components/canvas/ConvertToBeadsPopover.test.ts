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
      catalogs: new Map(),
      beadSize: '11/0',
      finishOptions: [],
      codesLeft: 0,
      finishesShort: false,
      colors: 14,
      colorsMax: 14,
      colorsCapped: false,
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

  it('is a dialog with its size and number of colors, its first control focused', () => {
    const wrapper = mountPopover()
    const dialog = wrapper.get('[data-testid="convert-to-beads"]')
    expect(dialog.attributes('role')).toBe('dialog')
    expect(document.activeElement).toBe(wrapper.get('[data-testid="convert-to-beads-close"]').element)
    expect(wrapper.get('[data-testid="convert-to-beads-size"]').text()).toBe('26×18 beads')
    expect(wrapper.get('[data-testid="bead-choice-colors"]').text()).toBe('14')
    wrapper.unmount()
  })

  it('holds Convert image’s own Beads from, Finish and Colors, and passes on what is picked (ticket 1356)', async () => {
    const wrapper = mountPopover({ finishOptions: [{ finish: 'opaque', on: true, count: 2 }, { finish: 'matte', on: true, count: 1 }] })
    expect(wrapper.get('[data-testid="bead-choice-source"]').text()).toBe(en.convertImage.wizard.exactShort)
    expect(wrapper.get('[data-testid="bead-choice-finish"]').text()).toBe(en.convertImage.wizard.finish.all)
    await wrapper.get('[data-testid="bead-choice-source"]').trigger('click')
    const items = wrapper.findAll('[data-testid="bead-choice-source-option"]')
    expect(items.map((item) => item.text())).toEqual([en.convertImage.wizard.exact, ...colorCatalogIds().map(catalogName)])
    await items[1]!.trigger('click')
    expect(wrapper.emitted('source')).toEqual([[colorCatalogIds()[0]]])
    await wrapper.get('[data-testid="bead-choice-finish"]').trigger('click')
    await wrapper.get('[data-testid="bead-colors-finish"][data-value="matte"]').trigger('click')
    expect(wrapper.emitted('toggle-finish')).toEqual([['matte']])
    wrapper.unmount()
  })

  it('reads how many of the colors asked came out', () => {
    const wrapper = mountPopover({ colors: 12, swatches: ['#ff0000', '#0000ff'] })
    expect(wrapper.get('[data-testid="bead-choice-readout"]').text()).toContain('12 → 2')
    wrapper.unmount()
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
