import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import RadialToolbox from './RadialToolbox.vue'
import { RADIAL_PLACES, RADIAL_RING } from '../../domain/radialToolbox'

const RECENTS = ['#1f77b4', '#2ca02c', '#ff7f0e']
const CENTER = { x: 400, y: 300 }
const base = { open: true, center: CENTER, activeTool: 'paint', canUndo: true, canRedo: true, recents: RECENTS } as const

const mountRing = (props: Record<string, unknown> = {}) => mount(RadialToolbox, { props: { ...base, ...props }, attachTo: document.body })
type Ring = ReturnType<typeof mountRing>
const item = (wrapper: Ring, id: string) => wrapper.get(`[data-testid="radial-${id}"]`)
const off = (wrapper: Ring, id: string) => item(wrapper, id).attributes('aria-disabled') === 'true'

/** Moves a mouse over the ring `distance` px from its centre at `angle`, degrees clockwise from straight up. */
function hover(wrapper: Ring, angle: number, distance: number = RADIAL_RING.radius, pointerType = 'mouse') {
  const radians = (angle * Math.PI) / 180
  return wrapper.get('[data-testid="radial-toolbox"]').trigger('pointermove', { clientX: CENTER.x + distance * Math.sin(radians), clientY: CENTER.y - distance * Math.cos(radians), pointerType })
}

