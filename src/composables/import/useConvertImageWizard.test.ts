import { describe, expect, it } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { flushPromises } from '@vue/test-utils'
import type { ColorCatalog, Finish } from '../../domain/colorCatalog'
import { BACKGROUND_TOLERANCE } from '../../domain/convertBackground'
import { frameOf } from '../../domain/layerRecord'
import type { PixelData } from '../../domain/imageConversion'
import { frameGrid } from '../../testUtils/frameGrid'
import { photoPictureSized, pixelArtPicture } from '../../testUtils/samplerPictures'
import { useConvertImageWizard } from './useConvertImageWizard'
import type { ConvertStep } from './useConvertSteps'

/** A flat picture of this size, enough for the size arithmetic. */
function flat(width: number, height: number): PixelData {
  return { width, height, data: new Uint8ClampedArray(width * height * 4).fill(200) }
}

/** A picture of three colors in bands: red on the left third, blue in the middle, yellow on the right. */
function bands(width: number, height: number): PixelData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const band = Math.floor((x * 3) / width)
      data.set(band === 0 ? [230, 55, 70, 255] : band === 1 ? [47, 111, 219, 255] : [250, 220, 60, 255], (y * width + x) * 4)
    }
  }
  return { width, height, data }
}

async function setup(picture: PixelData, beadId = 'toho/cube/1.5mm', step: ConvertStep = 'background') {
  const scope = effectScope()
  const wizard = scope.run(() =>
    useConvertImageWizard({
      start: { technique: 'loom', beadId, name: '', makerName: '' },
      decodeImage: async () => picture,
      loadCatalog: () => Promise.reject(new Error('no catalog')),
    }),
  )!
  await wizard.setFile(new File(['x'], 'art.png', { type: 'image/png' }))
  wizard.goToStep(step)
  await nextTick()
  return wizard
}

