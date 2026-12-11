import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import type { PixelData } from '../../domain/imageConversion'
import type { ColorCatalog } from '../../domain/colorCatalog'
import { beadsOfLayer } from '../../domain/layerRecord'
import { paletteColors } from '../../domain/palette'
import type { Project } from '../../domain/project'
import { withReferenceImage, type ReferenceCrop, type ReferencePlace } from '../../domain/referenceImage'
import { en } from '../../i18n/en'
import { editHarness } from '../../testUtils/editHarness'
import { bareProject } from '../../testUtils/layerFields'
import { createColorReducer, type ColorReducer } from '../../services/colorReducer'
import { usePictureBarFlow } from './usePictureBarFlow'

// The color reduction itself, counted: on a photo it takes seconds, so when it runs is part of what is held (ticket 1160).
const reductions = vi.fn()
const countingReducer = (): ColorReducer => {
  const reducer = createColorReducer()
  return { ...reducer, reduce: (...args) => (reductions(), reducer.reduce(...args)) }
}

const RED = [255, 0, 0, 255]
const BLUE = [0, 0, 255, 255]
/** A 6 × 4 picture, its left half red and its right half blue. */
const halves: PixelData = { width: 6, height: 4, data: Array.from({ length: 24 }, (_pixel, at) => (at % 6 < 3 ? RED : BLUE)).flat() }
/** Over loom's 20 grid px beads, the picture at 120 × 80 covers columns 0 to 5 and rows 0 to 3. */
const place: ReferencePlace = { x: 60, y: 40, width: 120, angle: 0 }
const picture = { name: 'rose.png', type: 'image/png', width: 6, height: 4, bytes: 10 }

function setup(start: Project = bareProject({ technique: 'loom', beads: { 0: { 0: '#00ff00' } } })) {
  const harness = editHarness(withReferenceImage(start, { picture, place, opacity: 50, shown: true }))
  const at = ref(place)
  const cropped = ref<ReferenceCrop>()
  const blob = new Blob(['picture'])
  const deps = {
    currentProject: harness.currentProject,
    edit: harness.edit,
    onUndo: harness.history.onUndo,
    place: () => at.value,
    crop: () => cropped.value,
    picture: () => blob,
    decodePixels: vi.fn(async () => halves),
    loadCatalog: vi.fn(),
    setShown: vi.fn((shown: boolean) => harness.replaceProject(withReferenceImage(harness.project, { ...harness.project.referenceImage!, shown }))),
    setFrameAround: vi.fn(),
    openAllSettings: vi.fn(),
    setPlace: vi.fn(),
    showToast: vi.fn(),
    announce: vi.fn(),
    messages: () => en,
    locale: () => 'en' as const,
    reducer: countingReducer(),
  }
  const flow = usePictureBarFlow(deps)
  return { harness, deps, flow, at, cropped }
}

