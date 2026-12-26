import { frameIdIn } from '../../testUtils/frameId'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { mount } from '@vue/test-utils'
import BeadQuantities from './BeadQuantities.vue'
import { BEAD_CATALOG } from '../../domain/beads'
import { createProject } from '../../domain/createProject'
import { placedStarter, starterById } from '../../domain/starters'
import type { Project } from '../../domain/project'
import { provideBeadColors, type BeadColors } from '../../composables/palette/useBeadColors'
import type { ColorCatalog } from '../../domain/colorCatalog'
import { addedColorId, defaultPalette, defaultPaletteIds, type PaletteCodes } from '../../domain/palette'
import { paintAt } from '../../testUtils/layers'
import { beadsOfLayer } from '../../domain/layerRecord'
import { withFrameSheet } from '../../domain/frameSheet'
import { withLayers } from '../../testUtils/layerFields'

/** Codes of the test Project's own Bead, TOHO's (ADR 0103). */
const tohoCodes = (codes: Record<string, string>): PaletteCodes => Object.fromEntries(Object.entries(codes).map(([hex, code]) => [hex, { catalog: 'toho', code }]))

const cubeBead = BEAD_CATALOG.find((bead) => bead.id === 'toho/cube/1.5mm')!
/** The Bead's default colors of two families (ticket 1070), the colors these Projects are painted with. */
const familyColor = (family: string) => defaultPalette(cubeBead.id).find((color) => color.family === family)!
const RED = familyColor('red')
const BLUE = familyColor('blue')

function project(): Project {
  return createProject({
    technique: 'loom',
    beadId: cubeBead.id,
    size: { width: 15, height: 15, unit: 'mm' },
  })
}

function mountQuantities(project: Project | undefined) {
  return mount(BeadQuantities, { props: { project } })
}