describe('useConvertImageWizard the grid (tickets 0747, 1354)', () => {
  it('starts on the whole picture at a small piece, the whole-block Width nearest 60 (ticket 0863)', async () => {
    const wizard = await setup(flat(240, 160))
    expect(wizard.gridWidth.value).toBe(4)
    expect(wizard.dimensions.value).toEqual({ columns: 60, rows: 40 })
  })

  it('links Width and Grid width, the rows following the Bead’s shape', async () => {
    const delica = await setup(flat(200, 100), 'miyuki/delica/11-0')
    delica.setWidth(40)
    expect([delica.gridWidth.value, delica.dimensions.value]).toEqual([5, { columns: 40, rows: 16 }])
    delica.setGridWidth(4)
    expect(delica.dimensions.value).toEqual({ columns: 50, rows: 20 })
  })

  it('turns the grid: the bead’s sides swap, the Grid width stays its width, and the Project’s Frame lies a quarter turned', async () => {
    const wizard = await setup(bands(160, 130), 'miyuki/delica/11-0')
    wizard.turnGrid()
    wizard.setGridWidth(16)
    expect(wizard.grid.value.cell).toEqual({ width: 16, height: 13 })
    expect(wizard.dimensions.value).toEqual({ columns: 10, rows: 10 })
    wizard.goToStep('colorByColor')
    expect(frameOf(wizard.createProject()!)).toMatchObject({ columns: 10, rows: 10, quarterTurns: 1 })
  })

  it('reads a turned grid’s beads where they lie on the picture', async () => {
    // Red on the left, blue in the middle, yellow on the right: turned a quarter, a Frame row runs down the picture.
    const wizard = await setup(bands(90, 60))
    wizard.setSource('exact')
    wizard.setWidth(9)
    wizard.turnGrid()
    wizard.goToStep('colorByColor')
    const rows = wizard.canvasGrid().map((row) => [...new Set(row.map((cell) => cell.color))])
    expect(rows[0]).toEqual(['#fadc3c'])
    expect(rows.at(-1)).toEqual(['#e63746'])
  })

  it('converts nothing before step 4, and nothing again where only a step changed (ticket 1354)', async () => {
    const wizard = await setup(flat(240, 160))
    wizard.goToStep('grid')
    const before = wizard.previewGrid.value
    wizard.setWidth(30)
    expect(wizard.previewGrid.value).toBe(before)
    wizard.goToStep('background')
    const beads = wizard.previewGrid.value
    expect(wizard.previewGrid.value).toEqual({ columns: 30, rows: 20 })
    wizard.goToStep('grid')
    wizard.goToStep('colors')
    expect(wizard.previewGrid.value).toBe(beads)
  })

  it('keeps a chosen Grid width through a new crop, and starts a new picture afresh (ticket 1354)', async () => {
    const wizard = await setup(flat(240, 160))
    wizard.setGridWidth(6)
    wizard.goToStep('crop')
    wizard.beginCrop()
    wizard.pullCrop('right', -120, 0)
    wizard.endCrop()
    wizard.goToStep('grid')
    expect([wizard.gridWidth.value, wizard.dimensions.value.columns]).toEqual([6, 20])
    await wizard.setFile(new File(['x'], 'art.png', { type: 'image/png' }))
    expect(wizard.gridWidth.value).toBe(4)
  })

  it('follows the Canvas grid from a reference image, the picture resized about its top-left corner (ticket 1354)', async () => {
    const wizard = await setup(flat(120, 80))
    wizard.setLie({ left: 3.2, top: 2, across: 30 })
    expect([wizard.dimensions.value, wizard.canvasCorner(), wizard.wholeGrid.value]).toEqual([{ columns: 30, rows: 20 }, { row: 2, column: 3 }, true])
    wizard.setWidth(60)
    expect([wizard.canvasCorner(), wizard.canvasScale()]).toEqual([{ row: 2, column: 3 }, 2])
  })

  it('keeps a reference image’s bead size through a turn, and lays a replaced picture where the first lay (ticket 1354)', async () => {
    const wizard = await setup(flat(120, 80))
    wizard.setLie({ left: 3, top: 2, across: 30 })
    wizard.turn()
    expect([wizard.gridWidth.value, wizard.dimensions.value, wizard.canvasScale()]).toEqual([4, { columns: 20, rows: 30 }, 1])
    await wizard.setFile(new File(['x'], 'art.png', { type: 'image/png' }))
    expect([wizard.onCanvasGrid.value, wizard.wholeGrid.value, wizard.canvasCorner(), wizard.canvasScale()]).toEqual([true, true, { row: 2, column: 3 }, 1])
  })
})

