import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import type { ReplaceColorFlow, ReplaceOpener } from '../../composables/palette/useReplaceColorFlow'
import { fillBlanks } from '../../domain/fillBlanks'
import { en } from '../../i18n/en'
import { mountWithReplaceColor, NEW, OLD, replaceColorHarness, TEAL } from '../../testUtils/replaceColorHarness'
import ReplaceColorStrip from './ReplaceColorStrip.vue'

let wrapper: ReturnType<typeof mountWithReplaceColor>
afterEach(() => {
  wrapper.unmount()
  document.body.innerHTML = ''
})

function mountStrip(from: ReplaceOpener = 'edit-palette', open = (flow: ReplaceColorFlow) => flow.open(OLD, from)) {
  const harness = replaceColorHarness()
  const opener = document.createElement('button')
  document.body.append(opener)
  opener.focus()
  open(harness.flow)
  wrapper = mountWithReplaceColor(ReplaceColorStrip, harness, () => harness.flow.replacing.value && { replacing: harness.flow.replacing.value })
  const color = (hex: string) => wrapper.get(`[data-testid="replace-strip-color"][data-hex="${hex}"]`)
  return { ...harness, opener, color, press: (hex: string) => color(hex).trigger('click') }
}

describe('ReplaceColorStrip (ticket 1470)', () => {
  it('is a dialog named by the old color, with its beads, and focuses that color, worn', () => {
    const { color } = mountStrip()
    const strip = wrapper.get('[role="dialog"]')
    expect(wrapper.get(`[id="${strip.attributes('aria-labelledby')}"]`).text()).toBe(fillBlanks(en.replaceColor.title, { name: OLD.toUpperCase() }))
    expect(wrapper.get('[data-testid="replace-strip-count"]').text()).toContain('2')
    expect(color(OLD).attributes('aria-pressed')).toBe('true')
    expect(document.activeElement).toBe(color(OLD).element)
  })

  it('gives the beads a pressed color and marks the old one as the way back', async () => {
    const { press, color, canvas } = mountStrip()
    await press(TEAL)
    expect(canvas()).toEqual({ 0: { 0: TEAL, 1: TEAL, 2: TEAL } })
    expect(color(TEAL).attributes('aria-pressed')).toBe('true')
    expect(wrapper.findAll('[data-testid="palette-swatch-undo"]')).toHaveLength(1)
    await press(OLD)
    expect(canvas()).toEqual({ 0: { 0: OLD, 1: OLD, 2: TEAL } })
    expect(wrapper.find('[data-testid="palette-swatch-undo"]').exists()).toBe(false)
  })

  it('shows a color a mouse is over until it leaves, or a press gives it to the beads, and none under a finger (ticket 1473)', async () => {
    const { flow, color, press, canvas } = mountStrip()
    await color(TEAL).trigger('pointerenter', { pointerType: 'touch' })
    expect(flow.look.value?.shown).toBeUndefined()
    await color(TEAL).trigger('pointerenter', { pointerType: 'mouse' })
    expect(flow.look.value?.shown?.hex).toBe(TEAL)
    expect(canvas()).toEqual({ 0: { 0: OLD, 1: OLD, 2: TEAL } })
    await color(TEAL).trigger('pointerleave')
    expect(flow.look.value).toMatchObject({ dims: true, shown: undefined })
    await color(TEAL).trigger('pointerenter', { pointerType: 'mouse' })
    await press(TEAL)
    expect(flow.look.value).toBeUndefined()
  })

  it("shows a color the keyboard's focus reaches until it moves on, and none a press focused (ticket 1473)", () => {
    const { flow, color } = mountStrip()
    const swatch = color(TEAL).element as HTMLElement
    const matches = vi.spyOn(swatch, 'matches')
    matches.mockReturnValue(false)
    swatch.focus()
    expect(flow.look.value?.shown).toBeUndefined()
    swatch.blur()
    matches.mockReturnValue(true)
    swatch.focus()
    expect(flow.look.value?.shown?.hex).toBe(TEAL)
    swatch.blur()
    expect(flow.look.value).toMatchObject({ dims: true, shown: undefined })
  })

  it('takes a color the Palette lacks from the hex field of Search more, which joins the row', async () => {
    const { color, palette } = mountStrip()
    await wrapper.get('[data-testid="replace-strip-search"]').trigger('click')
    await wrapper.findAll('[data-testid="replace-strip-tabs"] button')[1]!.trigger('click')
    const field = wrapper.get('[data-testid="replace-strip-more"] [data-testid="custom-color-hex"]')
    await field.setValue(NEW)
    await field.trigger('keydown', { key: 'Enter' })
    expect(palette()).toEqual([TEAL, NEW])
    expect(color(NEW).attributes('aria-pressed')).toBe('true')
  })

  it.each([
    { on: 'the Canvas', testid: 'canvas-scroll', stays: false },
    { on: 'the Canvas by a finger, which may be the first of a pinch', testid: 'canvas-scroll', pointerType: 'touch', stays: true },
    { on: 'the zoom buttons', testid: 'canvas-strip-zoom', stays: true },
    { on: 'the panel it was opened from', testid: 'panel-dropdown', from: 'colors-used' as const, stays: true },
    { on: 'the Frame popover it was opened from', testid: 'frame-popover', from: 'beads-needed' as const, stays: true },
    { on: 'the Selection bar button it was opened from', testid: 'context-bar-replace-color', from: 'selection' as const, stays: true },
    { on: 'a panel it was not opened from', testid: 'panel-dropdown', stays: false },
  ])('a press on $on: stays open $stays', async ({ testid, pointerType = 'mouse', from, stays }) => {
    mountStrip(from)
    const pressed = document.createElement('div')
    pressed.dataset.testid = testid
    document.body.append(pressed)
    pressed.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType }))
    await nextTick()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(stays)
  })

  it('closes on Escape keeping the result, and gives focus back to its opener', async () => {
    const { press, opener, palette, showToast } = mountStrip()
    await press(TEAL)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()
    await nextTick()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    expect(palette()).toEqual([TEAL])
    expect(showToast).toHaveBeenCalledOnce()
    expect(document.activeElement).toBe(opener)
  })
})

