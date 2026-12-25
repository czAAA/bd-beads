import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import { mount } from '@vue/test-utils'
import PalettePicker from './PalettePicker.vue'
import { BUILT_IN_COLORS, addedColorId, defaultPaletteIds } from '../../domain/palette'
import { ru } from '../../i18n/ru'
import { replaceColorHarness } from '../../testUtils/replaceColorHarness'
import { mountWithPalette } from '../../testUtils/paletteHost'
import { provideRecentColors } from '../../composables/tools/usePalette'
import { fillBlanks } from '../../domain/fillBlanks'
import type { BeadColors } from '../../composables/palette/useBeadColors'
import type { ColorCatalog } from '../../domain/colorCatalog'

const added = addedColorId('#123456')

beforeEach(() => {
  localStorage.setItem('openbeads:locale', 'ru') // these tests read the Russian dictionary
})

describe('PalettePicker', () => {
  it('renders one swatch per palette color', () => {
    const wrapper = mount(PalettePicker)

    expect(wrapper.findAll('[data-testid="palette-swatch"]')).toHaveLength(BUILT_IN_COLORS.length)
  })

  it('emits select with the clicked color id', async () => {
    const wrapper = mount(PalettePicker)

    await wrapper.find(`[data-color-id="${BUILT_IN_COLORS[2]!.id}"]`).trigger('click')

    expect(wrapper.emitted('select')).toEqual([[BUILT_IN_COLORS[2]!.id]])
  })

  it('marks the selected color as pressed', () => {
    const wrapper = mount(PalettePicker, { props: { selectedColorId: BUILT_IN_COLORS[0]!.id } })

    const selected = wrapper.find(`[data-color-id="${BUILT_IN_COLORS[0]!.id}"]`)
    const other = wrapper.find(`[data-color-id="${BUILT_IN_COLORS[1]!.id}"]`)

    expect(selected.attributes('aria-pressed')).toBe('true')
    expect(other.attributes('aria-pressed')).toBe('false')
  })

  it('makes the selected swatch its only Tab stop (ticket 159)', () => {
    const color = BUILT_IN_COLORS[3]!
    const wrapper = mount(PalettePicker, { props: { selectedColorId: color.id } })
    const stops = wrapper.findAll('[data-testid="palette-swatch"]').filter((swatch) => swatch.attributes('tabindex') === '0')
    expect(stops.map((stop) => stop.attributes('data-color-id'))).toEqual([color.id])
  })

  it('names each swatch "Цвет N, {name}" for screen readers (accessibility.md, ticket 165; mounted standalone falls back to Russian)', () => {
    const wrapper = mount(PalettePicker)

    const swatches = wrapper.findAll('[data-testid="palette-swatch"]')
    BUILT_IN_COLORS.forEach((color, index) => {
      expect(swatches[index]!.attributes('aria-label')).toBe(`${ru.palette.colorLabel} ${index + 1}, ${ru.colorNames[color.id]}`)
    })
  })

  it("shows the Shift+key of the first seven swatches, 4…9 then 0, since Shift+1…3 are the recents (tickets 88, 333, 529)", async () => {
    const wrapper = mount(PalettePicker)
    const shortcuts = ['4', '5', '6', '7', '8', '9', '0']

    const tooltips = wrapper.findAll('.app-tooltip')
    for (const [index, tooltip] of tooltips.entries()) {
      await tooltip.trigger('pointerenter', { pointerType: 'mouse' })
      if (index < shortcuts.length) expect(tooltip.get('.app-tooltip__key').text()).toBe(`Shift+${shortcuts[index]}`)
      else expect(tooltip.find('.app-tooltip__key').exists()).toBe(false)
    }
  })

  it('keeps a recent color in its own slot, with its slot\'s Shift+key, and rings it (ticket 0865)', async () => {
    const recents = [BUILT_IN_COLORS[2]!.hex, BUILT_IN_COLORS[0]!.hex]
    const Host = defineComponent({
      setup() {
        provideRecentColors(ref(recents))
        return () => h(PalettePicker)
      },
    })
    const wrapper = mount(Host)

    const swatches = wrapper.findAll('[data-testid="palette-swatch"]')
    expect(swatches.map((swatch) => swatch.attributes('data-color-id'))).toEqual(BUILT_IN_COLORS.map((color) => color.id))
    expect(swatches.map((swatch) => swatch.classes('swatch__chip--recent'))).toEqual(BUILT_IN_COLORS.map((color) => recents.includes(color.hex)))
    const third = wrapper.findAll('.app-tooltip')[2]!
    await third.trigger('pointerenter', { pointerType: 'mouse' })
    expect(third.get('.app-tooltip__key').text()).toBe('Shift+6')
  })

  it('names the tooltip "Color" with the hex as its body (ticket 333)', async () => {
    const wrapper = mount(PalettePicker)
    const tooltip = wrapper.get('.app-tooltip')

    await tooltip.trigger('pointerenter', { pointerType: 'mouse' })

    expect(tooltip.get('.app-tooltip__name').text()).toBe(ru.palette.colorLabel)
    expect(tooltip.get('.app-tooltip__body').text()).toBe(BUILT_IN_COLORS[0]!.hex)
  })

  it('names a swatch picked from the Color catalog by its code and name, its Tooltip by its family and code, the hex as body (tickets 0760, 1261)', async () => {
    const catalog: ColorCatalog = { id: 'toho', codes: [{ code: '49', family: ['Black'], finish: 'opaque', wording: 'Opaque', sizes: ['1.5mm'] }] }
    const beadColors = { catalog: ref(catalog), swatches: ref([]), load: vi.fn() } as unknown as BeadColors
    const { wrapper } = mountWithPalette(PalettePicker, [...defaultPaletteIds(), added], {}, { codes: { '#123456': '49' }, beadColors })
    const swatch = wrapper.get(`[data-color-id="${added}"]`)
    const name = `49 ${ru.colorNames.black} · ${ru.palette.beadColors.finishes.opaque}`

    expect(swatch.attributes('aria-label')).toBe(name)
    expect(beadColors.load).toHaveBeenCalled()
    const tooltip = wrapper.findAll('.app-tooltip')[defaultPaletteIds().length]!
    await tooltip.trigger('pointerenter', { pointerType: 'mouse' })
    expect(tooltip.get('.app-tooltip__name').text()).toBe(`${ru.colorNames.black} · 49`)
    expect(tooltip.get('.app-tooltip__body').text()).toBe('#123456')
  })

  it("names a swatch from another catalog than the Bead's by its family and code too, once that catalog loads (ticket 1261)", async () => {
    const toho: ColorCatalog = { id: 'toho', codes: [] }
    const delica: ColorCatalog = { id: 'miyuki-delica', codes: [{ code: 'DB723', family: ['Red'], finish: 'opaque', wording: 'Opaque', sizes: ['11/0'] }] }
    const loaded = shallowRef<ColorCatalog>()
    const load = vi.fn(() => void (loaded.value = delica))
    const beadColors = { catalog: ref(toho), swatches: ref([]), load: vi.fn(), others: { get: (id: string) => (loaded.value?.id === id ? loaded.value : undefined), load } } as unknown as BeadColors
    const { wrapper } = mountWithPalette(PalettePicker, [...defaultPaletteIds(), added], {}, { codes: { '#123456': 'DB723' }, catalog: 'miyuki-delica', beadColors })
    await nextTick()

    expect(load).toHaveBeenCalledWith('miyuki-delica')
    const tooltip = wrapper.findAll('.app-tooltip')[defaultPaletteIds().length]!
    await tooltip.trigger('pointerenter', { pointerType: 'mouse' })
    expect(tooltip.get('.app-tooltip__name').text()).toBe(`${ru.colorNames.red} · DB723`)
  })

  it('names a code by itself while its catalog is not at hand (ticket 1261)', async () => {
    const { wrapper } = mountWithPalette(PalettePicker, [...defaultPaletteIds(), added], {}, { codes: { '#123456': 'DB723' }, catalog: 'miyuki-delica' })
    const tooltip = wrapper.findAll('.app-tooltip')[defaultPaletteIds().length]!
    await tooltip.trigger('pointerenter', { pointerType: 'mouse' })
    expect(tooltip.get('.app-tooltip__name').text()).toBe('DB723')
  })

  it('marks a catalog swatch made from its family and Finish, and names it so; a plain color has no mark (ticket 0905)', () => {
    const catalog: ColorCatalog = { id: 'toho', codes: [{ code: '49', family: ['Black'], finish: 'opaque', wording: 'Opaque', sizes: ['1.5mm'] }] }
    const swatches = ref([{ code: '49', family: 'Black', finish: 'opaque', hex: '#123456', approximate: true, discontinued: false }])
    const beadColors = { catalog: ref(catalog), swatches, load: vi.fn() } as unknown as BeadColors
    const { wrapper } = mountWithPalette(PalettePicker, [...defaultPaletteIds(), added], {}, { codes: { '#123456': '49' }, beadColors })
    expect(wrapper.get(`[data-color-id="${added}"]`).classes()).toContain('swatch__chip--approximate')
    expect(wrapper.get(`[data-color-id="${added}"]`).attributes('aria-label')).toContain(ru.palette.beadColors.approximateSuffix)
    expect(wrapper.findAll('.swatch__chip--approximate')).toHaveLength(1)
  })

  describe('Edit palette (tickets 531, 1226, 1480)', () => {
    const press = (wrapper: ReturnType<typeof mount>, testid: string) => wrapper.get(`[data-testid="${testid}"]`).trigger('click')
    const pressed = (wrapper: ReturnType<typeof mount>) =>
      wrapper.findAll('[data-testid="palette-swatch"][aria-pressed="true"]').map((swatch) => swatch.attributes('data-color-id'))

    it('chooses the paint color on entering, else the first, and a press only chooses', async () => {
      const second = BUILT_IN_COLORS[1]!.id
      const { wrapper, requestRemove } = mountWithPalette(PalettePicker, [...defaultPaletteIds(), added], { editing: true, selectedColorId: second })
      expect(pressed(wrapper)).toEqual([second])
      expect(pressed(mountWithPalette(PalettePicker, defaultPaletteIds(), { editing: true }).wrapper)).toEqual([BUILT_IN_COLORS[0]!.id])

      await wrapper.get(`[data-color-id="${added}"]`).trigger('click')

      expect(pressed(wrapper)).toEqual([added])
      expect(wrapper.get('[data-testid="palette-chosen-line"]').text()).toContain('#123456')
      expect(requestRemove).not.toHaveBeenCalled()
      expect(wrapper.findComponent(PalettePicker).emitted('select')).toBeUndefined()
    })

    it('asks to remove the chosen color, and opens Replace color for it', async () => {
      const { flow } = replaceColorHarness()
      const open = vi.spyOn(flow, 'open').mockImplementation(() => {})
      const { wrapper, requestRemove } = mountWithPalette(PalettePicker, [...defaultPaletteIds(), added], { editing: true }, { replaceColor: flow })
      await wrapper.get(`[data-color-id="${added}"]`).trigger('click')

      const remove = wrapper.get('[data-testid="palette-chosen-remove"]')
      expect(remove.attributes('aria-label')).toBe(fillBlanks(ru.palette.removeSwatch, { hex: '#123456' }))
      await press(wrapper, 'palette-chosen-remove')
      expect(requestRemove).toHaveBeenCalledWith(added)

      expect(wrapper.get('[data-testid="palette-chosen-replace"]').attributes('aria-label')).toBe(fillBlanks(ru.replaceColor.title, { name: '#123456' }))
      await press(wrapper, 'palette-chosen-replace')
      expect(open).toHaveBeenCalledWith('#123456', 'edit-palette')
    })

    it('chooses the first color once the chosen one is gone', async () => {
      const { wrapper, palette, harness } = mountWithPalette(PalettePicker, [...defaultPaletteIds(), added], { editing: true, selectedColorId: added })

      palette.removeAdded(added)
      await nextTick()

      expect(pressed(wrapper)).toEqual([BUILT_IN_COLORS[0]!.id])
      // An Undo brings the color back without choosing it again.
      harness.history.onUndo()
      await nextTick()
      expect(wrapper.find(`[data-color-id="${added}"]`).exists()).toBe(true)
      expect(pressed(wrapper)).toEqual([BUILT_IN_COLORS[0]!.id])
    })

    it('shows no line outside the mode, nor over an empty Palette', () => {
      const wrapper = mount(PalettePicker)

      expect(wrapper.find('[data-testid="palette-chosen-line"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="palette-section-handle"]').exists()).toBe(false)
      expect(mountWithPalette(PalettePicker, [], { editing: true }).wrapper.find('[data-testid="palette-chosen-line"]').exists()).toBe(false)
    })
  })

  it('asks to remove a focused swatch on Delete or Backspace (ticket 228)', async () => {
    const { wrapper, requestRemove } = mountWithPalette(PalettePicker, [...defaultPaletteIds(), added])

    await wrapper.get(`[data-color-id="${BUILT_IN_COLORS[0]!.id}"]`).trigger('keydown', { key: 'Delete' })
    expect(requestRemove).toHaveBeenLastCalledWith(BUILT_IN_COLORS[0]!.id)
    await wrapper.get(`[data-color-id="${added}"]`).trigger('keydown', { key: 'Backspace' })
    expect(requestRemove).toHaveBeenLastCalledWith(added)
  })

  it('moves a swatch one slot with Alt+Right (ticket 398)', async () => {
    const { wrapper, harness } = mountWithPalette(PalettePicker, defaultPaletteIds(), {}, { attachTo: document.body })
    const [first, second, ...rest] = defaultPaletteIds()

    await wrapper.get(`[data-color-id="${first}"]`).trigger('keydown', { key: 'ArrowRight', altKey: true })
    expect(harness.project.palette).toEqual([second, first, ...rest])
  })
})