describe('useConvertImageWizard Width in beads on a staggered grid (ticket 1384)', () => {
  /** A picture 365 px wide, cropped tight to 36 staggered beads of 10 px: 36 + ½ beads wide. */
  async function staggered(technique: 'loom' | 'peyote' | 'brick', settings: Record<string, number> = {}, turned = false) {
    const wizard = await setup(flat(365, 120))
    wizard.technique.value = technique
    for (const [id, value] of Object.entries(settings)) wizard.setSetting(id, value)
    if (turned) wizard.turnGrid()
    return wizard
  }

  it.each([
    ['brick stitch', 'brick', {}, false],
    ['brick stitch, Drop 2', 'brick', { brickDrop: 2 }, false],
    ['peyote turned 90°', 'peyote', {}, true],
  ] as const)('fits a picture cropped tight to N beads of %s to its right edge, every row', async (_name, technique, settings, turned) => {
    const wizard = await staggered(technique, settings, turned)
    wizard.setWidth(36)
    // 36 + ½ beads of 10 px, from the part's left edge: the shifted rows' last bead ends on the picture's right edge.
    expect([wizard.gridWidth.value, wizard.dimensions.value.columns]).toEqual([10, 36])
  })

  it.each([
    ['loom', 'loom', false],
    ['peyote', 'peyote', false],
    ['brick stitch turned 90°', 'brick', true],
  ] as const)('keeps the part’s width over N on %s, whose stagger runs down or nowhere', async (_name, technique, turned) => {
    const wizard = await staggered(technique, {}, turned)
    wizard.setWidth(73)
    expect([wizard.gridWidth.value, wizard.dimensions.value.columns]).toEqual([5, 73])
  })

  it.each([4, 5, 6])('shows the Width in beads set back with a bead placed at %i px, a little either side of the picture’s own', async (x) => {
    const wizard = await staggered('brick')
    wizard.placeBead({ x, y: 30 })
    wizard.setWidth(36)
    expect(wizard.dimensions.value.columns).toBe(36)
    wizard.setWidth(35)
    expect(wizard.dimensions.value.columns).toBe(35)
  })

  it.each([false, true])('ends the Width in beads Stepper where the grid ends, 1280 beads across reached (Free grid height %s)', async (free) => {
    const wizard = await staggered('brick')
    wizard.setFreeHeight(free)
    const { min, max } = wizard.widthBeadsRange.value
    expect(max).toBe(1280)
    wizard.setWidth(max)
    expect(wizard.dimensions.value.columns).toBe(max)
    wizard.setWidth(min)
    expect(wizard.dimensions.value.columns).toBe(min)
    wizard.setWidth(min - 1)
    expect(wizard.dimensions.value.columns).toBe(min)
  })

  it('sets the Width in beads from a width in cm by the same rule, the cm shown leaving the half bead out (ticket 1354)', async () => {
    const wizard = await staggered('brick')
    wizard.setWidthCm(wizard.widthCmOf(36))
    expect([wizard.gridWidth.value, wizard.dimensions.value.columns, wizard.sizeCm.value.width]).toEqual([10, 36, wizard.widthCmOf(36)])
  })

  it('sets only the Grid width with Free grid height on, by the same rule', async () => {
    const wizard = await staggered('brick')
    wizard.setFreeHeight(true)
    wizard.setGridHeight(7)
    wizard.setWidth(36)
    expect([wizard.gridWidth.value, wizard.gridHeight.value, wizard.dimensions.value.columns]).toEqual([10, 7, 36])
  })
})

describe('useConvertImageWizard Free grid height (ticket 1380)', () => {
  const centre = ({ oneBead }: { oneBead: { x: number; y: number; width: number; height: number } }) => ({ x: oneBead.x + oneBead.width / 2, y: oneBead.y + oneBead.height / 2 })

  it('starts off, the Grid height following the Bead, and off again for a new picture', async () => {
    const wizard = await setup(flat(200, 100), 'miyuki/delica/11-0')
    wizard.setWidth(40)
    expect(wizard.freeHeight.value).toBe(false)
    expect(wizard.gridHeight.value).toBeCloseTo((5 * 1.6) / 1.3)
    wizard.setFreeHeight(true)
    await wizard.setFile(new File(['x'], 'art.png', { type: 'image/png' }))
    expect(wizard.freeHeight.value).toBe(false)
  })

  it('on, sets the height apart from the width, one bead to each cell', async () => {
    const wizard = await setup(flat(240, 160))
    wizard.setFreeHeight(true)
    expect(wizard.gridHeight.value).toBe(4)
    wizard.setGridHeight(8)
    wizard.setWidth(30)
    expect([wizard.grid.value.cell, wizard.dimensions.value]).toEqual([{ width: 8, height: 8 }, { columns: 30, rows: 20 }])
    wizard.goToStep('colorByColor')
    expect(frameOf(wizard.createProject()!)).toMatchObject({ columns: 30, rows: 20 })
  })

  it('off again, takes the Bead’s shape back, keeping the cell’s width and centre', async () => {
    const wizard = await setup(flat(240, 160))
    wizard.placeBead({ x: 50, y: 50 })
    wizard.setFreeHeight(true)
    wizard.setGridHeight(9)
    wizard.setFreeHeight(false)
    expect([wizard.grid.value.cell, centre(wizard.grid.value)]).toEqual([{ width: 4, height: 4 }, { x: 50, y: 50 }])
  })

  it('swaps the cell’s width and height on Turn the grid 90°', async () => {
    const wizard = await setup(flat(240, 160))
    wizard.setFreeHeight(true)
    wizard.setGridHeight(6)
    wizard.turnGrid()
    expect(wizard.grid.value.cell).toEqual({ width: 6, height: 4 })
  })

  it('swaps a free cell’s width and height when the picture is turned, and ignores a Grid height while off', async () => {
    const wizard = await setup(flat(240, 160))
    wizard.setGridHeight(9)
    expect(wizard.grid.value.cell).toEqual({ width: 4, height: 4 })
    wizard.setFreeHeight(true)
    wizard.setGridHeight(6)
    wizard.turn()
    expect(wizard.grid.value.cell).toEqual({ width: 6, height: 4 })
  })
})

