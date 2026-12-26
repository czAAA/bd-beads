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
import { en } from '../../i18n/en'
import { printText } from '../../rendering/printText'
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

/** A color's row in words: its letter, name, code, beads and grams. */
const rowOf = (wrapper: ReturnType<typeof mountQuantities>, hex: string) => {
  const row = wrapper.get(`[data-hex="${hex}"]`)
  const text = (part: string) => (row.find(`[data-testid="beads-row-${part}"]`).exists() ? row.get(`[data-testid="beads-row-${part}"]`).text() : '')
  return [row.get('.row-swatches__swatch').text(), text('name'), text('code'), text('count'), text('grams')]
}

describe('BeadQuantities', () => {
  it('shows a color as a row: its Swatch letter, name, code, beads and grams, with Replace (ticket 1505)', () => {
    const painted = paintAt(project(), [{ row: 0, column: 0 }], RED.hex)
    const wrapper = mountQuantities({ ...painted, paletteLetters: { [RED.hex]: 'C' } })

    expect(rowOf(wrapper, RED.hex)).toEqual(['C', 'Red', RED.code, '1', '0.1 g'])
    expect(wrapper.find(`[data-hex="${RED.hex}"] [data-testid="color-used-replace"]`).exists()).toBe(true)
  })

  it('says what the PDF says: the same colors in the same order, their names, codes, beads and grams, and the total (ticket 1505)', () => {
    const added = addedColorId('#123456')
    const catalog: ColorCatalog = { id: 'toho', codes: [{ code: '49', family: ['Black'], finish: 'opaque', wording: 'Opaque', sizes: ['1.5mm'] }] }
    const base: Project = { ...project(), palette: [...project().palette, added, addedColorId('#abcdef')], paletteCodes: { ...project().paletteCodes, ...tohoCodes({ '#123456': '49' }) } }
    const cells = (row: number, count: number) => Array.from({ length: count }, (_, column) => ({ row, column }))
    const painted = [RED.hex, '#123456', '#abcdef', BLUE.hex].reduce<Project>((all, hex, row) => paintAt(all, cells(row, 7 - row), hex), base)
    const beadColors = { catalog: ref(catalog), load: vi.fn() } as unknown as BeadColors
    const wrapper = mount(defineComponent({ setup() { provideBeadColors(beadColors); return () => h(BeadQuantities, { project: painted }) } }))
    const text = (from: ReturnType<typeof wrapper.get>, id: string) => (from.find(`[data-testid="${id}"]`).exists() ? from.get(`[data-testid="${id}"]`).text() : '')
    const rows = wrapper.findAll('[data-testid="beads-row"]').map((row) => ['name', 'code', 'count', 'grams'].map((part) => text(row, `beads-row-${part}`)))

    const printed = printText(painted, en, 'en', new Date(0), {}, frameIdIn(painted), [catalog])
    expect(rows).toEqual(printed.colors.map(({ hex, nameAlone, code, beads, grams }) => [nameAlone ?? hex.toUpperCase(), code ?? '', beads, grams]))
    const { columnColor, columnCode, columnBeads, columnGrams } = en.print
    expect(wrapper.get('[data-testid="beads-table-head"]').findAll('span').map((word) => word.text())).toEqual([columnColor, columnCode, columnBeads, columnGrams])
    expect(text(wrapper.get('[data-testid="beads-table"]'), 'beads-table-total')).toContain(`${en.print.total} · ${printed.colorsCount}`)
    expect(text(wrapper.get('[data-testid="beads-table"]'), 'beads-table-sums')).toBe(`${printed.totalBeads} · ≈ ${printed.totalGrams}`)
  })

  it('reports how many beads each painted color needs', () => {
    const withTwoColors = paintAt(paintAt(project(), [{ row: 0, column: 0 }], RED.hex), [{ row: 0, column: 1 }], BLUE.hex)
    const wrapper = mountQuantities(withTwoColors)

    expect(rowOf(wrapper, RED.hex)[3]).toBe('1')
    expect(rowOf(wrapper, BLUE.hex)[3]).toBe('1')
  })

  it('lists only colors painted at least once, most-needed first', () => {
    const wrapper = mountQuantities(project())

    expect(wrapper.findAll('[data-testid="beads-row"]')).toHaveLength(0)
  })

  it('reports a color painted from outside the Palette, with its swatch and count', () => {
    // Only reachable from an imported file: the app's own painting is Palette-only.
    const wrapper = mountQuantities(paintAt(project(), [{ row: 0, column: 0 }], '#123456'))

    expect(rowOf(wrapper, '#123456')[3]).toBe('1')
  })

  describe('names a color as the PDF does (tickets 0760, 1505)', () => {
    const catalog: ColorCatalog = { id: 'toho', codes: [{ code: '49', family: ['Black'], finish: 'opaque', wording: 'Opaque', sizes: ['1.5mm'] }] }
    const added = addedColorId('#123456')
    const coded = (codes?: Record<string, string>) => paintAt({ ...project(), palette: [...defaultPaletteIds(), added], ...(codes ? { paletteCodes: tohoCodes(codes) } : {}) }, [{ row: 0, column: 0 }], '#123456')

    const mountWith = (project: Project, beadColors?: BeadColors) =>
      mount(defineComponent({ setup() { if (beadColors) provideBeadColors(beadColors); return () => h(BeadQuantities, { project }) } }))

    it('shows a catalog color as its name and its code, and loads the catalog it needs', () => {
      const beadColors = { catalog: ref(catalog), load: vi.fn() } as unknown as BeadColors
      const wrapper = mountWith(coded({ '#123456': '49' }), beadColors)

      expect(rowOf(wrapper, '#123456').slice(1, 3)).toEqual(['Opaque Black', '49'])
      expect(wrapper.get('.beads-row__name [role="tooltip"]').text()).toBe('#123456')
      expect(beadColors.load).toHaveBeenCalled()
    })

    it('shows the hex beside the code until the catalog has loaded', () => {
      const wrapper = mountWith(coded({ '#123456': '49' }), { catalog: ref(undefined), load: vi.fn() } as unknown as BeadColors)

      expect(rowOf(wrapper, '#123456').slice(1, 3)).toEqual(['#123456', '49'])
    })

    it('shows a Custom color as its hex, with no code column', () => {
      const wrapper = mountWith(coded())

      expect(rowOf(wrapper, '#123456').slice(1, 3)).toEqual(['#123456', ''])
      expect(wrapper.get('[data-testid="beads-table-head"]').text()).not.toContain('Code')
    })
  })

  it('shows no bead pickers', () => {
    const wrapper = mountQuantities(paintAt(project(), [{ row: 0, column: 0 }], RED.hex))

    expect(wrapper.find('select').exists()).toBe(false)
  })

  it('shows the "open a Project" message with no Project open', () => {
    const wrapper = mountQuantities(undefined)

    expect(wrapper.find('[data-testid="quantities-no-project"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="beads-row"]').exists()).toBe(false)
  })

  it('shows a "nothing painted yet" message for an unpainted Project', () => {
    const wrapper = mountQuantities(project())

    expect(wrapper.find('[data-testid="quantities-empty"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="quantities-no-project"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="beads-row"]').exists()).toBe(false)
  })
})