describe('BeadQuantities', () => {
  it('shows a color as a chip: a swatch with its Swatch letter, its code and its count (ticket 1278)', () => {
    const painted = paintAt(project(), [{ row: 0, column: 0 }], RED.hex)
    const wrapper = mountQuantities({ ...painted, paletteLetters: { [RED.hex]: 'C' } })

    expect(wrapper.get('.bead-chip__swatch').text()).toBe('C')
    expect(wrapper.get('[data-testid="color-label"]').text()).toBe(RED.code)
    expect(wrapper.get(`[data-testid="quantity-count-${RED.id}"]`).text()).toBe('1')
  })

  it('keeps the letter, the name and the weight in the chip\'s Tooltip, shown on a press too (ticket 1278)', async () => {
    const painted = paintAt(project(), [{ row: 0, column: 0 }], RED.hex)
    const wrapper = mount(BeadQuantities, { props: { project: { ...painted, paletteLetters: { [RED.hex]: 'C' } } }, attachTo: document.body })
    const chip = wrapper.get('[data-testid="quantity-row"]')
    const tooltip = wrapper.get(`#${chip.attributes('aria-describedby')}`)

    expect(tooltip.get('strong').text()).toBe(`C · ${RED.code}`)
    expect(tooltip.text()).toContain('1 bead · ≈ 0.1 g')
    expect(tooltip.isVisible()).toBe(false)
    await chip.trigger('click')
    expect(tooltip.isVisible()).toBe(true)
  })

  it('reports how many beads each painted color needs', () => {
    const withTwoColors = paintAt(paintAt(project(), [{ row: 0, column: 0 }], RED.hex), [{ row: 0, column: 1 }], BLUE.hex)
    const wrapper = mountQuantities(withTwoColors)

    expect(wrapper.find(`[data-testid="quantity-count-${RED.id}"]`).text()).toBe('1')
    expect(wrapper.find(`[data-testid="quantity-count-${BLUE.id}"]`).text()).toBe('1')
  })

  it('lists only colors painted at least once, most-needed first', () => {
    const wrapper = mountQuantities(project())

    expect(wrapper.findAll('[data-testid="quantity-row"]')).toHaveLength(0)
  })

  it('reports a color painted from outside the Palette, with its swatch and count', () => {
    // Only reachable from an imported file: the app's own painting is Palette-only.
    const wrapper = mountQuantities(paintAt(project(), [{ row: 0, column: 0 }], '#123456'))

    expect(wrapper.find('[data-testid="quantity-count-#123456"]').text()).toBe('1')
  })

  describe('names a color by its code, with its name in the Tooltip (tickets 0760, 1278)', () => {
    const catalog: ColorCatalog = { id: 'toho', codes: [{ code: '49', family: ['Black'], finish: 'opaque', wording: 'Opaque', sizes: ['1.5mm'] }] }
    const added = addedColorId('#123456')
    const coded = (codes?: Record<string, string>) => paintAt({ ...project(), palette: [...defaultPaletteIds(), added], ...(codes ? { paletteCodes: tohoCodes(codes) } : {}) }, [{ row: 0, column: 0 }], '#123456')

    const mountWith = (project: Project, beadColors?: BeadColors) =>
      mount(defineComponent({ setup() { if (beadColors) provideBeadColors(beadColors); return () => h(BeadQuantities, { project }) } }))

    it('shows a catalog color as its code, "code name" in the Tooltip, and loads the catalog it needs', () => {
      const beadColors = { catalog: ref(catalog), load: vi.fn() } as unknown as BeadColors
      const wrapper = mountWith(coded({ '#123456': '49' }), beadColors)

      expect(wrapper.get('[data-testid="quantity-row"] [data-testid="color-label"]').text()).toBe('49')
      expect(wrapper.get('.bead-chip strong').text()).toContain('· 49 Opaque Black')
      expect(beadColors.load).toHaveBeenCalled()
    })

    it('names the code alone until the catalog has loaded', () => {
      const wrapper = mountWith(coded({ '#123456': '49' }), { catalog: ref(undefined), load: vi.fn() } as unknown as BeadColors)

      expect(wrapper.get('.bead-chip strong').text()).toMatch(/· 49$/)
    })

    it('shows a Custom color as its hex', () => {
      const wrapper = mountWith(coded())

      expect(wrapper.get('[data-testid="quantity-row"] [data-testid="color-label"]').text()).toBe('#123456')
    })
  })

  it('shows no bead pickers', () => {
    const wrapper = mountQuantities(paintAt(project(), [{ row: 0, column: 0 }], RED.hex))

    expect(wrapper.find('select').exists()).toBe(false)
  })

  it('shows the "open a Project" message with no Project open', () => {
    const wrapper = mountQuantities(undefined)

    expect(wrapper.find('[data-testid="quantities-no-project"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="quantity-row"]').exists()).toBe(false)
  })

  it('shows a "nothing painted yet" message for an unpainted Project', () => {
    const wrapper = mountQuantities(project())

    expect(wrapper.find('[data-testid="quantities-empty"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="quantities-no-project"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="quantity-row"]').exists()).toBe(false)
  })
})