describe('useConvertImageWizard Turn 90° and Flip keep the grid (ticket 1361)', () => {
  const centre = ({ oneBead }: { oneBead: { x: number; y: number; width: number; height: number } }) => ({ x: oneBead.x + oneBead.width / 2, y: oneBead.y + oneBead.height / 2 })

  it('moves the placed bead with the picture on a turn and a flip', async () => {
    const wizard = await setup(flat(240, 160))
    wizard.goToStep('grid')
    wizard.placeBead({ x: 101, y: 43 })
    wizard.turn()
    expect(centre(wizard.grid.value)).toEqual({ x: 117, y: 101 })
    wizard.flip()
    expect(centre(wizard.grid.value)).toEqual({ x: 43, y: 101 })
  })

  it('keeps the Grid width the Grid step showed, and Turn the grid 90°', async () => {
    const wizard = await setup(flat(240, 160))
    wizard.goToStep('grid')
    wizard.turnGrid()
    const size = wizard.gridWidth.value
    wizard.turn()
    expect([wizard.gridWidth.value, wizard.turned.value]).toEqual([size, true])
  })

  it('opens the turned part at its own start where the grid was never reached', async () => {
    const turning = await setup(flat(240, 160), undefined, 'crop')
    turning.turn()
    expect(turning.gridWidth.value).toBe((await setup(flat(160, 240))).gridWidth.value)
  })

  it('forgets that the grid was shown when the picture is replaced', async () => {
    const wizard = await setup(flat(240, 160))
    wizard.goToStep('crop')
    await wizard.setFile(new File(['x'], 'art.png', { type: 'image/png' }))
    wizard.turn()
    expect(wizard.gridWidth.value).toBe((await setup(flat(160, 240))).gridWidth.value)
  })
})