describe('PalettePicker, sections (ticket 1226)', () => {
  // A code of the Bead's own catalog, TOHO's, puts a swatch in that section (ADR 0103).
  const coded = addedColorId('#111111')
  const ids = [...defaultPaletteIds(), coded]
  const names = (wrapper: ReturnType<typeof mount>) => wrapper.findAll('[data-testid="palette-section"]').map((section) => section.get('.palette-picker__label').text())

  it('shows each section under its label, in order: Custom colors, and a catalog by its own name', () => {
    const { wrapper } = mountWithPalette(PalettePicker, ids, {}, { codes: { '#111111': '1' } })

    expect(names(wrapper)).toEqual([ru.palette.customColors, 'TOHO'])
  })

  it('keeps a swatch in its section when it moves', async () => {
    const { wrapper, harness } = mountWithPalette(PalettePicker, ids, {}, { codes: { '#111111': '1' }, attachTo: document.body })
    const last = defaultPaletteIds().at(-1)!

    await wrapper.get(`[data-color-id="${last}"]`).trigger('keydown', { key: 'ArrowRight', altKey: true })
    expect(harness.project.palette).toEqual(ids)
  })

  it('in Edit palette makes a section\'s label line its handle and offers Remove section, which asks', async () => {
    const { wrapper, requestRemoveSection } = mountWithPalette(PalettePicker, [...defaultPaletteIds(), added], { editing: true })
    const handle = wrapper.get('[data-testid="palette-section-handle"]')

    expect(handle.attributes('aria-label')).toBe(fillBlanks(ru.palette.moveSection, { section: ru.palette.customColors }))
    await wrapper.get('[data-testid="palette-section-remove"]').trigger('click')
    expect(requestRemoveSection).toHaveBeenCalledWith('custom')
  })

  it('moves a section with Alt+Up and Alt+Down on its label line, keeping focus there', async () => {
    const { wrapper, harness } = mountWithPalette(PalettePicker, ids, { editing: true }, { codes: { '#111111': '1' }, attachTo: document.body })

    await wrapper.get('[data-testid="palette-section-handle"]').trigger('keydown', { key: 'ArrowDown', altKey: true })
    expect(harness.project.palette).toEqual([coded, ...defaultPaletteIds()])
    expect(document.activeElement?.getAttribute('data-testid')).toBe('palette-section-handle')
    await wrapper.findAll('[data-testid="palette-section-handle"]')[1]!.trigger('keydown', { key: 'ArrowDown', altKey: true })
    expect(harness.project.palette).toEqual([coded, ...defaultPaletteIds()])
  })
})