describe('RadialToolbox (ticket 1064)', () => {
  it('is a toolbar named Tools holding the twelve items, each a button with its existing control\'s name', () => {
    const wrapper = mountRing()
    const ring = wrapper.get('[data-testid="radial-toolbox"]')
    expect(ring.attributes('role')).toBe('toolbar')
    expect(ring.attributes('aria-label')).toBe('Tools')
    expect(wrapper.findAll('button').map((button) => [button.attributes('data-radial-item'), button.attributes('aria-label')])).toEqual([
      ['pick-color', 'Pick color from Canvas'],
      ['recent-1', 'Recent 1, Paint with #1f77b4'],
      ['recent-2', 'Recent 2, Paint with #2ca02c'],
      ['recent-3', 'Recent 3, Paint with #ff7f0e'],
      ['replace-color', 'Replace color, no color to replace here'],
      ['redo', 'Redo'],
      ['shelf', 'Shelf'],
      ['tool-erase', 'Eraser'],
      ['tool-select', 'Select'],
      ['tool-fill', 'Fill'],
      ['tool-paint', 'Paint'],
      ['undo', 'Undo'],
    ])
  })

  it('stands centred on the point it is given, each item at its place\'s angle, with a divider on each side of Undo and Redo', () => {
    const wrapper = mountRing()
    const ring = wrapper.get<HTMLElement>('[data-testid="radial-toolbox"]')
    expect([ring.element.style.left, ring.element.style.top]).toEqual(['400px', '300px'])
    for (const place of RADIAL_PLACES) {
      const tile = item(wrapper, place.id).element.closest<HTMLElement>('.radial-toolbox__place')!
      expect(tile.style.getPropertyValue('--radial-angle'), place.id).toBe(`${place.angle}deg`)
    }
    expect(wrapper.findAll('.radial-toolbox__divider').map((divider) => divider.attributes('transform'))).toEqual(['rotate(75)', 'rotate(105)', 'rotate(255)', 'rotate(285)'])
  })

  it('draws the tools and history with their controls\' icons, Pick color as the plain eyedropper, and no hotkey digit', () => {
    const wrapper = mountRing()
    const icon = (id: string) => item(wrapper, id).get('svg.icon').attributes('data-icon')
    expect(['tool-paint', 'tool-fill', 'tool-select', 'tool-erase', 'undo', 'redo', 'pick-color', 'replace-color', 'shelf'].map(icon)).toEqual(['paint', 'fill', 'select', 'erase', 'undo', 'redo', 'eyedropper', 'replace-color', 'shelf'])
    expect(wrapper.find('.icon-btn__key').exists()).toBe(false)
  })

  it('presses the active tool and no other, and none when no tool is lit', async () => {
    const wrapper = mountRing({ activeTool: 'select' })
    const pressed = () => RADIAL_PLACES.filter((place) => item(wrapper, place.id).attributes('aria-pressed') === 'true').map((place) => place.id)
    expect(pressed()).toEqual(['tool-select'])
    expect(item(wrapper, 'tool-select').classes()).toEqual(expect.arrayContaining(['icon-btn--selected', 'icon-btn--accent']))
    // Undo, Redo and the recent colours are not toggles.
    for (const id of ['undo', 'redo', 'recent-1']) expect(item(wrapper, id).attributes('aria-pressed'), id).toBeUndefined()

    await wrapper.setProps({ activeTool: undefined })
    expect(pressed()).toEqual([])
  })

  it('presses Pick color from Canvas while the pick waits for a bead, as its button in the Palette is (ticket 1089)', async () => {
    const wrapper = mountRing({ activeTool: undefined })
    expect(item(wrapper, 'pick-color').attributes('aria-pressed')).toBe('false')

    await wrapper.setProps({ picking: true })
    expect(item(wrapper, 'pick-color').attributes('aria-pressed')).toBe('true')
    expect(item(wrapper, 'pick-color').classes()).toEqual(expect.arrayContaining(['icon-btn--selected', 'icon-btn--accent']))
  })

  it('opened on a bead, Pick color wears a dot of its colour and says so, and is no toggle; elsewhere it is the plain eyedropper (ticket 1468)', async () => {
    const wrapper = mountRing({ activeTool: undefined, picking: true })
    expect(item(wrapper, 'pick-color').find('.radial-toolbox__pick-dot').exists()).toBe(false)

    await wrapper.setProps({ pressedColor: '#e63746' })
    const pick = item(wrapper, 'pick-color')
    expect(pick.get<HTMLElement>('.radial-toolbox__pick-dot').element.style.backgroundColor).toMatch(/#e63746|rgb\(230, 55, 70\)/)
    expect(pick.get('svg.icon').attributes('data-icon')).toBe('eyedropper')
    expect(pick.attributes('aria-label')).toBe('Pick this color, #e63746')
    expect(pick.attributes('aria-pressed')).toBeUndefined()

    await hover(wrapper, 300)
    expect(wrapper.get('[data-testid="radial-name"] strong').text()).toBe('Pick this color')
    expect(wrapper.get('.radial-toolbox__name-meta').text()).toBe('#e63746')

    await pick.trigger('click')
    expect(wrapper.emitted('pick-color')).toHaveLength(1)
  })

  it('opened on a bead, Replace color names its color, wears no dot and is no toggle (ticket 1472)', async () => {
    const wrapper = mountRing({ pressedColor: '#e63746' })
    const replace = item(wrapper, 'replace-color')
    expect(off(wrapper, 'replace-color')).toBe(false)
    expect(replace.attributes('aria-label')).toBe('Replace color, #e63746')
    expect(replace.attributes('aria-pressed')).toBeUndefined()
    expect(replace.find('.radial-toolbox__pick-dot').exists()).toBe(false)

    await hover(wrapper, 60)
    expect(wrapper.get('[data-testid="radial-name"] strong').text()).toBe('Replace color')
    expect(wrapper.get('.radial-toolbox__name-meta').text()).toBe('#e63746')

    await replace.trigger('click')
    expect(wrapper.emitted('replace-color')).toHaveLength(1)
  })

  it('opened on an empty position, Replace color is off and says there is no color to replace (ticket 1472)', async () => {
    const wrapper = mountRing()
    expect(off(wrapper, 'replace-color')).toBe(true)

    await hover(wrapper, 60)
    expect(wrapper.get('[data-testid="radial-name"]').text()).toBe('No color to replace here')
    expect(wrapper.findAll('.radial-toolbox__place--under')).toHaveLength(0)

    await item(wrapper, 'replace-color').trigger('click')
    expect(wrapper.emitted('replace-color')).toBeUndefined()
  })

  it('turns Undo and Redo off when they cannot run, and never Pick color from Canvas (ticket 1089)', async () => {
    const wrapper = mountRing({ pressedColor: '#e63746' })
    expect(RADIAL_PLACES.filter((place) => off(wrapper, place.id))).toEqual([])

    await wrapper.setProps({ canUndo: false, canRedo: false })
    expect(RADIAL_PLACES.filter((place) => off(wrapper, place.id)).map((place) => place.id)).toEqual(['redo', 'undo'])
  })

  it('keeps the place of a recent colour that does not exist yet as a dashed ring that is off', () => {
    const wrapper = mountRing({ recents: ['#1f77b4'] })
    expect(item(wrapper, 'recent-1').get('.radial-toolbox__swatch').classes()).not.toContain('radial-toolbox__swatch--missing')
    for (const id of ['recent-2', 'recent-3']) {
      expect(off(wrapper, id), id).toBe(true)
      expect(item(wrapper, id).attributes('aria-label')).toBe(`Recent ${id.at(-1)}`)
      expect(item(wrapper, id).get('.radial-toolbox__swatch').classes()).toContain('radial-toolbox__swatch--missing')
    }
  })

  it('emits each item\'s own control\'s event on a click', async () => {
    const wrapper = mountRing()
    for (const id of ['tool-paint', 'tool-fill', 'tool-select', 'tool-erase', 'recent-1', 'recent-3', 'pick-color', 'shelf', 'undo', 'redo']) await item(wrapper, id).trigger('click')
    expect(wrapper.emitted('select-tool')).toEqual([['paint'], ['fill'], ['select'], ['erase']])
    expect(wrapper.emitted('pick-recent')).toEqual([['#1f77b4'], ['#ff7f0e']])
    expect(wrapper.emitted('pick-color')).toHaveLength(1)
    expect(wrapper.emitted('shelf')).toHaveLength(1)
    expect(wrapper.emitted('undo')).toHaveLength(1)
    expect(wrapper.emitted('redo')).toHaveLength(1)
    expect(wrapper.emitted('close')).toBeUndefined()
  })

  it('emits nothing for an item that is off', async () => {
    const wrapper = mountRing({ canUndo: false, canRedo: false, recents: [] })
    for (const id of ['undo', 'redo', 'recent-1', 'recent-2', 'recent-3']) await item(wrapper, id).trigger('click')
    expect(Object.keys(wrapper.emitted()).filter((name) => name !== 'click')).toEqual([])
  })

  it('shows the hover look and the name of the item a mouse is over, at once, and neither once it leaves', async () => {
    const wrapper = mountRing()
    const under = () => wrapper.findAll('.radial-toolbox__place--under').map((place) => place.get('button').attributes('data-radial-item'))
    expect(wrapper.find('[data-testid="radial-name"]').exists()).toBe(false)

    await hover(wrapper, 148)
    expect(under()).toEqual(['tool-erase'])
    expect(wrapper.get('[data-testid="radial-name"]').text()).toBe('Eraser')
    expect(wrapper.get('[data-testid="radial-name"] strong').text()).toBe('Eraser')

    // Anywhere in the slice, not only on the tile.
    await hover(wrapper, 270 + 14, 105)
    expect(under()).toEqual(['undo'])

    await wrapper.get('[data-testid="radial-toolbox"]').trigger('pointerleave')
    expect(under()).toEqual([])
    expect(wrapper.find('[data-testid="radial-name"]').exists()).toBe(false)
  })

  it('writes a recent colour\'s hex after the name, and nothing after Pick color from Canvas (ticket 1089)', async () => {
    const wrapper = mountRing()
    await hover(wrapper, 0)
    expect(wrapper.get('[data-testid="radial-name"] strong').text()).toBe('Recent 2')
    expect(wrapper.get('.radial-toolbox__name-meta').text()).toBe('#2ca02c')

    await hover(wrapper, 300)
    expect(wrapper.get('[data-testid="radial-name"] strong').text()).toBe('Pick color from Canvas')
    expect(wrapper.find('.radial-toolbox__name-meta').exists()).toBe(false)
  })

  it('names an item that is off without its hover look, and a finger has no hover', async () => {
    const wrapper = mountRing({ canUndo: false })
    await hover(wrapper, 270)
    expect(wrapper.get('[data-testid="radial-name"]').text()).toBe('Undo')
    expect(wrapper.findAll('.radial-toolbox__place--under')).toHaveLength(0)

    await wrapper.get('[data-testid="radial-toolbox"]').trigger('pointerleave')
    await hover(wrapper, 148, RADIAL_RING.radius, 'touch')
    expect(wrapper.find('[data-testid="radial-name"]').exists()).toBe(false)
  })

  it('is hidden while closed, and Escape asks to close it only while it is open', async () => {
    const wrapper = mountRing()
    expect(wrapper.get('[data-testid="radial-toolbox"]').isVisible()).toBe(true)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(wrapper.emitted('close')).toHaveLength(1)

    await wrapper.setProps({ open: false })
    expect(wrapper.get('[data-testid="radial-toolbox"]').isVisible()).toBe(false)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('a press outside it asks to close it and is swallowed; a press on it is not', async () => {
    const wrapper = mountRing()
    const outside = document.createElement('canvas')
    document.body.append(outside)
    let heard = 0
    outside.addEventListener('pointerdown', () => (heard += 1))

    item(wrapper, 'tool-fill').element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))
    expect(wrapper.emitted('close')).toBeUndefined()

    outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(heard).toBe(0)
    outside.remove()
  })

  it('lets through, still open, the press outside that moves it, which the Canvas says (ticket 1147); any other still closes it', async () => {
    const canvas = document.createElement('div')
    document.body.append(canvas)
    let heard = 0
    canvas.addEventListener('pointerdown', () => (heard += 1))
    const wrapper = mountRing({ movesOn: (event: PointerEvent) => event.button === 2 })

    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 2 }))
    expect(wrapper.emitted('close')).toBeUndefined()
    expect(heard).toBe(1)

    canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }))
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(heard).toBe(1)
    canvas.remove()
  })

  it('keeps the picked tile pressed while the ring leaves, and none after a pick that keeps it open', async () => {
    const wrapper = mountRing()
    const picked = () => wrapper.findAll('.radial-toolbox__place--picked').map((place) => place.get('button').attributes('data-radial-item'))

    await item(wrapper, 'undo').trigger('click')
    await wrapper.vm.$nextTick()
    expect(picked()).toEqual([])

    // The click and the close it brings land in one tick, as when the flow closes the ring.
    void item(wrapper, 'tool-erase').trigger('click')
    await wrapper.setProps({ open: false })
    expect(picked()).toEqual(['tool-erase'])

    await wrapper.setProps({ open: true })
    expect(picked()).toEqual([])
  })
})
