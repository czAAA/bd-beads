import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, effectScope, h } from 'vue'
import ConvertFoot from './ConvertFoot.vue'
import { provideConvertImageWizard, useConvertImageWizard, type ConvertImageWizard } from '../../composables/import/useConvertImageWizard'
import type { CreateProjectInput } from '../../domain/createProject'
import type { PixelData } from '../../domain/imageConversion'
import { en } from '../../i18n/en'

// The converter column's foot (ConvertImage card DS-1, ticket 0897): the project line, the result and Create Project.

beforeEach(() => localStorage.setItem('openbeads:locale', 'en'))
afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

/** An 8 × 4 picture: the left half red, the right half white, so 8 × 4 beads of two colors at its least Width. */
async function redAndWhite(): Promise<PixelData> {
  const data: number[] = []
  for (let y = 0; y < 4; y += 1) for (let x = 0; x < 8; x += 1) data.push(...(x < 4 ? [230, 55, 70, 255] : [255, 255, 255, 255]))
  return { width: 8, height: 4, data: new Uint8ClampedArray(data) }
}

/** An 8 × 4 picture in two reds too close to be two beads, and white: three colors found, two beads to buy. */
async function twoRedsAndWhite(): Promise<PixelData> {
  const data: number[] = []
  for (let y = 0; y < 4; y += 1) for (let x = 0; x < 8; x += 1) data.push(...(x < 3 ? [230, 55, 70, 255] : x < 5 ? [233, 58, 72, 255] : [255, 255, 255, 255]))
  return { width: 8, height: 4, data: new Uint8ClampedArray(data) }
}

const draft: CreateProjectInput = { technique: 'loom', beadId: 'miyuki/delica/11-0', name: 'Tabby', makerName: 'Olga' }

function open(options: { start?: CreateProjectInput; addsToCanvas?: boolean; picture?: () => Promise<PixelData> } = {}) {
  const wizard = effectScope().run(() =>
    useConvertImageWizard({ start: options.start ?? draft, decodeImage: options.picture ?? redAndWhite, loadCatalog: () => Promise.reject(new Error('none')), addsToCanvas: options.addsToCanvas }),
  )!
  const Host = defineComponent({
    emits: ['create'],
    setup(_, { emit }) {
      provideConvertImageWizard(wizard)
      return () => h(ConvertFoot, { onCreate: () => emit('create') })
    },
  })
  const wrapper = mount(Host, { attachTo: document.body })
  return { wizard, wrapper }
}

async function withPicture(wizard: ConvertImageWizard, name = 'cat.png') {
  await wizard.setFile(new File(['x'], name, { type: 'image/png' }))
  await flushPromises()
}

const text = (wrapper: ReturnType<typeof open>['wrapper'], testid: string) => wrapper.get(`[data-testid="${testid}"]`).text()

describe('ConvertFoot before a picture', () => {
  it('says there is no picture yet in place of the project line and the result, Create Project off with its reason', () => {
    const { wrapper } = open()
    expect(text(wrapper, 'convert-result-none')).toBe(en.convertImage.wizard.bandEmpty)
    expect(wrapper.find('[data-testid="convert-project-line"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="convert-result"]').exists()).toBe(false)
    const button = wrapper.get('[data-testid="convert-image-create"]')
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('disabled')).toBeUndefined()
  })

  it('says the picture is being read, the button still off, while one is read', async () => {
    const { wizard, wrapper } = open()
    const reading = wizard.setFile(new File(['x'], 'cat.png', { type: 'image/png' }))
    await wrapper.vm.$nextTick()
    expect(text(wrapper, 'convert-result-none')).toBe(en.convertImage.wizard.readingLine)
    expect(wrapper.get('[data-testid="convert-image-create"]').attributes('aria-disabled')).toBe('true')
    await reading
  })

  it('makes nothing when the off button is pressed', async () => {
    const { wrapper } = open()
    await wrapper.get('[data-testid="convert-image-create"]').trigger('click')
    expect(wrapper.emitted('create')).toBeUndefined()
  })
})