describe('BeadQuantities estimated weight (ticket 155)', () => {
  /** What a color's chip says in its Tooltip under its name: the count and the weight. */
  const factsOf = (wrapper: ReturnType<typeof mountQuantities>, color: string) =>
    wrapper.findAll('.bead-chip').find((chip) => chip.find(`[data-testid="quantity-count-${color}"]`).exists())!.get('.app-tooltip__body').text()
  const cells = (count: number) => Array.from({ length: count }, (_, column) => ({ row: 0, column }))
  
  function wide(beadId: string, painted: number, color = RED.hex): Project {
    const base = createProject({ technique: 'loom', beadId, size: { width: 1000, height: 5, unit: 'beads' } })
    return paintAt(base, cells(painted), color)
  }

  it.each([
    ['toho-cube-1.5mm', '1.1 g', 'Cube'],
    ['toho-round-11-0', '1.0 g', 'Round'],
    ['miyuki-delica-11-0', '0.5 g', 'Delica'],
  ])('shows a weight for 100 %s beads: %s (%s)', (beadId, weight) => {
    const red = defaultPalette(beadId).find((color) => color.family === 'red')!
    const wrapper = mountQuantities(wide(beadId, 100, red.hex))

    expect(factsOf(wrapper, red.id)).toBe(`100 beads · ≈ ${weight}`)
    expect(wrapper.find('[data-testid="quantity-total"]').text()).toBe(`100 · ≈ ${weight}`)
  })

  it('shows the weight per color and a total across colors', () => {
    const two = paintAt(wide('toho-cube-1.5mm', 100), cells(50).map((cell) => ({ ...cell, row: 1 })), BLUE.hex)
    const wrapper = mountQuantities(two)

    expect(factsOf(wrapper, RED.id)).toBe('100 beads · ≈ 1.1 g')
    expect(factsOf(wrapper, BLUE.id)).toBe('50 beads · ≈ 0.6 g')
    expect(wrapper.find('[data-testid="quantity-total"]').text()).toBe('150 · ≈ 1.7 g')
  })

  it('puts the total and its weight in the header, the same folded or open (ticket 555)', () => {
    const wrapper = mountQuantities(wide('toho-cube-1.5mm', 100))

    expect(wrapper.find('[data-testid="quantity-total"]').text()).toBe('100 · ≈ 1.1 g')
  })

  it('writes the total with the Russian decimal comma too', () => {
    localStorage.setItem('openbeads:locale', 'ru')
    const wrapper = mountQuantities(wide('toho-cube-1.5mm', 100))

    expect(wrapper.find('[data-testid="quantity-total"]').text()).toBe('100 · ≈ 1,1 г')
  })

  it('hides the weights, not shows zeros, when the Project\'s Bead has no weight', () => {
    // A Bead nobody knows has the twelve generic colors, red among them.
    const unknown = { ...withLayers(wide('toho-cube-1.5mm', 10, '#e63746'), { beadId: 'a-bead-this-device-never-had', bead: undefined }), palette: defaultPaletteIds() }
    const wrapper = mountQuantities(unknown)

    expect(wrapper.find('[data-testid="quantity-count-red"]').text()).toBe('10')
    expect(factsOf(wrapper, 'red')).toBe('10 beads')
    expect(wrapper.find('[data-testid="quantity-total-weight"]').exists()).toBe(false)
    expect(wrapper.get('[role="tooltip"]').text()).not.toContain('per bead')
  })

  it('shows no weight for a Project with no colors painted', () => {
    const wrapper = mountQuantities(project())

    expect(wrapper.find('[data-testid="quantities-info"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="quantity-total"]').exists()).toBe(false)
  })

  it('explains the estimate behind an Info button in the header, with the Bead\'s average weight and no advice (ticket 0852)', () => {
    // A color with no code, so the Info button also says why (a default color has its code, ticket 1070).
    const wrapper = mountQuantities(wide('toho-round-11-0', 10, '#123456'))
    const info = wrapper.get('[data-testid="bead-quantities"] .panel-section__heading [data-testid="quantities-info"]')

    expect(info.attributes('aria-label')).toBe('About these counts')
    expect(wrapper.get('[role="tooltip"]').text()).toContain(
      "An estimate, not an exact weight. It is bead count × about 0.0095 g per bead. The average is from the maker's beads per kilogram, or from seller listings where the maker gives none. Real beads vary by color and finish.",
    )
    expect(wrapper.find('.app-note').exists()).toBe(false)
  })

  it('writes the average with the language\'s decimal sign (ticket 0852)', () => {
    localStorage.setItem('openbeads:locale', 'ru')
    const wrapper = mountQuantities(wide('toho-cube-1.5mm', 10))

    expect(wrapper.get('[role="tooltip"]').text()).toContain('около 0,0108 г')
  })

  it('keeps the total beside the Info button while open, and names it to a screen reader (ticket 0852)', () => {
    const wrapper = mountQuantities(wide('toho-cube-1.5mm', 100))
    const header = wrapper.get('[data-testid="bead-quantities"] button[aria-expanded]')

    expect(header.attributes('aria-expanded')).toBe('true')
    expect(header.attributes('aria-label')).toBe('Beads needed, 100 · ≈ 1.1 g')
    expect(wrapper.get('[data-testid="quantity-total"]').text()).toBe('100 · ≈ 1.1 g')
  })

  describe('Show all (ticket 555)', () => {
    function withColors(count: number): Project {
      const hexes = [RED.hex, BLUE.hex, '#22aa55', '#f5c518', '#8e44ad', '#ff8800', '#00bcd4', '#111111', '#999999']
      return hexes
        .slice(0, count)
        .reduce((p, hex, column) => paintAt(p, [{ row: 0, column }], hex), project())
    }

    it('lists five colors, with no button for five or fewer', () => {
      expect(mountQuantities(withColors(5)).findAll('[data-testid="quantity-row"]')).toHaveLength(5)
      expect(mountQuantities(withColors(5)).find('[data-testid="quantities-toggle"]').exists()).toBe(false)
    })

    it('shows the rest in place on "Show all 7 colors" and folds back on "Show fewer"', async () => {
      const wrapper = mountQuantities(withColors(7))
      const toggle = wrapper.get('[data-testid="quantities-toggle"]')

      expect(wrapper.findAll('[data-testid="quantity-row"]')).toHaveLength(5)
      expect(toggle.text()).toBe('Show all colors (7)')
      await toggle.trigger('click')
      expect(wrapper.findAll('[data-testid="quantity-row"]')).toHaveLength(7)
      expect(toggle.text()).toBe('Show fewer')
      await toggle.trigger('click')
      expect(wrapper.findAll('[data-testid="quantity-row"]')).toHaveLength(5)
    })

  })

  describe('the expanded sheet\'s legend (ticket 1499)', () => {
    it.each(['rail', 'band'] as const)('lists every color in the %s, with no "Show all colors", and says each one in its Tooltip', (place) => {
      const painted = paintAt(project(), [{ row: 0, column: 0 }], RED.hex)
      const seven = [BLUE.hex, '#22aa55', '#f5c518', '#8e44ad', '#ff8800', '#00bcd4'].reduce((all, hex, at) => paintAt(all, [{ row: 1, column: at }], hex), painted)
      const wrapper = mount(BeadQuantities, { props: { project: { ...seven, paletteLetters: { [RED.hex]: 'C' } }, place, replaces: true } })

      expect(wrapper.findAll('[data-testid="quantity-row"]')).toHaveLength(7)
      expect(wrapper.find('[data-testid="quantities-toggle"]').exists()).toBe(false)
      const cell = wrapper.get(`[data-hex="${RED.hex}"]`)
      const tooltip = wrapper.get(`#${cell.get('.bead-legend__button').attributes('aria-describedby')}`)
      expect(tooltip.get('strong').text()).toContain(`C · ${RED.code}`)
      expect(tooltip.text()).toContain('1 bead · ≈ 0.1 g')
      expect(cell.find('[data-testid="color-used-replace"]').exists()).toBe(true)
    })
  })
})