describe('useConvertImageWizard colors (ticket 0747)', () => {
  it('starts the Colors slider at 12, or at every color the picture has where that is fewer', async () => {
    const wizard = await setup(bands(60, 30))
    expect(wizard.maxColors.value).toBe(3)
    expect(wizard.found.value).toHaveLength(3)
  })

  it('counts the bead colors after the match, and Leave a color out takes a bead color whole (ticket 0863)', async () => {
    // Two blues the Bead's default colors both match to their Blue, and a red (the catalog stays loading).
    const data = new Uint8ClampedArray(30 * 4)
    for (let x = 0; x < 30; x += 1) data.set(x < 10 ? [47, 111, 219, 255] : x < 20 ? [40, 100, 230, 255] : [230, 55, 70, 255], x * 4)
    const wizard = await setup({ width: 30, height: 1, data })
    expect(wizard.found.value).toHaveLength(2)
    expect(wizard.rows.value).toHaveLength(2)
    expect(wizard.usedColorCount.value).toBe(2)

    wizard.toggleEmptyAtBead(0)
    expect(wizard.usedColorCount.value).toBe(1)
    expect(wizard.emptyColorCount.value).toBe(1)
    wizard.toggleEmptyAtBead(0)
    expect(wizard.emptyColorCount.value).toBe(0)
  })

  it('reduces to the count the slider asks, inside the picture’s colors', async () => {
    const wizard = await setup(bands(60, 30))
    wizard.setMaxColors(1)
    expect(wizard.found.value).toHaveLength(1)
    wizard.setMaxColors(99)
    expect(wizard.maxColors.value).toBe(3)
  })

  it('offers the colors the picture gives as beads, not every shade it samples (ticket 1386)', async () => {
    // Three sampled shades, two of them one blue: the slider offers 2 and opens there.
    const data = new Uint8ClampedArray(30 * 4)
    for (let x = 0; x < 30; x += 1) data.set(x < 10 ? [47, 111, 219, 255] : x < 20 ? [40, 100, 230, 255] : [230, 55, 70, 255], x * 4)
    const wizard = await setup({ width: 30, height: 1, data })
    expect(wizard.colorsMax.value).toBe(2)
    expect(wizard.maxColors.value).toBe(2)
  })

  it('still opens at 12 a picture whose colors stay apart as beads (ticket 1386)', async () => {
    const data = new Uint8ClampedArray(20 * 4)
    for (let x = 0; x < 20; x += 1) data.set([x * 12, 255 - x * 12, (x * 97) & 255, 255], x * 4)
    const wizard = await setup({ width: 20, height: 1, data })
    wizard.setSource('exact')
    expect(wizard.colorsMax.value).toBe(20)
    expect(wizard.maxColors.value).toBe(12)
  })

  it('offers at most 256 colors of a picture that has more: a pattern, not the picture itself', async () => {
    // 300 px wide, every column its own color.
    const data = new Uint8ClampedArray(300 * 4)
    for (let x = 0; x < 300; x += 1) data.set([x & 255, (x >> 8) * 90, 60, 255], x * 4)
    const wizard = await setup({ width: 300, height: 1, data })
    wizard.setWidth(300)
    expect(wizard.colorsMax.value).toBe(256)
    expect(wizard.colorsCapped.value).toBe(true)
  })
})

describe('useConvertImageWizard the steps (ticket 1353)', () => {
  it('moves on to Crop when a picture lands, and a tool goes off with its step, keeping what was decided', async () => {
    const wizard = await setup(flat(16, 16))
    wizard.goToStep('crop')
    wizard.goToStep('background')
    wizard.setTool('background')
    wizard.setTolerance(30)
    wizard.nextStep()
    expect([wizard.step.value, wizard.tool.value, wizard.tolerance.value]).toEqual(['colors', undefined, 30])
  })

  it('names the file being read while it is read, and nothing once it is', async () => {
    let decoded: (picture: PixelData) => void = () => {}
    const scope = effectScope()
    const wizard = scope.run(() =>
      useConvertImageWizard({
        start: { technique: 'loom', beadId: 'toho/cube/1.5mm', name: '', makerName: '' },
        decodeImage: () => new Promise<PixelData>((done) => (decoded = done)),
        loadCatalog: () => Promise.reject(new Error('no catalog')),
      }),
    )!
    const reading = wizard.setFile(new File(['12345'], 'img_2041.jpg', { type: 'image/jpeg' }))
    expect(wizard.readingFile.value).toEqual({ name: 'img_2041.jpg', bytes: 5 })
    decoded(flat(8, 8))
    await reading
    expect(wizard.readingFile.value).toBeUndefined()
    scope.stop()
  })
})