describe('ConvertFoot with a picture', () => {
  it('names the Project the form named, then the size, the colors and the beads needed over Create Project', async () => {
    const { wizard, wrapper } = open()
    await withPicture(wizard)
    expect(text(wrapper, 'convert-project-line')).toBe('project Tabby')
    expect(text(wrapper, 'convert-result-size')).toMatch(/^8×4 beads · [\d.]+ × [\d.]+ (mm|cm)$/)
    expect(text(wrapper, 'convert-result-colors')).toBe('2 colors')
    // 32 beads of a Delica 11/0 at about 0.005 g each.
    expect(text(wrapper, 'convert-result-beads')).toMatch(/^beads needed 32 · ≈ \d+\.\d g$/)
    expect(wrapper.find('[data-testid="convert-result-goes-where"]').exists()).toBe(false)

    const button = wrapper.get('[data-testid="convert-image-create"]')
    expect(button.text()).toBe(en.convertImage.createButton)
    expect(button.attributes('aria-disabled')).toBeUndefined()
    await button.trigger('click')
    expect(wrapper.emitted('create')).toHaveLength(1)
  })

  it('says the picture gives no more where fewer colors come out than asked for no list or Finish (ticket 0928)', async () => {
    const { wizard, wrapper } = open({ picture: twoRedsAndWhite })
    await withPicture(wizard)
    wizard.setMaxColors(3)
    await flushPromises()
    expect(text(wrapper, 'convert-result-colors')).toBe("2 colors (all this picture gives in Miyuki Delica)")
  })

  it('names the catalog where it is matched to, and gives no reason under Exact (tickets 0928, 1339)', async () => {
    const { wizard, wrapper } = open({ picture: twoRedsAndWhite })
    await withPicture(wizard)
    wizard.setSource('toho')
    wizard.setMaxColors(3)
    await flushPromises()
    expect(text(wrapper, 'convert-result-colors')).toBe('2 colors (all this picture gives in TOHO)')
    wizard.setSource('exact')
    await flushPromises()
    expect(text(wrapper, 'convert-result-colors')).toMatch(/^\d colors?$/)
  })

  it('names the count alone where as many come out as asked, or the fewer are set to empty (ticket 0928)', async () => {
    const { wizard, wrapper } = open({ picture: twoRedsAndWhite })
    await withPicture(wizard)
    wizard.setMaxColors(2)
    await flushPromises()
    expect(text(wrapper, 'convert-result-colors')).toBe('2 colors')
    wizard.toggleEmpty(wizard.rows.value[0]!.pictureHexes)
    await flushPromises()
    expect(text(wrapper, 'convert-result-colors')).toBe('1 color')
  })

  it('names the Project after the picture’s file when no form named it', async () => {
    const { wizard, wrapper } = open({ start: { ...draft, name: '', makerName: '' } })
    await withPicture(wizard, 'spring cat.jpeg')
    expect(text(wrapper, 'convert-project-line')).toBe('project spring cat')
  })

  it('counts the beads and colors of the cropped part alone, with no "kept from" (ticket 1341)', async () => {
    // A 32 × 16 picture, red on the left half and white on the right.
    const halves = async () => {
      const data: number[] = []
      for (let y = 0; y < 16; y += 1) for (let x = 0; x < 32; x += 1) data.push(...(x < 16 ? [230, 55, 70, 255] : [255, 255, 255, 255]))
      return { width: 32, height: 16, data: new Uint8ClampedArray(data) }
    }
    const { wizard, wrapper } = open({ picture: halves })
    await withPicture(wizard)
    wizard.setWidth(32)
    wizard.toggleCrop()
    wizard.nudgeCrop('right', -16, 0)
    wizard.doneCrop()
    await flushPromises()
    expect(text(wrapper, 'convert-result-size')).toMatch(/^16×16 beads/)
    expect(text(wrapper, 'convert-result-colors')).toBe('1 color')
    expect(text(wrapper, 'convert-result-beads')).toMatch(/^beads needed 256 · ≈/)
  })

  it('opened from a reference image, adds to the open Project where the picture lies, with Add to Canvas', async () => {
    const { wizard, wrapper } = open({ start: { ...draft, name: 'Spring bracelet' }, addsToCanvas: true })
    await withPicture(wizard)
    expect(text(wrapper, 'convert-project-line')).toBe('adds to Spring bracelet')
    expect(text(wrapper, 'convert-result-goes-where')).toBe(en.convertImage.wizard.resultGoesWhere)
    expect(wrapper.get('[data-testid="convert-image-create"]').text()).toBe(en.convertImage.addToCanvas)
  })

  it('lets a screen reader hear the result once, after a change settles', async () => {
    vi.useFakeTimers()
    const { wizard, wrapper } = open()
    await withPicture(wizard)
    const heard = () => wrapper.get('[data-testid="convert-result-heard"]')
    expect(heard().attributes('role')).toBe('status')
    vi.advanceTimersByTime(1000)
    await flushPromises()
    expect(heard().text()).toContain('8×4 beads')

    wizard.setWidth(12)
    await flushPromises()
    vi.advanceTimersByTime(100)
    wizard.setWidth(16)
    await flushPromises()
    vi.advanceTimersByTime(100)
    await flushPromises()
    // Still moving: what is heard is the last settled result.
    expect(heard().text()).toContain('8×4 beads')
    vi.advanceTimersByTime(1000)
    await flushPromises()
    expect(heard().text()).toContain('16×8 beads')
    // The lines on screen are not read a second time.
    expect(wrapper.get('[data-testid="convert-result"]').attributes('aria-hidden')).toBe('true')
  })
})
