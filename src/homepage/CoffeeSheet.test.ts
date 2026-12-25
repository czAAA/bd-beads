import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { en } from '../i18n/en'
import CoffeeSheet from './CoffeeSheet.vue'

const sheet = () => mount(CoffeeSheet, { attachTo: document.body })
const promise = (id: string) => `[data-testid="homepage-coffee-promise-${id}"]`
const dimmed = (wrapper: ReturnType<typeof sheet>) => wrapper.findAll('.coffee-chart__beads--dimmed').map((beads) => beads.attributes('data-bead'))

describe('CoffeeSheet (ticket 1485)', () => {
  it("counts the title line's size and each promise's beads from the chart", () => {
    const wrapper = sheet()
    expect(wrapper.get('.coffee-sheet__title').text()).toBe('Coffee · loom · 32 × 28')
    const rows = wrapper.findAll('li')
    expect(rows.map((row) => row.attributes('data-testid')!.replace('homepage-coffee-promise-', ''))).toEqual(['device', 'offline', 'noAds', 'free', 'tablets', 'mouse', 'shortcuts'])
    for (const row of rows) {
      const count = Number(row.get('.coffee-sheet__count').text())
      expect(count).toBeGreaterThan(0)
      const letter = { device: 'A', offline: 'M', noAds: 'F', free: 'T', tablets: 'W', mouse: 'B', shortcuts: 'H' }[row.attributes('data-testid')!.replace('homepage-coffee-promise-', '')]
      expect(wrapper.findAll(`[data-bead="${letter}"] rect`)).toHaveLength(count)
    }
  })

  it('reads each name and its line to screen readers, neither the chart nor the counts, and no row is a button', () => {
    const wrapper = sheet()
    const row = wrapper.get(promise('offline'))
    const read = [...row.element.children].filter((part) => part.getAttribute('aria-hidden') !== 'true').map((part) => part.textContent!.trim())
    expect(read.join('')).toBe(`${en.homepage.promises.offline.name}. ${en.homepage.promises.offline.text}`)
    for (const hidden of ['[data-testid="homepage-coffee-chart"]', '.coffee-sheet__title', '.coffee-sheet__swatch', '.coffee-sheet__count']) {
      expect(wrapper.get(hidden).attributes('aria-hidden'), hidden).toBe('true')
    }
    expect(wrapper.get('ul').find('button, a, [tabindex]').exists()).toBe(false)
  })

  it('dims the other colors while a mouse or a hovering Pencil is on a promise', async () => {
    const wrapper = sheet()
    for (const pointerType of ['mouse', 'pen']) {
      await wrapper.get(promise('device')).trigger('pointerenter', { pointerType })
      expect(dimmed(wrapper).sort()).toEqual(['B', 'F', 'H', 'M', 'T', 'W'])
      await wrapper.get(promise('device')).trigger('pointerleave', { pointerType })
      expect(dimmed(wrapper)).toEqual([])
    }
  })

  it('changes nothing for a finger', async () => {
    const wrapper = sheet()
    await wrapper.get(promise('device')).trigger('pointerenter', { pointerType: 'touch' })
    expect(dimmed(wrapper)).toEqual([])
  })
})