describe('BeadQuantities and the Frame (ticket 233)', () => {
  it('counts the Frame only, leaving out beads that lie outside it', () => {
    const framed = paintAt(project(), [{ row: 0, column: 0 }], RED.hex)
    const withOutsider = withLayers(framed, { beads: { ...beadsOfLayer(framed, 'canvas'), 40: { 40: RED.hex } } })
    const wrapper = mountQuantities(withOutsider)

    expect(wrapper.find(`[data-testid="quantity-count-${RED.id}"]`).text()).toBe('1')
  })

  it('keeps its header and says "Set Frame to count beads." with no Frame', () => {
    const open = withFrameSheet(paintAt(project(), [{ row: 0, column: 0 }], RED.hex), undefined, { frame: frameIdIn(paintAt(project(), [{ row: 0, column: 0 }], RED.hex)) })
    const wrapper = mountQuantities(open)

    expect(wrapper.find('[data-testid="quantities-needs-frame"]').text()).toBe('Set Frame to count beads.')
    expect(wrapper.find('[data-testid="quantity-row"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Beads needed')
  })
})

describe('BeadQuantities on a Kaleidocycle (ticket 0876)', () => {
  const kaleidocycle = () => {
    const open = createProject({ technique: 'peyote', beadId: 'miyuki/delica/11-0', size: { width: 60, height: 60, unit: 'beads' } })
    const placed = placedStarter(open, starterById('kaleidocycle'), { sizes: { partSize: 9 } }, { row: 30, column: 30 }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error('expected a Kaleidocycle')
    return placed.project
  }

  it('says its counts are one face and gives the whole piece beside them, with what they cover behind an Info button', () => {
    const wrapper = mountQuantities(kaleidocycle())
    expect(wrapper.get('[data-testid="quantity-total"]').text()).toMatch(/^810 · /)
    const piece = wrapper.get('[data-testid="quantities-piece"]').text().replace(/\s/g, ' ')
    expect(piece).toMatch(/^These counts are one face of 4\. Whole piece: 3 612 · 15\/0: 120/)
    expect(piece).toContain('make a Frame for it.')
  })

  it('lists the whole piece\'s triangles and the beads that join them, each on its own line, the 15/0s as their own size (ticket 0877)', () => {
    const wrapper = mountQuantities(kaleidocycle())
    const lines = wrapper.findAll('[data-testid="quantities-piece-line"]').map((line) => line.findAll('span').map((part) => part.text()).join(' '))
    expect(lines).toEqual(['Triangles 3\u00a0240', 'Edge Beads 288', 'Hinge Beads 84', 'Triangle Tips · 15/0 72', 'Hinge Pins · 15/0 48'])
  })

  it('says nothing of faces on any other Frame', () => {
    expect(mountQuantities(paintAt(project(), [{ row: 0, column: 0 }], RED.hex)).find('[data-testid="quantities-piece"]').exists()).toBe(false)
  })
})

describe('BeadQuantities on a Star (ticket 0875)', () => {
  it('counts the whole star, front and back, and says so under the rows', () => {
    const open = createProject({ technique: 'peyote', beadId: 'miyuki/delica/11-0', size: { width: 60, height: 60, unit: 'beads' } })
    const placed = placedStarter(open, starterById('star'), { sizes: { partSize: 5 } }, { row: 30, column: 30 }, frameIdIn(open))
    if (placed.kind !== 'changed') throw new Error('expected a Star')
    const wrapper = mountQuantities(placed.project)
    expect(wrapper.get('[data-testid="quantity-total"]').text()).toMatch(/^245 · /)
    expect(wrapper.get('[data-testid="quantities-front-back"]').text()).toBe('These counts are the whole star, front and back.')
    expect(wrapper.find('[data-testid="quantities-piece"]').exists()).toBe(false)
  })

  it('says nothing of front and back on any other Frame', () => {
    expect(mountQuantities(paintAt(project(), [{ row: 0, column: 0 }], RED.hex)).find('[data-testid="quantities-front-back"]').exists()).toBe(false)
  })
})

describe('BeadQuantities names what to buy (ticket 0974)', () => {
  const added = addedColorId('#123456')
  const coded = () => paintAt({ ...project(), palette: [...defaultPaletteIds(), added], paletteCodes: tohoCodes({ '#123456': '49' }) }, [{ row: 0, column: 0 }], '#123456')

  it('names the Frame\'s Bead under the heading', () => {
    const wrapper = mountQuantities(paintAt(project(), [{ row: 0, column: 0 }], RED.hex))

    expect(wrapper.get('[data-testid="quantities-bead"]').text()).toBe('TOHO Cube 1.5mm')
  })

  it('names no Bead with no Frame', () => {
    const wrapper = mountQuantities(withFrameSheet(paintAt(project(), [{ row: 0, column: 0 }], RED.hex), undefined, { frame: frameIdIn(paintAt(project(), [{ row: 0, column: 0 }], RED.hex)) }))

    expect(wrapper.find('[data-testid="quantities-bead"]').exists()).toBe(false)
  })

  it('says under the rows that Palette colors are not bead codes, and why behind the header\'s Info button', () => {
    const wrapper = mountQuantities(paintAt(project(), [{ row: 0, column: 0 }], '#123456'))

    expect(wrapper.get('[data-testid="quantities-palette"]').text()).toBe('Palette colors, not bead codes')
    expect(wrapper.get('[data-testid="quantities-info"]').attributes('aria-label')).toBe('About these counts')
    expect(wrapper.get('[role="tooltip"]').text()).toContain("Colors without a code are the Palette's own")
  })

  it('says nothing of Palette colors when every color has its catalog code, and the Info button explains the weight only', () => {
    const wrapper = mountQuantities(coded())

    expect(wrapper.find('[data-testid="quantities-palette"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="quantities-info"]').attributes('aria-label')).toBe('How the weight is worked out')
    expect(wrapper.get('[role="tooltip"]').text()).not.toContain('Palette')
  })
})
