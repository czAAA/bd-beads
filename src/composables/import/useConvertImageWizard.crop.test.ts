import { describe, expect, it } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { startingWidth } from '../../domain/convertSize'
import { frameOf } from '../../domain/layerRecord'
import type { PixelData } from '../../domain/imageConversion'
import { useConvertImageWizard } from './useConvertImageWizard'

/** A 240 × 236 picture of four colored quarters: at Width 60 one bead is 4 × 4 px, 60 × 59 beads. */
function quarters(width = 240, height = 236): PixelData {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const right = x >= width / 2
      const low = y >= height / 2
      data.set(right ? (low ? [250, 220, 60, 255] : [47, 111, 219, 255]) : low ? [40, 160, 80, 255] : [230, 55, 70, 255], (y * width + x) * 4)
    }
  }
  return { width, height, data }
}

async function setup(...pictures: PixelData[]) {
  const queue = pictures.length > 0 ? [...pictures] : [quarters()]
  const wizard = effectScope().run(() =>
    useConvertImageWizard({
      start: { technique: 'loom', beadId: 'toho/cube/1.5mm', name: '', makerName: '' },
      decodeImage: async () => queue.shift() ?? quarters(),
      loadCatalog: () => Promise.reject(new Error('no catalog')),
    }),
  )!
  const setNext = () => wizard.setFile(new File(['x'], 'cat.png', { type: 'image/png' }))
  await setNext()
  await nextTick()
  return { wizard, setNext }
}

type Wizard = Awaited<ReturnType<typeof setup>>['wizard']

/** On the Crop step, the bottom-right corner dragged up and left by picture pixels, then on to the next step. */
function cropTo(wizard: Wizard, dx: number, dy: number) {
  wizard.goToStep('crop')
  wizard.beginCrop()
  wizard.pullCrop('bottomRight', dx, dy)
  wizard.endCrop()
  wizard.goToStep('background')
}

/** Whether less than the whole picture is converted. */
const cropped = (wizard: Wizard) => wizard.part.value.width !== wizard.image.value!.width || wizard.part.value.height !== wizard.image.value!.height

