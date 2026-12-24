import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mountWithReplaceColor, OLD, replaceColorHarness, TEAL } from '../../testUtils/replaceColorHarness'
import ReplaceColorTable from './ReplaceColorTable.vue'

let wrapper: ReturnType<typeof mountWithReplaceColor>
afterEach(() => wrapper.unmount())

function mountTable() {
  const harness = replaceColorHarness()
  wrapper = mountWithReplaceColor(ReplaceColorTable, harness, () => ({ project: harness.harness.project }))
  const rows = () => wrapper.findAll('[data-testid="color-used"]').map((row) => [row.get('[data-testid="color-used-name"]').text(), row.get('[data-testid="color-used-count"]').text()])
  const button = (hex: string) => wrapper.get(`[data-hex="${hex}"] button`)
  return { ...harness, rows, button }
}

describe('Colors used (ticket 1470)', () => {
  it('lists each color with its beads, most used first', () => {
    const { rows } = mountTable()
    expect(rows()).toEqual([[OLD.toUpperCase(), '2'], [TEAL.toUpperCase(), '1']])
  })

  it('lights the row its Replace opened, shows there what the beads became, and lists the colors anew once closed', async () => {
    const { rows, button, flow } = mountTable()
    await button(OLD).trigger('click')
    expect(button(OLD).attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('[data-testid="color-used-became"]').exists()).toBe(false)

    flow.choose(TEAL)
    await nextTick()
    expect(rows()).toEqual([[TEAL.toUpperCase(), '2'], [TEAL.toUpperCase(), '1']])
    expect(wrapper.findAll('[data-testid="color-used-became"]')).toHaveLength(1)
    expect(wrapper.get(`[data-hex="${OLD}"]`).attributes('aria-label')).toContain(OLD.toUpperCase())

    await button(OLD).trigger('click')
    await nextTick()
    expect(flow.replacing.value).toBeUndefined()
    expect(rows()).toEqual([[TEAL.toUpperCase(), '3']])
  })
})
