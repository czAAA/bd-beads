import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { en } from '../i18n/en'
import CoffeeSheet from './CoffeeSheet.vue'

const sheet = () => mount(CoffeeSheet, { attachTo: document.body })
const promise = (id: string) => `[data-testid="homepage-coffee-promise-${id}"]`
const lit = (wrapper: ReturnType<typeof sheet>) => wrapper.findAll('.coffee-sheet__promise--pointed').map((row) => row.attributes('data-testid'))
const dimmed = (wrapper: ReturnType<typeof sheet>) => wrapper.findAll('.coffee-chart__beads--dimmed').map((beads) => beads.attributes('data-bead'))

describe('CoffeeSheet (ticket 1485)', () => {
  it("counts the title line's size from the chart, and gives each promise a color of it and no number (ticket 1515)", () => {
    const wrapper = sheet()
    expect(wrapper.get('.coffee-sheet__title').text()).toBe('Coffee · loom · 32 × 28')
    const rows = wrapper.findAll('li')
    expect(rows.map((row) => row.attributes('data-testid')!.replace('homepage-coffee-promise-', ''))).toEqual(['device', 'offline', 'noAds', 'free', 'tablets', 'mouse', 'shortcuts'])
    for (const row of rows) {
      const letter = { device: 'A', offline: 'M', noAds: 'F', free: 'T', tablets: 'W', mouse: 'B', shortcuts: 'H' }[row.attributes('data-testid')!.replace('homepage-coffee-promise-', '')]
      expect(wrapper.findAll(`[data-bead="${letter}"] rect`).length).toBeGreaterThan(0)
      expect(row.text()).not.toMatch(/\d/)
    }
  })

  it('reads each name and its line to screen readers, not the chart, and no row is a button', () => {
    const wrapper = sheet()
    const row = wrapper.get(promise('offline'))
    const read = [...row.element.children].filter((part) => part.getAttribute('aria-hidden') !== 'true').map((part) => part.textContent!.trim())
    expect(read.join('')).toBe(`${en.homepage.promises.offline.name}. ${en.homepage.promises.offline.text}`)
    for (const hidden of ['[data-testid="homepage-coffee-chart"]', '.coffee-sheet__title', '.coffee-sheet__swatch']) {
      expect(wrapper.get(hidden).attributes('aria-hidden'), hidden).toBe('true')
    }
    expect(wrapper.get('ul').find('button, a, [tabindex]').exists()).toBe(false)
  })

  it('lights the promise a mouse or a hovering Pencil is on, and dims the other colors (ticket 1515)', async () => {
    const wrapper = sheet()
    for (const pointerType of ['mouse', 'pen']) {
      await wrapper.get(promise('device')).trigger('pointerenter', { pointerType })
      expect(dimmed(wrapper).sort()).toEqual(['B', 'F', 'H', 'M', 'T', 'W'])
      expect(lit(wrapper)).toEqual(['homepage-coffee-promise-device'])
      await wrapper.get(promise('device')).trigger('pointerleave', { pointerType })
      expect(dimmed(wrapper)).toEqual([])
      expect(lit(wrapper)).toEqual([])
    }
  })

  it('changes nothing for a finger', async () => {
    const wrapper = sheet()
    await wrapper.get(promise('device')).trigger('pointerenter', { pointerType: 'touch' })
    expect(dimmed(wrapper)).toEqual([])
    expect(lit(wrapper)).toEqual([])
  })
})