describe("the Selection's colors on the strip (ticket 1471)", () => {
  const mountSelected = (columns: number) => mountStrip('selection', (flow) => flow.openSelection({ top: 0, left: 0, rows: 1, columns }))
  const title = () => wrapper.get(`[id="${wrapper.get('[role="dialog"]').attributes('aria-labelledby')}"]`).text()
  const chosen = () => wrapper.findAll('[data-testid="replace-strip-choice"] [role="radio"]').map((option) => option.attributes('aria-checked'))
  const old = (hex: string) => wrapper.get(`[data-testid="replace-strip-choose"][data-hex="${hex}"]`)

  it('starts on All, which a press gives one color, with no single way back', async () => {
    const { press, canvas } = mountSelected(3)
    expect(title()).toBe('Replace 2 colors')
    expect(chosen()).toEqual(['true', 'false', 'false'])
    expect(document.activeElement).toBe(wrapper.get('[data-testid="replace-strip-all"]').element)
    await press(TEAL)
    expect(canvas()).toEqual({ 0: { 0: TEAL, 1: TEAL, 2: TEAL } })
    expect(wrapper.find('[data-testid="palette-swatch-undo"]').exists()).toBe(false)
  })

  it('narrows to the color chosen, the heading and the count with it', async () => {
    const { press, canvas } = mountSelected(3)
    await old(TEAL).trigger('click')
    expect(chosen()).toEqual(['false', 'false', 'true'])
    expect(title()).toBe(fillBlanks(en.replaceColor.title, { name: TEAL.toUpperCase() }))
    expect(wrapper.get('[data-testid="replace-strip-count"]').text()).toBe('1 bead')
    await press(OLD)
    expect(canvas()).toEqual({ 0: { 0: OLD, 1: OLD, 2: OLD } })
    expect(wrapper.findAll('[data-testid="palette-swatch-undo"]')).toHaveLength(1)
  })

  it('has no choice for a single color', () => {
    mountSelected(2)
    expect(wrapper.find('[data-testid="replace-strip-choice"]').exists()).toBe(false)
    expect(title()).toBe(fillBlanks(en.replaceColor.title, { name: OLD.toUpperCase() }))
  })
})