describe('PalettePicker, Swatch letters (ticket 1092)', () => {
  const lettersOf = (wrapper: ReturnType<typeof mount>) => wrapper.findAll('[data-testid="palette-swatch-letter"]').map((letter) => letter.text())

  it('shows each swatch its letter while Letters is on, in its name too, and none where no letters are handed out', async () => {
    const shown = ref(false)
    const { wrapper } = mountWithPalette(PalettePicker, [...defaultPaletteIds(), added], {}, { letters: shown })
    const name = () => wrapper.get('[data-testid="palette-swatch"]').attributes('aria-label')
    const plain = `${ru.palette.colorLabel} 1, ${ru.colorNames.black}`
    expect(lettersOf(wrapper)).toEqual([])
    expect(name()).toBe(plain)

    shown.value = true
    await wrapper.vm.$nextTick()

    expect(lettersOf(wrapper).slice(0, 3)).toEqual(['A', 'B', 'C'])
    expect(name()).toBe(fillBlanks(ru.palette.swatchLetter, { name: plain, letter: 'A' }))
    expect(lettersOf(mount(PalettePicker))).toEqual([])
  })

  it('in Edit palette ends every swatch\'s name with its letter, Letters off, and names the Letter icon by the chosen color', () => {
    const { wrapper } = mountWithPalette(PalettePicker, defaultPaletteIds(), { editing: true }, { letters: ref(false) })
    const name = `${ru.palette.colorLabel} 1, ${ru.colorNames.black}`

    expect(wrapper.get('[data-testid="palette-swatch"]').attributes('aria-label')).toBe(fillBlanks(ru.palette.swatchLetter, { name, letter: 'A' }))
    expect(lettersOf(wrapper)).toEqual([])
    expect(wrapper.findAll('[data-testid="swatch-letter"]')).toHaveLength(1)
    expect(wrapper.get('[data-testid="swatch-letter"]').attributes('aria-label')).toBe(fillBlanks(ru.palette.letterField, { name: ru.colorNames.black }))
  })

  it('changes a letter typed into the icon\'s field, in upper case, as one Edit', async () => {
    const { wrapper, harness } = mountWithPalette(PalettePicker, defaultPaletteIds(), { editing: true }, { letters: ref(false), attachTo: document.body })
    const black = BUILT_IN_COLORS[0]!.hex

    await wrapper.get('[data-testid="swatch-letter"]').trigger('click')
    await wrapper.get('[data-testid="swatch-letter-field"]').setValue('q7')
    await wrapper.get('.swatch-letter__form').trigger('submit')

    expect(harness.currentProject()!.paletteLetters![black]).toBe('Q')
    expect(wrapper.find('[data-testid="swatch-letter-field"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="palette-letter-swapped"]').exists()).toBe(false)
    harness.history.onUndo()
    expect(harness.currentProject()!.paletteLetters![black]).toBe('A')
  })

  it('says which color got which letter after a trade, until the letters change again', async () => {
    const { wrapper, harness } = mountWithPalette(PalettePicker, defaultPaletteIds(), { editing: true }, { letters: ref(false), attachTo: document.body })

    await wrapper.findAll('[data-testid="palette-swatch"]')[1]!.trigger('click')
    await wrapper.get('[data-testid="swatch-letter"]').trigger('click')
    await wrapper.get('[data-testid="swatch-letter-field"]').setValue('a')
    await wrapper.get('.swatch-letter__form').trigger('submit')

    expect(wrapper.get('[data-testid="palette-letter-swapped"]').text()).toBe(fillBlanks(ru.palette.letterSwapped, { name: ru.colorNames.white, letter: 'A', other: ru.colorNames.black, otherLetter: 'B' }))
    // The line is about the letters as they stand: Undo takes it away with the trade.
    harness.history.onUndo()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-testid="palette-letter-swapped"]').exists()).toBe(false)
  })

  it('saves what was typed when the field is left', async () => {
    const { wrapper, harness } = mountWithPalette(PalettePicker, defaultPaletteIds(), { editing: true }, { letters: ref(false), attachTo: document.body })

    await wrapper.get('[data-testid="swatch-letter"]').trigger('click')
    await wrapper.get('[data-testid="swatch-letter-field"]').setValue('m')
    await wrapper.get('[data-testid="swatch-letter-field"]').trigger('blur')

    expect(harness.currentProject()!.paletteLetters![BUILT_IN_COLORS[0]!.hex]).toBe('M')
  })

  it('leaves the letter as it was on Escape, and keeps Edit palette on', async () => {
    const { wrapper, harness } = mountWithPalette(PalettePicker, defaultPaletteIds(), { editing: true }, { letters: ref(false), attachTo: document.body })

    await wrapper.get('[data-testid="swatch-letter"]').trigger('click')
    await wrapper.get('[data-testid="swatch-letter-field"]').setValue('z')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await wrapper.vm.$nextTick()

    expect(harness.currentProject()!.paletteLetters![BUILT_IN_COLORS[0]!.hex]).toBe('A')
    expect(wrapper.find('[data-testid="swatch-letter"]').exists()).toBe(true)
  })
})
