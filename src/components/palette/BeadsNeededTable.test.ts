import { afterEach, describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { soloFrame } from '../../domain/layerRecord'
import { frameIdIn } from '../../testUtils/frameId'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'
import BeadQuantities from './BeadQuantities.vue'
import { mountWithReplaceColor, OLD, replaceColorHarness, TEAL } from '../../testUtils/replaceColorHarness'
import BeadsNeededTable from './BeadsNeededTable.vue'

let wrapper: ReturnType<typeof mountWithReplaceColor>
afterEach(() => wrapper.unmount())

function mountTable() {
  const harness = replaceColorHarness()
  wrapper = mountWithReplaceColor(BeadsNeededTable, harness, () => ({ project: harness.harness.project }))
  const rows = () => wrapper.findAll('[data-testid="beads-row"]').map((row) => [row.get('[data-testid="beads-row-name"]').text(), row.get('[data-testid="beads-row-count"]').text()])
  const button = (hex: string) => wrapper.get(`[data-hex="${hex}"] button`)
  return { ...harness, rows, button }
}

describe('The Project\'s Beads needed (tickets 1470, 1505)', () => {
  it('lists each color with its beads, most used first', () => {
    const { rows } = mountTable()
    expect(rows()).toEqual([[OLD.toUpperCase(), '2'], [TEAL.toUpperCase(), '1']])
  })

  it('gives each color and the total their grams, and says they are an estimate (ticket 1492)', () => {
    mountTable()
    expect(wrapper.findAll('[data-testid="beads-row-grams"]').map((weight) => weight.text())).toEqual(['0.1 g', '0.1 g'])
    expect(wrapper.get('[data-testid="beads-table-total"]').text()).toMatch(/^Total · 2 colors3 beads · ≈ 0\.1 g/)
    expect(wrapper.getComponent(InfoTooltipButton).props('body')).toMatch(/^An estimate, not an exact weight\./)
  })

  it('shows the counts alone for a Bead with no weight', () => {
    const { harness } = replaceColorHarness()
    const { layers: [canvas], ...rest } = harness.project
    const project = { ...rest, layers: [{ ...canvas, bead: { ...canvas.bead!, beadsPerKg: undefined } }] }
    wrapper = mountWithReplaceColor(BeadsNeededTable, replaceColorHarness(), () => ({ project }))
    expect(wrapper.get('[data-testid="beads-table-sums"]').text()).toBe('3 beads')
    expect(wrapper.find('[data-testid="beads-row-grams"], [data-testid="beads-table-info"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="beads-table-head"]').text()).not.toContain('Grams')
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
    expect(wrapper.get(`[data-hex="${OLD}"]`).get('[role="group"]').attributes('aria-label')).toContain(OLD.toUpperCase())

    await button(OLD).trigger('click')
    await nextTick()
    expect(flow.replacing.value).toBeUndefined()
    expect(rows()).toEqual([[TEAL.toUpperCase(), '3']])
  })
})

describe('Beads needed with Replace (ticket 1471)', () => {
  it('replaces the color in its own Frame, the rows as they were until the strip closes', async () => {
    const harness = replaceColorHarness({ framed: { 0: { 0: OLD, 1: OLD, 2: TEAL } }, beads: { 9: { 0: OLD } } })
    const frame = frameIdIn(harness.harness.project)
    wrapper = mountWithReplaceColor(BeadQuantities, harness, () => ({ project: soloFrame(harness.harness.project, frame), sheet: true }))
    const rows = () => wrapper.findAll('[data-testid="beads-row"] > [role="group"]').map((row) => row.attributes('aria-label'))
    const button = () => wrapper.get(`[data-hex="${OLD}"] [data-testid="color-used-replace"]`)
    const before = rows()
    expect(before).toHaveLength(2)
    expect(wrapper.get(`[data-hex="${OLD}"] [data-testid="beads-row-grams"]`).text()).toMatch(/ g$/)

    await button().trigger('click')
    expect(button().attributes('aria-expanded')).toBe('true')
    harness.flow.choose(TEAL)
    await nextTick()
    expect(harness.frameBeads()).toEqual({ 0: { 0: TEAL, 1: TEAL, 2: TEAL } })
    expect(harness.canvas()).toEqual({ 9: { 0: OLD } })
    expect(harness.palette()).toEqual([OLD, TEAL])
    expect(rows()).toHaveLength(2)

    await button().trigger('click')
    await nextTick()
    expect(rows()).toHaveLength(1)
  })

  it("traces a row's beads while a mouse is over it, and stops with the list (ticket 1473)", async () => {
    const harness = replaceColorHarness()
    const shown = ref(true)
    wrapper = mountWithReplaceColor(BeadsNeededTable, harness, () => (shown.value ? { project: harness.harness.project } : undefined))
    const row = wrapper.get(`[data-hex="${OLD}"] > [role="group"]`)
    await row.trigger('pointerenter', { pointerType: 'mouse' })
    expect(harness.flow.look.value).toMatchObject({ dims: false })
    await row.trigger('pointerleave')
    expect(harness.flow.look.value).toBeUndefined()
    await row.trigger('pointerenter', { pointerType: 'mouse' })
    shown.value = false
    await nextTick()
    expect(harness.flow.look.value).toBeUndefined()
  })
})