describe('usePictureBarFlow (ReferenceImage card, ticket 0883)', () => {
  it('sizes the picture by the Canvas positions it covers, and follows a corner drag', () => {
    const { flow, at } = setup()
    expect(flow.box.value).toEqual({ row: 0, column: 0, rows: 4, columns: 6 })
    expect(flow.size.value?.grid).toBe('6×4')
    at.value = { x: 40, y: 40, width: 80, angle: 0 }
    expect(flow.size.value?.grid).toBe('4×2')
  })

  it('sizes only the part that shows, and follows a crop drag (ticket 1340)', () => {
    const { flow, cropped } = setup()
    // The right half of the 6 × 4 beads.
    cropped.value = { left: 0.5, top: 0, width: 0.5, height: 1 }
    expect(flow.box.value).toEqual({ row: 0, column: 3, rows: 4, columns: 3 })
    expect(flow.size.value?.grid).toBe('3×4')
    expect(flow.frameBox.value).toMatchObject({ rows: 4, columns: 3 })
  })

  it('makes beads only from the saved crop, and holds the preview while it is dragged (ticket 1340)', async () => {
    const { harness, flow, cropped } = setup()
    const kept = { left: 0.25, top: 0, width: 0.75, height: 1 }
    harness.replaceProject(withReferenceImage(harness.project, { ...harness.project.referenceImage!, crop: kept }))
    cropped.value = kept
    flow.open()
    await flushPromises()
    // Five of the six columns, and none of the cropped-away first.
    expect(flow.conversion.value?.changes).toHaveLength(20)
    expect(flow.conversion.value?.changes.some((change) => change.column === 0)).toBe(false)
    cropped.value = { left: 0.25, top: 0, width: 0.5, height: 0.5 }
    expect(flow.previewProject.value).toBeUndefined()
    expect(flow.size.value?.grid).toBe('3×2')
  })

  it('sets the Frame round the positions the picture covers', () => {
    const { flow, deps } = setup()
    flow.frameAround()
    expect(deps.setFrameAround).toHaveBeenCalledWith({ row: 0, column: 0, rows: 4, columns: 6 })
  })

  it('opens Convert to beads on the picture\'s own colors and 12 colors (tickets 0969, 1339)', async () => {
    const { flow, deps } = setup()
    flow.open()
    await flushPromises()
    expect(flow.source.value).toBe('exact')
    expect(deps.loadCatalog).not.toHaveBeenCalled()
    expect(flow.colors.value).toBe(2)
  })

  it('opens on 12 colors for a picture with more', async () => {
    const { flow, deps } = setup()
    deps.decodePixels.mockResolvedValue({ width: 6, height: 4, data: Array.from({ length: 24 }, (_pixel, at) => [at * 10, 0, 255 - at * 10, 255]).flat() })
    flow.open()
    await flushPromises()
    expect(flow.colorsMax.value).toBe(24)
    expect(flow.colors.value).toBe(12)
  })

  it('opens on the picture\'s own colors at every opening, and keeps the color count chosen (ticket 1339)', async () => {
    const { flow } = setup()
    flow.open()
    await flushPromises()
    flow.setSource('miyuki-delica')
    flow.setColors(1)
    flow.close()
    flow.open()
    expect(flow.source.value).toBe('exact')
    expect(flow.colors.value).toBe(1)
  })

  it('converts to the codes of any catalog, whatever the Bead, and adds its section to the Palette with the codes (ticket 1339)', async () => {
    const code = (name: string, hex: string, family: string) => ({ code: name, family: [family], finish: 'opaque' as const, wording: 'Opaque', sizes: ['11/0'], hex })
    const toho: ColorCatalog = { id: 'toho', codes: [code('45', '#ff1010', 'Red'), code('46', '#1010ff', 'Blue')] }
    const { flow, harness, deps } = setup()
    deps.loadCatalog.mockResolvedValue(toho)
    flow.open()
    flow.setSource('toho')
    await flushPromises()
    expect(deps.loadCatalog).toHaveBeenCalledWith('toho')
    expect(flow.sourceSize.value).toBe('11/0')
    flow.convert()
    expect(beadsOfLayer(harness.project, 'canvas')[3]).toMatchObject({ 0: '#ff1010', 3: '#1010ff' })
    expect(harness.project.paletteCodes).toMatchObject({ '#ff1010': { catalog: 'toho', code: '45' }, '#1010ff': { catalog: 'toho', code: '46' } })
    expect(paletteColors(harness.project.palette, harness.project.paletteCodes).filter((color) => color.catalog === 'toho').map((color) => color.code)).toEqual(['45', '46'])
  })

  it('previews Exact\'s beads without changing the Project', async () => {
    const { flow, harness } = setup()
    flow.open()
    flow.setSource('exact')
    await flushPromises()
    expect(flow.colors.value).toBe(2)
    expect(flow.conversion.value?.changes).toHaveLength(24)
    expect(flow.replacedLabel.value).toBe('Replaces 1 bead already there.')
    expect(flow.convertLabel.value).toBe('Convert 24 beads')
    expect(beadsOfLayer(flow.previewProject.value!, 'canvas')[0]).toMatchObject({ 0: '#ff0000', 5: '#0000ff' })
    expect(beadsOfLayer(harness.project, 'canvas')).toEqual({ 0: { 0: '#00ff00' } })
  })

  it('converts as one Undo step, hides the picture, and the toast\'s Undo takes the beads back and shows it again', async () => {
    const { flow, harness, deps } = setup()
    flow.open()
    flow.setSource('exact')
    await flushPromises()
    flow.convert()
    expect(beadsOfLayer(harness.project, 'canvas')[3]).toMatchObject({ 0: '#ff0000', 2: '#ff0000', 3: '#0000ff' })
    expect(harness.project.referenceImage?.shown).toBe(false)
    expect(flow.converting.value).toBe(false)
    expect(deps.showToast).toHaveBeenCalledWith(
      'convert-to-beads',
      '24 beads made from the picture, 2 colors. The picture is hidden: show it from the Canvas strip.',
      'success',
      expect.objectContaining({ label: 'Undo' }),
    )
    const undo = deps.showToast.mock.calls[0]![3] as { run: () => void }
    undo.run()
    expect(beadsOfLayer(harness.project, 'canvas')).toEqual({ 0: { 0: '#00ff00' } })
    expect(harness.project.referenceImage?.shown).toBe(true)
    expect(harness.history.canUndo.value).toBe(false)
  })

  it('reduces to the Colors count', async () => {
    const { flow, harness } = setup()
    flow.open()
    await flushPromises()
    flow.setColors(1)
    flow.convert()
    expect(new Set(Object.values(beadsOfLayer(harness.project, 'canvas')[1]!)).size).toBe(1)
  })

  it('is off for a picture under 4 positions a side, and over 300', () => {
    const { flow, at } = setup()
    at.value = { x: 30, y: 30, width: 60, angle: 0 }
    expect(flow.convertOff.value).toBe('too-small')
    flow.open()
    expect(flow.converting.value).toBe(false)
    at.value = { x: 4000, y: 4000, width: 6200, angle: 0 }
    expect(flow.convertOff.value).toBe('too-big')
  })

  it('counts the picture\'s colors without reducing them (ticket 1160)', async () => {
    const { flow, deps } = setup()
    deps.decodePixels.mockResolvedValue({ width: 6, height: 4, data: Array.from({ length: 24 }, (_pixel, at) => [at * 10, 0, 255 - at * 10, 255]).flat() })
    flow.open()
    await flushPromises()
    reductions.mockClear()
    expect(flow.colorsMax.value).toBe(24)
    expect(reductions).not.toHaveBeenCalled()
    // The colors were reduced when the picture was read; counting and reading them reduces nothing again.
    expect(flow.conversion.value?.colorsFound).toBe(24)
    expect(reductions).not.toHaveBeenCalled()
  })

  it('makes the beads where the picture rests, not at every move of a drag (ticket 1160)', async () => {
    const { flow, harness, at } = setup()
    flow.open()
    flow.setSource('exact')
    await flushPromises()
    const rested = flow.conversion.value
    expect(rested?.changes).toHaveLength(24)
    expect(flow.previewProject.value).toBeDefined()
    reductions.mockClear()
    // A corner dragged: the size follows, the picture shows as itself, and the popover keeps the beads it had.
    for (const width of [130, 150, 160]) {
      at.value = { x: width / 2, y: width / 3, width, angle: 0 }
      expect(flow.previewProject.value).toBeUndefined()
      expect(flow.conversion.value).toBe(rested)
      expect(flow.colorsMax.value).toBe(2)
    }
    expect(flow.size.value?.grid).toBe('8×5')
    expect(reductions).not.toHaveBeenCalled()
    // Let go: saved where the drag left it, and its beads are made again.
    harness.replaceProject(withReferenceImage(harness.project, { ...harness.project.referenceImage!, place: at.value }))
    expect(flow.conversion.value?.changes).toHaveLength(40)
    expect(flow.previewProject.value).toBeDefined()
    expect(reductions).toHaveBeenCalledTimes(1)
  })

  it('reads no beads from a picture too big to convert (ticket 1160)', async () => {
    const { flow, harness, at } = setup()
    flow.open()
    await flushPromises()
    expect(flow.conversion.value).toBeDefined()
    // 400 × 267 positions: over the 300 a side Convert to beads takes.
    at.value = { x: 4000, y: 2667, width: 8000, angle: 0 }
    harness.replaceProject(withReferenceImage(harness.project, { ...harness.project.referenceImage!, place: at.value }))
    expect(flow.convertOff.value).toBe('too-big')
    reductions.mockClear()
    expect(flow.conversion.value).toBeUndefined()
    expect(flow.colorsMax.value).toBe(1)
    expect(reductions).not.toHaveBeenCalled()
  })

  it('hands All settings the picture, its size, the match and the color count, and folds the popover away', async () => {
    const { flow, deps } = setup()
    flow.open()
    await flushPromises()
    flow.allSettings()
    expect(deps.openAllSettings).toHaveBeenCalledWith(expect.objectContaining({ lie: { left: 0, top: 0, across: 6 }, source: 'exact', colors: 2 }))
    expect(flow.converting.value).toBe(false)
  })

  it('lays Convert image\'s Add to Canvas beads where the picture lay, as one Undo step with the same toast', () => {
    const { flow, harness, deps } = setup()
    const red = { color: '#ff0000' }
    const none = { color: null }
    flow.addGrid([[red, none], [red, red]], { corner: { row: 5, column: 7 }, across: 2 }, { picture: new Blob(), name: 'rose.png', lie: { left: 7, top: 5, across: 2 }, source: 'exact', colors: 1 }, {})
    expect(deps.setPlace).not.toHaveBeenCalled()
    expect(beadsOfLayer(harness.project, 'canvas')).toEqual({ 0: { 0: '#00ff00' }, 5: { 7: '#ff0000' }, 6: { 7: '#ff0000', 8: '#ff0000' } })
    expect(deps.showToast).toHaveBeenCalledWith('convert-to-beads', '3 beads made from the picture, 1 color. The picture is hidden: show it from the Canvas strip.', 'success', expect.anything())
    harness.history.onUndo()
    expect(beadsOfLayer(harness.project, 'canvas')).toEqual({ 0: { 0: '#00ff00' } })
  })

  it('resizes the picture about its top-left corner when Add to Canvas lays it at another Width (ticket 1354)', () => {
    const { flow, deps, harness } = setup()
    const before = harness.project.referenceImage!.place
    flow.addGrid([[{ color: '#ff0000' }]], { corner: { row: 0, column: 0 }, across: 12 }, { picture: new Blob(), name: 'rose.png', lie: { left: 0, top: 0, across: 6 }, source: 'exact', colors: 1 }, {})
    const placed = vi.mocked(deps.setPlace).mock.calls[0]![0]
    expect(placed.width).toBe(before.width * 2)
    expect(placed.x - placed.width / 2).toBeCloseTo(before.x - before.width / 2)
  })

  it('folds away when the picture is hidden', async () => {
    const { flow, harness } = setup()
    flow.open()
    harness.replaceProject(withReferenceImage(harness.project, { ...harness.project.referenceImage!, shown: false }))
    await flushPromises()
    expect(flow.converting.value).toBe(false)
  })

  it('sets the Frame from a row where one may start, on a Technique whose rows alternate', () => {
    const { flow, deps, at } = setup(bareProject({ technique: 'brick' }))
    at.value = { x: 60, y: 60, width: 120, angle: 0 }
    const box = flow.box.value!
    flow.frameAround()
    const set = deps.setFrameAround.mock.calls[0]![0]
    expect(set.row % 2).toBe(0)
    expect(set.row + set.rows).toBe(box.row + box.rows)
  })
})
