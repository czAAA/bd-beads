import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import CustomColorPanel from './CustomColorPanel.vue'

function mountPanel(color?: string, addable = false) {
  return mount(CustomColorPanel, { props: { color, addable }, attachTo: document.body })
}

const hexField = (wrapper: ReturnType<typeof mountPanel>) => wrapper.get<HTMLInputElement>('[data-testid="custom-color-hex"]')
const wheel = (wrapper: ReturnType<typeof mountPanel>) => wrapper.get('[data-testid="custom-color-wheel"]')
const slider = (wrapper: ReturnType<typeof mountPanel>) => wrapper.get('[data-testid="custom-color-brightness"]')
const pressOutside = () => document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))

afterEach(() => {
  document.body.innerHTML = ''
})

describe('CustomColorPanel, the Custom color picker (ticket 449)', () => {
  it('opens on the color it is given, else a mid red', () => {
    expect(hexField(mountPanel('#123456')).element.value).toBe('#123456')
    expect(hexField(mountPanel()).element.value).toBe('#e03c3c')
  })

  it('previews only: typing a valid hex moves the preview, wheel and slider, and takes nothing', async () => {
    const wrapper = mountPanel('#123456')
    await hexField(wrapper).setValue('00ff00')

    expect(wrapper.get('[data-testid="custom-color-preview"]').attributes('style')).toContain('rgb(0, 255, 0)')
    expect(wheel(wrapper).attributes('aria-valuetext')).toBe('hue 120°, saturation 100%')
    expect(slider(wrapper).attributes('aria-valuenow')).toBe('100')
    expect(wrapper.emitted()).not.toHaveProperty('take')
  })

  it('takes #rgb, with or without #, in any case', async () => {
    const wrapper = mountPanel('#123456')
    await hexField(wrapper).setValue('ABC')
    await hexField(wrapper).trigger('keydown', { key: 'Enter' })

    expect(wrapper.emitted('take')).toEqual([['#aabbcc']])
  })

  it('shows the invalid state for a bad entry and snaps back to the current color on blur', async () => {
    const wrapper = mountPanel('#123456')
    await hexField(wrapper).setValue('#12')
    await hexField(wrapper).setValue('#12x')

    expect(hexField(wrapper).attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('[data-testid="custom-color-hex-note"]').exists()).toBe(true)

    await hexField(wrapper).trigger('blur')

    expect(hexField(wrapper).element.value).toBe('#123456')
    expect(hexField(wrapper).attributes('aria-invalid')).toBeUndefined()
    expect(wrapper.find('[data-testid="custom-color-hex-note"]').exists()).toBe(false)
  })

  it('keeps the picker open with its Note on Enter after a mistyped hex, and takes nothing (ticket 0959)', async () => {
    const wrapper = mountPanel('#123456')
    await hexField(wrapper).setValue('#GGGGGG')
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    hexField(wrapper).element.dispatchEvent(enter)
    await wrapper.vm.$nextTick()

    expect(enter.defaultPrevented).toBe(true)
    expect(wrapper.emitted()).not.toHaveProperty('take')
    expect(wrapper.emitted()).not.toHaveProperty('leave')
    expect(hexField(wrapper).attributes('aria-invalid')).toBe('true')
    expect(wrapper.find('[data-testid="custom-color-hex-note"]').exists()).toBe(true)
  })

  it('moves hue and saturation by the arrows on the wheel, ten times as far with Shift', async () => {
    const wrapper = mountPanel('#ff0000')
    await wheel(wrapper).trigger('keydown', { key: 'ArrowRight' })
    expect(wheel(wrapper).attributes('aria-valuetext')).toBe('hue 1°, saturation 100%')
    await wheel(wrapper).trigger('keydown', { key: 'ArrowLeft', shiftKey: true })
    expect(wheel(wrapper).attributes('aria-valuetext')).toBe('hue 351°, saturation 100%')
    await wheel(wrapper).trigger('keydown', { key: 'ArrowDown', shiftKey: true })
    expect(wheel(wrapper).attributes('aria-valuetext')).toBe('hue 351°, saturation 90%')
  })

  it('moves brightness by the arrows on the slider', async () => {
    const wrapper = mountPanel('#ff0000')
    await slider(wrapper).trigger('keydown', { key: 'ArrowLeft', shiftKey: true })
    expect(slider(wrapper).attributes('aria-valuenow')).toBe('90')
    await slider(wrapper).trigger('keydown', { key: 'ArrowRight' })
    expect(slider(wrapper).attributes('aria-valuenow')).toBe('91')
  })

  it('settles on a color when the wheel is let go, not while it moves, and at each step of a key (ticket 1470)', async () => {
    const wrapper = mountPanel('#ff0000')
    const settled = () => wrapper.emitted('settle')?.length ?? 0
    await wheel(wrapper).trigger('pointerdown', { button: 0, pointerId: 1, clientX: 10, clientY: 0 })
    await wheel(wrapper).trigger('pointermove', { pointerId: 1, clientX: 20, clientY: 0 })
    expect(settled()).toBe(0)
    await wheel(wrapper).trigger('pointerup', { pointerId: 1 })
    expect(settled()).toBe(1)
    await wheel(wrapper).trigger('keydown', { key: 'ArrowRight' })
    await slider(wrapper).trigger('keydown', { key: 'ArrowLeft' })
    expect(settled()).toBe(3)
    expect(wrapper.emitted('settle')!.at(-1)).toEqual([hexField(wrapper).element.value])
  })

  it('reads the wheel by the angle and the distance of the press', async () => {
    const wrapper = mountPanel('#ffffff')
    wheel(wrapper).element.getBoundingClientRect = () => new DOMRect(0, 0, 200, 200)

    await wheel(wrapper).trigger('pointerdown', { clientX: 200, clientY: 100, pointerId: 1 })

    expect(wheel(wrapper).attributes('aria-valuetext')).toBe('hue 90°, saturation 100%')
  })

  it('gives the color tapped on the wheel with Black chosen, not another black (ticket 0959)', async () => {
    const wrapper = mountPanel('#1a1a1a')
    wheel(wrapper).element.getBoundingClientRect = () => new DOMRect(0, 0, 200, 200)

    await wheel(wrapper).trigger('pointerdown', { clientX: 150, clientY: 60, pointerId: 1 })

    expect(slider(wrapper).attributes('aria-valuenow')).toBe('100')
    expect(wheel(wrapper).attributes('aria-valuetext')).toMatch(/^hue 5[0-9]°/)
  })

  it('lifts a near-black to full brightness when the wheel is moved by the arrows too (ticket 0959)', async () => {
    const wrapper = mountPanel('#1a1a1a')
    await wheel(wrapper).trigger('keydown', { key: 'ArrowUp' })

    expect(slider(wrapper).attributes('aria-valuenow')).toBe('100')
  })

  it('keeps a brightness the person set when the wheel is tapped (ticket 0959)', async () => {
    const wrapper = mountPanel('#808080')
    wheel(wrapper).element.getBoundingClientRect = () => new DOMRect(0, 0, 200, 200)

    await wheel(wrapper).trigger('pointerdown', { clientX: 200, clientY: 100, pointerId: 1 })

    expect(slider(wrapper).attributes('aria-valuenow')).toBe('50')
  })

  it('takes the color once when left by a press outside, however many steps it moved', async () => {
    const wrapper = mountPanel('#123456')
    for (const hex of ['#111111', '#222222', '#333333']) await hexField(wrapper).setValue(hex)
    pressOutside()

    expect(wrapper.emitted('take')).toEqual([['#333333']])
  })

  it('takes nothing when opened and left untouched', () => {
    const wrapper = mountPanel('#123456')
    pressOutside()

    expect(wrapper.emitted()).not.toHaveProperty('take')
    expect(wrapper.emitted('leave')).toHaveLength(1)
  })

  it('takes the color on Escape once touched', async () => {
    const wrapper = mountPanel('#123456')
    await hexField(wrapper).setValue('#654321')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))

    expect(wrapper.emitted('take')).toEqual([['#654321']])
  })

  it('cancels on Escape when untouched', () => {
    const wrapper = mountPanel('#123456')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))

    expect(wrapper.emitted('cancel')).toHaveLength(1)
    expect(wrapper.emitted()).not.toHaveProperty('take')
  })

  it('lets a press on a Palette swatch through and takes nothing', async () => {
    const wrapper = mountPanel('#123456')
    await hexField(wrapper).setValue('#654321')
    const swatch = document.createElement('button')
    swatch.dataset.testid = 'palette-swatch'
    document.body.append(swatch)
    const press = new PointerEvent('pointerdown', { bubbles: true, cancelable: true })
    swatch.dispatchEvent(press)
    swatch.remove()

    expect(press.defaultPrevented).toBe(false)
    expect(wrapper.emitted()).not.toHaveProperty('take')
  })

  it('takes the color on Enter from the wheel and the slider too', async () => {
    const wrapper = mountPanel('#ff0000')
    await wheel(wrapper).trigger('keydown', { key: 'ArrowDown' })
    await slider(wrapper).trigger('keydown', { key: 'Enter' })

    expect(wrapper.emitted('take')).toHaveLength(1)
  })

  describe('adding several colors in one go (ticket 0690)', () => {
    const addButton = (wrapper: ReturnType<typeof mountPanel>) => wrapper.get('[data-testid="custom-color-add"]')

    it('adds the color on the + and stays open for the next one', async () => {
      const wrapper = mountPanel('#123456', true)
      expect(addButton(wrapper).attributes('aria-label')).toBe('Add #123456 to the Palette')

      await addButton(wrapper).trigger('click')
      await hexField(wrapper).setValue('#654321')
      await addButton(wrapper).trigger('click')

      expect(wrapper.emitted('add')).toEqual([['#123456'], ['#654321']])
      expect(wrapper.emitted()).not.toHaveProperty('take')
    })

    it('takes nothing more when left untouched after an add', async () => {
      const wrapper = mountPanel('#123456', true)
      await hexField(wrapper).setValue('#654321')
      await addButton(wrapper).trigger('click')
      pressOutside()

      expect(wrapper.emitted('leave')).toHaveLength(1)
      expect(wrapper.emitted()).not.toHaveProperty('take')
    })

    it('takes the next color when changed after an add and left, as today', async () => {
      const wrapper = mountPanel('#123456', true)
      await addButton(wrapper).trigger('click')
      await hexField(wrapper).setValue('#abcdef')
      pressOutside()

      expect(wrapper.emitted('take')).toEqual([['#abcdef']])
    })

    it('keeps a plain preview where the host adds nothing to the Palette', () => {
      const wrapper = mountPanel('#123456')
      expect(wrapper.find('[data-testid="custom-color-add"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="custom-color-preview"]').exists()).toBe(true)
    })
  })
})