describe('BeadQuantities estimated weight (ticket 155)', () => {
  const sums = (wrapper: ReturnType<typeof mountQuantities>) => wrapper.get('[data-testid="beads-table-sums"]').text()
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

    expect(rowOf(wrapper, red.hex).slice(3)).toEqual(['100', weight])
    expect(sums(wrapper)).toBe(`100 beads · ≈ ${weight}`)
  })

  it('shows the weight per color and a total across colors', () => {
    const two = paintAt(wide('toho-cube-1.5mm', 100), cells(50).map((cell) => ({ ...cell, row: 1 })), BLUE.hex)
    const wrapper = mountQuantities(two)

    expect(rowOf(wrapper, RED.hex).slice(3)).toEqual(['100', '1.1 g'])
    expect(rowOf(wrapper, BLUE.hex).slice(3)).toEqual(['50', '0.6 g'])
    expect(sums(wrapper)).toBe('150 beads · ≈ 1.7 g')
  })

  it('gives the total in its last row while open, and in the header once folded (ticket 1505)', async () => {
    const wrapper = mountQuantities(wide('toho-cube-1.5mm', 100))
    const header = wrapper.get('[data-testid="bead-quantities"] button[aria-expanded]')

    expect(wrapper.get('[data-testid="beads-table-total"]').text()).toContain('Total · 1 color')
    expect(wrapper.find('[data-testid="quantity-total"]').exists()).toBe(false)
    await header.trigger('click')
    expect(wrapper.find('[data-testid="beads-table"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="quantity-total"]').text()).toBe('100 · ≈ 1.1 g')
    await header.trigger('click')
  })

  it('writes the total with the Russian decimal comma too', () => {
    localStorage.setItem('openbeads:locale', 'ru')
    const wrapper = mountQuantities(wide('toho-cube-1.5mm', 100))

    expect(sums(wrapper)).toMatch(/≈ 1,1 г$/)
  })

  it('hides the weights, not shows zeros, when the Project\'s Bead has no weight', () => {
    // A Bead nobody knows has the twelve generic colors, red among them.
    const unknown = { ...withLayers(wide('toho-cube-1.5mm', 10, '#e63746'), { beadId: 'a-bead-this-device-never-had', bead: undefined }), palette: defaultPaletteIds() }
    const wrapper = mountQuantities(unknown)

    expect(rowOf(wrapper, '#e63746')[3]).toBe('10')
    expect(sums(wrapper)).toBe('10 beads')
    expect(wrapper.find('[data-testid="beads-row-grams"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="beads-table-total"]').text()).not.toContain('per bead')
  })

  it('shows no weight for a Project with no colors painted', () => {
    const wrapper = mountQuantities(project())

    expect(wrapper.find('[data-testid="beads-table-info"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="beads-table"]').exists()).toBe(false)
  })

  it('explains the estimate behind the Total\'s Info button, with the Bead\'s average weight and no advice (ticket 0852)', () => {
    // A color with no code, so the Info button also says why (a default color has its code, ticket 1070).
    const wrapper = mountQuantities(wide('toho-round-11-0', 10, '#123456'))
    const info = wrapper.get('[data-testid="beads-table-total"] [data-testid="beads-table-info"]')

    expect(info.attributes('aria-label')).toBe('About these counts')
    expect(wrapper.get('[data-testid="beads-table-total"] [role="tooltip"]').text()).toContain(
      "An estimate, not an exact weight. It is bead count × about 0.0095 g per bead. The average is from the maker's beads per kilogram, or from seller listings where the maker gives none. Real beads vary by color and finish.",
    )
    expect(wrapper.find('.app-note').exists()).toBe(false)
  })

  it('writes the average with the language\'s decimal sign (ticket 0852)', () => {
    localStorage.setItem('openbeads:locale', 'ru')
    const wrapper = mountQuantities(wide('toho-cube-1.5mm', 10))

    expect(wrapper.get('[data-testid="beads-table-total"] [role="tooltip"]').text()).toContain('около 0,0108 г')
  })

  it('lists every color, with no "Show all colors" (ticket 1505)', () => {
    const hexes = [RED.hex, BLUE.hex, '#22aa55', '#f5c518', '#8e44ad', '#ff8800', '#00bcd4']
    const seven = hexes.reduce((painted, hex, column) => paintAt(painted, [{ row: 0, column }], hex), project())
    const wrapper = mountQuantities(seven)

    expect(wrapper.findAll('[data-testid="beads-row"]')).toHaveLength(7)
    expect(wrapper.get('[data-testid="beads-table-total"]').text()).toContain('Total · 7 colors')
  })
})