describe('useConvertImageWizard the Background tool’s steps (ticket 0787)', () => {
  /** A 12 × 12 white wall round a 4 × 4 red square: the wall is 128 of 144 beads, 89%. */
  function onAWall(): PixelData {
    const data: number[] = []
    for (let y = 0; y < 12; y += 1) for (let x = 0; x < 12; x += 1) data.push(...(x >= 4 && x < 8 && y >= 4 && y < 8 ? [230, 55, 70, 255] : [255, 255, 255, 255]))
    return { width: 12, height: 12, data: new Uint8ClampedArray(data) }
  }
  /** The index of a bead, as the preview hands it to the wizard. */
  const beadIndex = (wizard: Awaited<ReturnType<typeof setup>>, row: number, column: number) => {
    const at = wizard.previewGrid.value!
    return row * at.columns + column
  }
  const percent = (wizard: Awaited<ReturnType<typeof setup>>) => wizard.backgroundFound.value?.percent
  /** The wall at one bead a pixel (the starting Width of a small picture is larger) on the Background step, its slider at
   * the found value: flat art opens at 0. */
  async function wall() {
    const wizard = await setup(onAWall())
    wizard.setWidth(12)
    wizard.goToStep('background')
    expect([wizard.tolerance.value, percent(wizard)]).toEqual([0, 0])
    wizard.setTolerance(BACKGROUND_TOLERANCE.found)
    expect(wizard.dimensions.value).toEqual({ columns: 12, rows: 12 })
    return wizard
  }

  it('keeps the patch under a step on a found bead, and takes it back and forth with Undo, Redo and Start over', async () => {
    const wizard = await wall()
    expect(percent(wizard)).toBe(89)
    wizard.beginMark(beadIndex(wizard, 0, 0))
    wizard.endMark()
    expect(percent(wizard)).toBe(0)
    expect(wizard.hasMarks.value).toBe(true)
    expect(wizard.canRedo.value).toBe(false)

    wizard.undo()
    expect(percent(wizard)).toBe(89)
    expect(wizard.canRedo.value).toBe(true)
    wizard.redo()
    expect(percent(wizard)).toBe(0)
    wizard.resetMarks()
    expect(percent(wizard)).toBe(89)
    expect(wizard.hasMarks.value).toBe(false)
    wizard.undo()
    expect(percent(wizard)).toBe(0)
  })

  it('opens a photo at the found value and flat art at 0, again for each new picture (ticket 1355)', async () => {
    const photo = await setup(photoPictureSized(240, 240))
    expect(photo.tolerance.value).toBe(BACKGROUND_TOLERANCE.found)
    const art = await wall()
    await art.setFile(new File(['x'], 'wall.png', { type: 'image/png' }))
    expect(art.tolerance.value).toBe(0)
  })

  it('takes a slider drag as one step of Undo, and drops what was undone on a new decision', async () => {
    const wizard = await wall()
    wizard.setTolerance(11)
    wizard.setTolerance(12)
    wizard.undo()
    expect(wizard.tolerance.value).toBe(0)
    expect(wizard.canUndo.value).toBe(false)
    wizard.redo()
    expect(wizard.tolerance.value).toBe(12)
    wizard.undo()
    wizard.setTolerance(20)
    expect(wizard.canRedo.value).toBe(false)
  })

  it('keeps two drags of the slider two steps of Undo', async () => {
    const wizard = await wall()
    for (const value of [20, 30]) {
      wizard.startToleranceDrag()
      wizard.setTolerance(value)
      wizard.endToleranceDrag()
    }
    wizard.undo()
    expect(wizard.tolerance.value).toBe(20)
  })

  it('marks what a drag of the slider adds, until it is let go (ticket 1355)', async () => {
    const wizard = await wall()
    wizard.setTolerance(0)
    expect(wizard.freshFound.value).toBeUndefined()
    wizard.startToleranceDrag()
    wizard.setTolerance(10)
    expect(wizard.freshFound.value!.reduce((sum, bead) => sum + bead, 0)).toBe(128)
    wizard.endToleranceDrag()
    expect(wizard.freshFound.value).toBeUndefined()
  })

  it('removes what is found once the step is left, and counts the colors from what is left (ticket 1355)', async () => {
    const wizard = await wall()
    expect(wizard.backgroundRemoved.value).toBe(false)
    expect(wizard.beadColors.value.filter(Boolean)).toHaveLength(144)
    wizard.goToStep('colors')
    await flushPromises()
    expect(wizard.backgroundRemoved.value).toBe(true)
    expect(wizard.usedColorCount.value).toBe(1)
    expect(frameGrid(wizard.createProject()!)[0]![0]!.color).toBeNull()
    // Back on the step the beads are whole again, only left undrawn.
    wizard.goToStep('background')
    expect(wizard.backgroundRemoved.value).toBe(false)
    expect(percent(wizard)).toBe(89)
  })

  it('makes the patch under a step on a kept bead background, a drag one step, and replays it after going back to the Grid', async () => {
    const wizard = await wall()
    wizard.beginMark(beadIndex(wizard, 5, 5))
    wizard.extendMark(beadIndex(wizard, 6, 6))
    wizard.endMark()
    expect(percent(wizard)).toBe(100)
    expect(wizard.hasMarks.value).toBe(true)

    // A smaller Width: the step's pixels now fall on the red square's beads of the 8 × 8 grid, so it is still removed.
    wizard.goToStep('grid')
    wizard.setWidth(8)
    wizard.goToStep('background')
    expect(wizard.dimensions.value).toEqual({ columns: 8, rows: 8 })
    expect(percent(wizard)).toBe(100)
    wizard.undo()
    expect(percent(wizard)).toBe(94)
  })

  it('takes a patch with the tool at 0, as wide as at the found value', async () => {
    const wizard = await wall()
    wizard.setTolerance(0)
    wizard.beginMark(beadIndex(wizard, 5, 5))
    wizard.endMark()
    expect(percent(wizard)).toBe(11)
  })

  it('keeps the steps through a turn and a flip, moved with the picture', async () => {
    const wizard = await wall()
    wizard.beginMark(beadIndex(wizard, 5, 5))
    wizard.endMark()
    expect(percent(wizard)).toBe(100)

    wizard.turn()
    wizard.flip()
    expect(percent(wizard)).toBe(100)
    wizard.undo()
    expect(percent(wizard)).toBe(89)
  })

  it('drops the steps with a new picture', async () => {
    const wizard = await wall()
    wizard.beginMark(beadIndex(wizard, 5, 5))
    wizard.endMark()
    await wizard.setFile(new File(['x'], 'wall.png', { type: 'image/png' }))
    expect(wizard.hasMarks.value).toBe(false)
    expect(wizard.canUndo.value).toBe(false)
  })
})