describe('useConvertImageWizard the crop on the picture (ticket 1341)', () => {
  it('opens on the whole picture, never cropped, and Create Project makes every bead shown', async () => {
    const { wizard } = await setup()
    expect(cropped(wizard)).toBe(false)
    expect(wizard.dimensions.value).toEqual({ columns: 60, rows: 59 })
    wizard.goToStep('colorByColor')
    expect(frameOf(wizard.createProject()!)).toMatchObject({ columns: 60, rows: 59 })
  })

  it.each(['next', 'footer'] as const)('beads only the cropped part on Background, gone to by %s (ticket 1359)', async (way) => {
    const { wizard } = await setup()
    cropTo(wizard, -120, 0)
    wizard.goToStep('crop')
    if (way === 'next') {
      wizard.nextStep()
      wizard.nextStep()
    } else {
      wizard.goToStep('grid')
      wizard.goToStep('background')
    }
    for (const move of [() => {}, wizard.turn, wizard.flip]) {
      move()
      const { columns, rows } = wizard.dimensions.value
      expect(wizard.drawnProject.value).toBeDefined()
      expect(frameOf(wizard.drawnProject.value!)).toMatchObject({ columns, rows })
    }
    const before = wizard.dimensions.value
    cropTo(wizard, -40, -40)
    expect(wizard.dimensions.value).not.toEqual(before)
    expect(frameOf(wizard.drawnProject.value!)).toMatchObject(wizard.dimensions.value)
  })

  it('moves a handle freely in picture pixels while nothing converts, and the step opens on the whole picture', async () => {
    const { wizard } = await setup()
    wizard.goToStep('background')
    const beads = wizard.previewGrid.value
    wizard.goToStep('crop')
    // The picture lands on the Crop step.
    expect([wizard.step.value, wizard.cropping.value]).toEqual(['crop', true])
    expect(wizard.cropShown.value).toEqual({ x: 0, y: 0, width: 240, height: 236 })

    wizard.beginCrop()
    wizard.pullCrop('bottomRight', -103, -77)
    expect(wizard.cropShown.value).toEqual({ x: 0, y: 0, width: 137, height: 159 })
    wizard.pullCrop('topLeft', 3, 5)
    // A pull is from where the drag began, so the second moves the other corner only.
    expect(wizard.cropShown.value).toEqual({ x: 3, y: 5, width: 237, height: 231 })
    wizard.endCrop()

    expect(wizard.part.value).toEqual({ x: 0, y: 0, width: 240, height: 236 })
    expect(wizard.previewGrid.value).toBe(beads)
    expect(cropped(wizard)).toBe(false)
  })

  it('converts the part on leaving the step as if the picture had opened cropped: its defaults, its colors alone', async () => {
    const { wizard } = await setup()
    cropTo(wizard, -120, -118)

    expect(wizard.cropping.value).toBe(false)
    expect(cropped(wizard)).toBe(true)
    expect(wizard.part.value).toEqual({ x: 0, y: 0, width: 120, height: 118 })
    const opening = startingWidth({ width: 120, height: 118 })
    expect(wizard.dimensions.value.columns).toBe(opening)
    expect(wizard.colorsMax.value).toBe(1)
    expect(wizard.usedColorCount.value).toBe(1)
    expect(frameOf(wizard.createProject()!)).toMatchObject({ columns: opening })
  })

  it('converts nothing when the step is left with the crop unchanged, or dragged back onto the whole', async () => {
    const { wizard } = await setup()
    wizard.setWidth(40)
    wizard.nextStep()
    wizard.backStep()
    wizard.nextStep()
    expect(cropped(wizard)).toBe(false)
    expect(wizard.dimensions.value.columns).toBe(40)

    cropTo(wizard, -50, -50)
    expect(cropped(wizard)).toBe(true)
    wizard.setWidth(30)
    wizard.goToStep('crop')
    wizard.nextStep()
    expect(wizard.dimensions.value.columns).toBe(30)
  })

  it('steps a focused handle by one bead at the size on show, ten with Shift, never below 8 pixels', async () => {
    const { wizard } = await setup()
    // 4 × 4 px a bead at Width 60.
    wizard.nudgeCrop('left', 1, 0)
    expect(wizard.cropShown.value).toEqual({ x: 4, y: 0, width: 236, height: 236 })
    wizard.nudgeCrop('top', 0, 10)
    expect(wizard.cropShown.value).toMatchObject({ y: 40, height: 196 })
    wizard.nudgeCrop('right', -1000, 0)
    expect(wizard.cropShown.value).toMatchObject({ x: 4, width: 8 })
  })

  it('puts the handles back round the whole picture with Keep all, the Grid width kept on leaving', async () => {
    const { wizard } = await setup()
    cropTo(wizard, -120, -118)
    wizard.setGridWidth(3)
    wizard.goToStep('crop')
    expect(wizard.cropTrimmed.value).toBe(true)
    wizard.keepAll()
    expect(wizard.cropTrimmed.value).toBe(false)
    wizard.nextStep()
    expect(cropped(wizard)).toBe(false)
    // The Grid width chosen stays over the whole picture again (ticket 1354).
    expect(wizard.dimensions.value).toEqual({ columns: 80, rows: 79 })
  })

  it('turns and flips the part with the picture, on the same piece of it', async () => {
    const { wizard } = await setup()
    cropTo(wizard, -104, -84)
    wizard.turn()
    // The top-left 136 × 152 px of a 240 × 236 picture is, turned, its top-right 152 × 136 px.
    expect(wizard.part.value).toEqual({ x: 84, y: 0, width: 152, height: 136 })
    expect(cropped(wizard)).toBe(true)

    wizard.flip()
    expect(wizard.part.value).toEqual({ x: 0, y: 0, width: 152, height: 136 })
  })

  it('keeps a chosen Grid width on a turn with nothing cropped, on the whole turned picture', async () => {
    const { wizard } = await setup()
    wizard.setGridWidth(4)
    wizard.turn()
    expect(cropped(wizard)).toBe(false)
    expect(wizard.dimensions.value).toEqual({ columns: 59, rows: 60 })
  })

  it('opens a new picture on the whole, the crop never kept (ADR 0010)', async () => {
    const { wizard, setNext } = await setup(quarters(), quarters())
    cropTo(wizard, -120, -118)
    await setNext()
    expect(cropped(wizard)).toBe(false)
    expect(wizard.cropping.value).toBe(false)
    expect(wizard.dimensions.value).toEqual({ columns: 60, rows: 59 })
  })
})