describe('BeadQuantities and the Frame (ticket 233)', () => {
  it('counts the Frame only, leaving out beads that lie outside it', () => {
    const framed = paintAt(project(), [{ row: 0, column: 0 }], RED.hex)
    const withOutsider = withLayers(framed, { beads: { ...beadsOfLayer(framed, 'canvas'), 40: { 40: RED.hex } } })
    const wrapper = mountQuantities(withOutsider)

    expect(rowOf(wrapper, RED.hex)[3]).toBe('1')
  })

  it('keeps its header and says "Set Frame to count beads." with no Frame', () => {
    const open = withFrameSheet(paintAt(project(), [{ row: 0, column: 0 }], RED.hex), undefined, { frame: frameIdIn(paintAt(project(), [{ row: 0, column: 0 }], RED.hex)) })
    const wrapper = mountQuantities(open)

    expect(wrapper.find('[data-testid="quantities-needs-frame"]').text()).toBe('Set Frame to count beads.')
    expect(wrapper.find('[data-testid="beads-row"]').exists()).toBe(false)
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
    expect(wrapper.get('[data-testid=\"beads-table-sums\"]').text()).toMatch(/^810 beads · /)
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
    expect(wrapper.get('[data-testid=\"beads-table-sums\"]').text()).toMatch(/^245 beads · /)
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

  it('says under the rows that Palette colors are not bead codes, and why behind the Total\'s Info button', () => {
    const wrapper = mountQuantities(paintAt(project(), [{ row: 0, column: 0 }], '#123456'))

    expect(wrapper.get('[data-testid="quantities-palette"]').text()).toBe('Palette colors, not bead codes')
    expect(wrapper.get('[data-testid="beads-table-info"]').attributes('aria-label')).toBe('About these counts')
    expect(wrapper.get('[data-testid="beads-table-total"] [role="tooltip"]').text()).toContain("Colors without a code are the Palette's own")
  })

  it('says nothing of Palette colors when every color has its catalog code, and the Info button explains the weight only', () => {
    const wrapper = mountQuantities(coded())

    expect(wrapper.find('[data-testid="quantities-palette"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="beads-table-info"]').attributes('aria-label')).toBe('How the weight is worked out')
    expect(wrapper.get('[data-testid="beads-table-total"] [role="tooltip"]').text()).not.toContain('Palette')
  })
})