describe('useConvertImageWizard photo or flat art (ticket 0889)', () => {
  /** A wizard handed these pictures in turn, one each time a file is set. */
  async function opening(...pictures: PixelData[]) {
    const queue = [...pictures]
    const wizard = effectScope().run(() =>
      useConvertImageWizard({
        start: { technique: 'loom', beadId: 'toho/cube/1.5mm', name: '', makerName: '' },
        decodeImage: async () => queue.shift()!,
        loadCatalog: () => Promise.reject(new Error('no catalog')),
      }),
    )!
    const setNext = () => wizard.setFile(new File(['x'], 'picture.jpg', { type: 'image/jpeg' }))
    await setNext()
    return { wizard, setNext }
  }

  it('opens two photos of different pixel widths at the same Width, 60, though one has a mark at 50', async () => {
    for (const width of [800, 1000]) {
      const { wizard } = await opening(photoPictureSized(width, 600))
      expect(wizard.pictureKind.value).toBe('photo')
      expect(wizard.dimensions.value.columns).toBe(60)
    }
  })

  it('opens flat art on a whole block, as before', async () => {
    const { wizard } = await opening(pixelArtPicture(200))
    expect(wizard.pictureKind.value).toBe('flat')
    expect([wizard.dimensions.value.columns, wizard.gridWidth.value]).toEqual([50, 4])
  })

  it('tells a replaced picture again, and opens it at its own Width: a Grid width is the picture’s (ticket 1354)', async () => {
    const { wizard, setNext } = await opening(pixelArtPicture(200), photoPictureSized(800, 600))
    wizard.setWidth(42)
    await setNext()
    expect(wizard.pictureKind.value).toBe('photo')
    expect(wizard.dimensions.value.columns).toBe(60)
  })
})

describe('useConvertImageWizard the match kept to chosen Finishes (ticket 0901)', () => {
  const catalog: ColorCatalog = {
    id: 'miyuki-delica',
    codes: [
      { code: 'DB723', family: ['Red'], finish: 'opaque', wording: 'Opaque', sizes: ['11/0'], hex: '#e63746' },
      { code: 'DB795', family: ['Red'], finish: 'matte', wording: 'Matte', sizes: ['11/0'], hex: '#e43a48' },
      { code: 'DB165', family: ['Blue'], finish: 'opaque', wording: 'Opaque', sizes: ['11/0'], hex: '#2f6fdb' },
      { code: 'DB377', family: ['Blue'], finish: 'matte', wording: 'Matte', sizes: ['11/0'], hex: '#3070d8' },
      { code: 'DB751', family: ['Yellow'], finish: 'opaque', wording: 'Opaque', sizes: ['11/0'], hex: '#fadc3c' },
      { code: 'DB33', family: ['Yellow'], finish: 'plated', wording: 'Plated', sizes: ['11/0'], hex: '#f8da40' },
    ],
  }

  async function opened(startFinishes?: Finish[]) {
    const wizard = effectScope().run(() =>
      useConvertImageWizard({
        start: { technique: 'loom', beadId: 'miyuki/delica/11-0', name: '', makerName: '' },
        ...(startFinishes ? { startFinishes } : {}),
        decodeImage: async () => bands(30, 10),
        loadCatalog: async () => catalog,
      }),
    )!
    await wizard.setFile(new File(['x'], 'art.png', { type: 'image/png' }))
    wizard.goToStep('background')
    await nextTick()
    return wizard
  }
  const finishesUsed = (wizard: Awaited<ReturnType<typeof opened>>) => [...new Set(wizard.rows.value.map((row) => row.result?.finish))].sort()

  it('names only codes of the one Finish on, or of one of several', async () => {
    const wizard = await opened()
    expect(wizard.codesLeft.value).toBe(6)
    // Every Finish starts ticked, so keeping matte alone is unticking the other two (ticket 1356).
    wizard.toggleFinish('opaque')
    wizard.toggleFinish('plated')
    expect(wizard.finishes.value).toEqual(['matte'])
    expect(wizard.codesLeft.value).toBe(2)
    expect(finishesUsed(wizard)).toEqual(['matte'])

    wizard.toggleFinish('plated')
    expect(wizard.finishes.value).toEqual(['matte', 'plated'])
    expect(wizard.rows.value.map((row) => row.result?.code).sort()).toEqual(['DB33', 'DB377', 'DB795'])
    expect(wizard.finishesShort.value).toBe(false)
  })

  it('brings fewer colors out when fewer codes are left than asked, the count asked kept', async () => {
    const wizard = await opened()
    wizard.toggleFinish('opaque')
    wizard.toggleFinish('matte')
    expect(wizard.codesLeft.value).toBe(1)
    expect(wizard.usedColorCount.value).toBe(1)
    expect(wizard.rows.value.map((row) => row.result?.code)).toEqual(['DB33'])
    expect(wizard.maxColors.value).toBe(3)
    expect(wizard.finishesShort.value).toBe(true)

    wizard.clearFinishes()
    expect(wizard.finishes.value).toEqual([])
    expect(wizard.usedColorCount.value).toBe(3)
  })

  it('does not apply under Exact, and keeps its Finishes for a catalog again', async () => {
    const wizard = await opened(['matte'])
    expect(wizard.finishesApplied.value).toEqual(['matte'])
    expect(finishesUsed(wizard)).toEqual(['matte'])

    wizard.setSource('exact')
    expect(wizard.finishesApplied.value).toEqual([])
    expect(wizard.finishesShort.value).toBe(false)
    expect(wizard.finishes.value).toEqual(['matte'])

    wizard.setSource('miyuki-delica')
    expect(finishesUsed(wizard)).toEqual(['matte'])
  })
})
