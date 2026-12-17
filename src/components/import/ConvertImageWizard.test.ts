import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DOMWrapper, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, effectScope, h, ref, shallowRef } from 'vue'
import ConvertImageWizard from './ConvertImageWizard.vue'
import InfoTooltipButton from '../ui/InfoTooltipButton.vue'
import { useConvertImageWizard, type ConvertImageWizard as Wizard } from '../../composables/import/useConvertImageWizard'
import { useConvertStepInfo } from '../../composables/import/useConvertStepInfo'
import { useDialogs } from '../../composables/shell/useDialogs'
import { CONVERT_STEPS, type ConvertStep } from '../../composables/import/useConvertSteps'
import type { ColorCatalog } from '../../domain/colorCatalog'
import type { CreateProjectInput } from '../../domain/createProject'
import { ImageConversionError, type PixelData, type ReadPicture } from '../../domain/imageConversion'
import { imageLimitsText } from '../../i18n/imageLimits'
import type { Project } from '../../domain/project'
import { frameGrid } from '../../testUtils/frameGrid'
import { choosePanelOption } from '../../testUtils/choosePanelOption'
import { en } from '../../i18n/en'
import { TOOLTIP_HOLD_MS } from '../../domain/hold'
import { fillBlanks } from '../../domain/fillBlanks'
import { frameOf } from '../../domain/layerRecord'
import { layersView } from '../../testUtils/layerFields'
import { fakeMatchMedia } from '../../testUtils/fakeMatchMedia'
import { resetKeyHintsDevice } from '../../composables/ui/useKeyHints'
import { NARROW_CONVERTER } from '../../composables/import/useConvertCompare'
import { codesOfColors, createPalette, defaultPalette } from '../../domain/palette'
import { colorCatalogIds } from '../../domain/beads'

beforeEach(() => localStorage.setItem('openbeads:locale', 'en'))
afterEach(() => {
  document.body.innerHTML = ''
})

/** A 4 × 2 picture: the left half red, the right half white. */
function redAndWhite(): PixelData {
  const data: number[] = []
  for (let y = 0; y < 2; y += 1) for (let x = 0; x < 4; x += 1) data.push(...(x < 2 ? [230, 55, 70, 255] : [255, 255, 255, 255]))
  return { width: 4, height: 2, data: new Uint8ClampedArray(data) }
}

const catalog: ColorCatalog = {
  id: 'miyuki-delica',
  codes: [{ code: 'DB723', family: ['Red'], finish: 'opaque', wording: 'Opaque', sizes: ['11/0'], hex: '#d02030' }],
}

const cube: CreateProjectInput = { technique: 'loom', beadId: 'toho/cube/1.5mm', name: '', makerName: '' }
const delica: CreateProjectInput = { ...cube, beadId: 'miyuki/delica/11-0' }

function picture(name = 'fox.png', type = 'image/png', size?: number): File {
  const file = new File(['pretend this is a picture'], name, { type })
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size })
  return file
}

/** The page as the canvas box mounts it for one converter session (ticket 0756), its Convert making the Project. */
const Page = defineComponent({
  props: { wizard: { type: Object as () => Wizard, required: true }, readClipboardImage: { type: Function, required: true }, gridStepInfo: { type: Boolean, default: false } },
  emits: ['create', 'close'],
  setup: (props, { emit }) => {
    // Grid's Step info opens by itself only where a test asks for it (ticket 1388).
    const stepInfo = useConvertStepInfo({ dialogs: useDialogs(), session: shallowRef(props.wizard), gridStepInfoOff: ref(!props.gridStepInfo) })
    return () =>
      h(ConvertImageWizard, {
        wizard: props.wizard,
        stepInfo,
        readClipboardImage: props.readClipboardImage as () => Promise<File | undefined>,
        onClose: () => emit('close'),
        onCreate: () => emit('create', props.wizard.createProject()),
      })
  },
})

function open(options: { draft?: CreateProjectInput; file?: File; decodeImage?: () => Promise<PixelData>; clipboard?: File; loadCatalog?: () => Promise<ColorCatalog>; gridStepInfo?: boolean } = {}) {
  const decodeImage = vi.fn(options.decodeImage ?? (async () => redAndWhite()))
  const draft = options.draft ?? cube
  const wizard = effectScope().run(() => useConvertImageWizard({ start: draft, decodeImage, loadCatalog: options.loadCatalog ?? (async () => catalog) }))!
  if (options.file) void wizard.setFile(options.file)
  const wrapper = mount(Page, { props: { wizard, readClipboardImage: async () => options.clipboard, gridStepInfo: options.gridStepInfo }, attachTo: document.body })
  return { wrapper, decodeImage, draft, wizard }
}

/** Goes to a step by its chip in the footer (ticket 1353). */
async function go(wrapper: VueWrapper, step: ConvertStep) {
  await wrapper.get(`[data-testid="convert-step-${step}"]`).trigger('click')
  await flushPromises()
}

/** The last step's Convert. */
async function convert(wrapper: VueWrapper) {
  await go(wrapper, 'colorByColor')
  await wrapper.get('[data-testid="convert-image-create"]').trigger('click')
}

/** The Colors stepper's − or +, pressed once (ticket 1356). */
async function stepColors(wrapper: VueWrapper, way: 'fewer' | 'more') {
  const button = wrapper.get(`[data-testid="bead-choice-${way}"]`)
  await button.trigger('pointerdown', { button: 0, pointerId: 1 })
  await button.trigger('pointerup', { button: 0, pointerId: 1 })
  await button.trigger('click')
  await flushPromises()
}
const colorsShown = (wrapper: VueWrapper) => wrapper.get('[data-testid="bead-choice-colors"]').text()

async function chooseFile(wrapper: VueWrapper, file: File, testid = 'convert-choose-file') {
  const input = wrapper.get(`[data-testid="${testid}"]`)
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
  await flushPromises()
}

const isOff = (wrapper: VueWrapper, testid: string) => wrapper.get(`[data-testid="${testid}"]`).attributes('aria-disabled') === 'true'
const created = (wrapper: VueWrapper) => wrapper.emitted('create')?.[0]?.[0] as Project | undefined
/** The Tooltip body of the Info button with this test id (ticket 0894). */
const infoBody = (wrapper: VueWrapper, testid: string) =>
  wrapper.findAllComponents(InfoTooltipButton).find((info) => info.vm.$attrs['data-testid'] === testid)?.props('body')
/** Beads from's items, opened from its button (ticket 1356). */
async function sourceItems(wrapper: VueWrapper) {
  const button = wrapper.get('[data-testid="bead-choice-source"]')
  if (button.attributes('aria-expanded') !== 'true') await button.trigger('click')
  return wrapper.findAll('[data-testid="bead-choice-source-option"]')
}
/** Match to a source, as its menu item does (the step opens on the Bead's palette, ticket 0863). */
async function matchTo(wrapper: VueWrapper, value: string) {
  const item = (await sourceItems(wrapper)).find((option) => option.attributes('data-value') === value)!
  await item.trigger('click')
}

describe('ConvertImageWizard before a picture is set', () => {
  it('holds the drop zone on step 1, every later step shut and Next off with why, Compare off until the beads (ticket 1353)', async () => {
    const { wrapper } = open()
    const words = en.convertImage.wizard
    expect(wrapper.find('[data-testid="convert-drop-zone"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="convert-panel-title"]').text()).toBe('1 · Picture')
    expect(wrapper.get('[data-testid="convert-no-picture"]').text()).toBe(words.steps.nothingToSet)
    expect(wrapper.get('[data-testid="convert-result-none"]').text()).toBe(words.steps.noPicture)
    for (const step of CONVERT_STEPS.slice(1)) expect(isOff(wrapper, `convert-step-${step}`), step).toBe(true)
    expect(isOff(wrapper, 'convert-next')).toBe(true)
    expect(isOff(wrapper, 'convert-back')).toBe(true)
    expect(wrapper.get('[data-testid="convert-step-note"]').text()).toBe(words.addPictureFirst)
    expect(isOff(wrapper, 'convert-compare')).toBe(true)

    await go(wrapper, 'colorByColor')
    expect(wrapper.get('[data-testid="convert-panel-title"]').text()).toBe('1 · Picture')
  })

  it('says what pictures work behind an Info button in the drop zone, and names the picture once one is set', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')
    const { wrapper } = open()
    expect(infoBody(wrapper, 'convert-picture-note')).toBe(imageLimitsText('en', en.convertImage.wizard.pictureNote, { pasteKey: 'Ctrl+V' }))

    await chooseFile(wrapper, picture())

    expect(wrapper.find('[data-testid="convert-drop-zone"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="convert-panel-title"]').text()).toBe('2 · Crop')
    expect(wrapper.get('[data-testid="convert-picture-size"]').text()).toBe('4×2 px')
    vi.restoreAllMocks()
  })

  it('says the picture’s own size when a large one was read smaller, and turns it with the picture (ticket 0931)', async () => {
    const readSmaller: ReadPicture = { ...redAndWhite(), ownSize: { width: 5472, height: 2736 } }
    const { wrapper } = open({ decodeImage: async () => readSmaller })
    await chooseFile(wrapper, picture('IMG_2041.jpeg', 'image/jpeg'))

    expect(wrapper.find('[data-testid="convert-image-error"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="convert-picture-size"]').text()).toBe('5472×2736 px')
    await wrapper.get('[data-testid="convert-turn"]').trigger('click')
    expect(wrapper.get('[data-testid="convert-picture-size"]').text()).toBe('2736×5472 px')
  })
})

describe('ConvertImageWizard regions (ticket 0995)', () => {
  it('names each section of the panel and the result, so a screen reader can go to them', async () => {
    const { wrapper } = open({ file: picture() })
    await flushPromises()
    await go(wrapper, 'grid')
    const words = en.convertImage.wizard
    const named = wrapper.get('[data-testid="convert-panel"]').findAll('section[aria-label], [role="region"][aria-label]')
    expect(named.map((region) => region.attributes('aria-label'))).toEqual([words.beadAndTechnique, words.grid.size, words.resultLabel])
    expect(named.at(-1)!.attributes('data-testid')).toBe('convert-foot')
  })
})

describe('ConvertImageWizard the steps and their footer (ticket 1353)', () => {
  const title = (wrapper: VueWrapper) => wrapper.get('[data-testid="convert-panel-title"]').text()
  const press = async (wrapper: VueWrapper, testid: string) => {
    await wrapper.get(`[data-testid="${testid}"]`).trigger('click')
    await flushPromises()
  }

  it('walks the six steps with Next and Back, each panel headed by its number, name and line', async () => {
    const { wrapper } = open()
    await chooseFile(wrapper, picture())
    const names = en.convertImage.wizard.steps.names
    for (const [at, step] of CONVERT_STEPS.entries()) {
      if (at < 2) continue
      await press(wrapper, 'convert-next')
      expect(title(wrapper)).toBe(`${at + 1} · ${names[step]}`)
      expect(wrapper.get('[data-testid="convert-panel-line"]').text()).toBe(en.convertImage.wizard.steps.lines[step])
      expect(wrapper.get(`[data-testid="convert-step-${step}"]`).attributes('aria-current')).toBe('step')
    }
    expect(wrapper.find('[data-testid="convert-next"]').exists()).toBe(false)
    await press(wrapper, 'convert-back')
    expect(title(wrapper)).toBe(`5 · ${names.colors}`)
  })

  it('shows the file and its size before the beads, then the grid and its colors, with the beads needed on the last step', async () => {
    const { wrapper } = open()
    await chooseFile(wrapper, picture())
    const result = () => wrapper.get('[data-testid="convert-result"]').text()
    expect(result()).toBe('fox.png · 4×2 px')
    await go(wrapper, 'background')
    expect(result()).toBe('16×8 beads · 2 colors')
    expect(wrapper.find('[data-testid="convert-result-beads"]').exists()).toBe(false)
    await go(wrapper, 'colorByColor')
    expect(wrapper.get('[data-testid="convert-result-beads"]').text()).toContain('beads needed 128')
  })

  it('writes where the beads go beside Convert on the last step alone', async () => {
    const { wrapper } = open({ draft: { ...cube, name: 'Spring bracelet' } })
    await chooseFile(wrapper, picture())
    expect(wrapper.find('[data-testid="convert-step-note"]').exists()).toBe(false)
    await go(wrapper, 'colorByColor')
    expect(wrapper.get('[data-testid="convert-step-note"]').text()).toBe('new Project · Spring bracelet')
    expect(wrapper.get('[data-testid="convert-image-create"]').text()).toBe(en.convertImage.wizard.steps.convert)
  })

  it('says a picture refused on a later step too (drop and paste work on every step)', async () => {
    const { wrapper } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colors')
    await wrapper.get('.convert-page').trigger('drop', { dataTransfer: { files: [picture('IMG_0001.HEIC', '')], types: ['Files'] } })
    await flushPromises()
    expect(wrapper.get('[data-testid="convert-image-error"]').text()).toBe(en.convertImage.errors.heic)
  })

  it('writes "adds to" with the Project from a reference image', async () => {
    const wizard = effectScope().run(() =>
      useConvertImageWizard({ start: { ...cube, name: 'Spring bracelet' }, decodeImage: async () => redAndWhite(), loadCatalog: async () => catalog, addsToCanvas: true }),
    )!
    const wrapper = mount(Page, { props: { wizard, readClipboardImage: async () => undefined }, attachTo: document.body })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colorByColor')
    expect(wrapper.get('[data-testid="convert-step-note"]').text()).toBe('adds to · Spring bracelet')
  })

  it('opens Colors at what the catalog gives, so no “asked, found” readout shows, and none under Exact (tickets 0928, 1339, 1386)', async () => {
    const reds = async (): Promise<PixelData> => ({ width: 3, height: 1, data: new Uint8ClampedArray([230, 55, 70, 255, 228, 55, 70, 255, 255, 255, 255, 255]) })
    const { wrapper, wizard } = open({ draft: delica, decodeImage: reds })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colors')
    await flushPromises()
    // Three sampled shades, but Delica has one code for them all: one is the most the slider offers, and it opens there.
    expect(wrapper.find('[data-testid="bead-choice-readout"]').exists()).toBe(false)
    wizard.setSource('exact')
    await flushPromises()
    expect(wrapper.find('[data-testid="bead-choice-reason"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="bead-choice-readout"]').exists()).toBe(false)
  })

  it('lets a screen reader hear the result once, after a change settles', async () => {
    const { wrapper, wizard } = open()
    await chooseFile(wrapper, picture())
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await go(wrapper, 'background')
    const heard = () => wrapper.get('[data-testid="convert-result-heard"]')
    expect(heard().attributes('role')).toBe('status')
    vi.advanceTimersByTime(1000)
    await flushPromises()
    expect(heard().text()).toBe('16×8 beads · 2 colors')
    wizard.setWidth(24)
    await flushPromises()
    vi.advanceTimersByTime(100)
    expect(heard().text()).toBe('16×8 beads · 2 colors')
    vi.advanceTimersByTime(1000)
    await flushPromises()
    expect(heard().text()).toBe('24×12 beads · 2 colors')
    vi.useRealTimers()
  })

  it('keeps a color left out when an earlier step changes and the beads are made again', async () => {
    const { wrapper, wizard } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colorByColor')
    await wrapper.get('[data-picture-hex~="#ffffff"] [data-testid="found-color-empty"]').trigger('click')
    await go(wrapper, 'grid')
    wizard.setWidth(16)
    await go(wrapper, 'colorByColor')
    expect(wizard.emptyColorCount.value).toBe(1)
  })

  it('keeps a replaced color after back to Grid and forward again (ticket 1356)', async () => {
    const { wrapper, wizard } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colorByColor')
    wizard.setChoice(['#ffffff'], { kind: 'remap', target: { hex: '#00ff00' } })
    await go(wrapper, 'grid')
    wizard.setWidth(16)
    await go(wrapper, 'colorByColor')
    expect(wrapper.get('[data-picture-hex~="#ffffff"] [data-testid="found-color-source"]').text()).toContain(en.convertImage.wizard.remapped)
  })
})

describe('ConvertImageWizard help lines by device (ticket 0846)', () => {
  const realMatchMedia = window.matchMedia
  function onDevice(media: Record<string, boolean>, userAgent: string) {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
    window.matchMedia = fakeMatchMedia(media).matchMedia
    resetKeyHintsDevice()
  }
  afterEach(() => {
    window.matchMedia = realMatchMedia
    vi.restoreAllMocks()
    resetKeyHintsDevice()
  })
  const emptyLines = (wrapper: VueWrapper) => ['.convert-drop__title-text', '.convert-drop__line'].map((line) => wrapper.get(line).text())

  it('names ⌘V on an Apple keyboard, in the drop zone and its Info', () => {
    onDevice({ '(any-pointer: fine) and (any-hover: hover)': true }, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)')
    const { wrapper } = open()
    expect(emptyLines(wrapper)).toEqual(['Drop a picture here', 'or paste one with ⌘V'])
    expect(infoBody(wrapper, 'convert-picture-note')).toContain('paste one with ⌘V.')
  })

  it('offers nothing to drop on touch: where the picture shows and the ways in, Take photo among them', () => {
    onDevice({ '(pointer: coarse)': true }, 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)')
    const { wrapper } = open()
    expect(emptyLines(wrapper)).toEqual(['Your picture shows here', 'Choose a file, paste or take a photo'])
    expect(infoBody(wrapper, 'convert-picture-note')).toBe(imageLimitsText('en', en.convertImage.wizard.pictureNoteTouch))
    expect(wrapper.find('[data-testid="convert-take-photo"]').exists()).toBe(true)
  })
})

describe('ConvertImageWizard ways in', () => {
  it('reads a picture handed over at opening, as one dropped or pasted on the app', async () => {
    const { wrapper, decodeImage } = open({ file: picture('pasted.png') })
    await flushPromises()

    expect(decodeImage).toHaveBeenCalledOnce()
    expect(wrapper.get('[data-testid="convert-file-name"]').text()).toBe('pasted.png')
  })

  it('takes a picture dropped on the page', async () => {
    const { wrapper } = open()
    await wrapper.get('.convert-page').trigger('drop', { dataTransfer: { files: [picture('dropped.png')], types: ['Files'] } })
    await flushPromises()

    expect(wrapper.get('[data-testid="convert-file-name"]').text()).toBe('dropped.png')
  })

  it('gives focus to Replace, the panel\'s first control, once the first picture is read from Paste (ticket 0939)', async () => {
    const { wrapper } = open({ clipboard: picture('clipboard.png') })
    const paste = wrapper.get('[data-testid="convert-paste"]')
    ;(paste.element as HTMLElement).focus()
    await paste.trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('[data-testid="convert-panel-settings"] button:not(.icon-btn--info)').element)
  })

  it('takes a picture from Paste, and says nothing when the clipboard holds none', async () => {
    const empty = open()
    await empty.wrapper.get('[data-testid="convert-paste"]').trigger('click')
    await flushPromises()
    expect(empty.wizard.hasPicture.value).toBe(false)
    expect(empty.wrapper.find('[data-testid="convert-nothing-to-paste"]').exists()).toBe(false)
    empty.wrapper.unmount()

    const { wrapper } = open({ clipboard: picture('clipboard.png') })
    await wrapper.get('[data-testid="convert-paste"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-testid="convert-file-name"]').text()).toBe('clipboard.png')
  })

  it('takes a picture pasted with Ctrl+V anywhere on the page', async () => {
    const { wrapper } = open()
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', { value: { files: [picture('keys.png')] } })
    document.dispatchEvent(event)
    await flushPromises()

    expect(event.defaultPrevented).toBe(true)
    expect(wrapper.get('[data-testid="convert-file-name"]').text()).toBe('keys.png')
  })

  it.each([
    ['dropped', async (wrapper: VueWrapper, file: File) => {
      await wrapper.get('.convert-page').trigger('drop', { dataTransfer: { files: [file], types: ['Files'] } })
      await flushPromises()
    }],
    ['chosen', (wrapper: VueWrapper, file: File) => chooseFile(wrapper, file)],
  ])('turns a HEIC file %s away with its own message and never decodes it', async (_way, giveFile) => {
    const { wrapper, decodeImage } = open()
    await giveFile(wrapper, picture('IMG_0001.HEIC', ''))

    expect(decodeImage).not.toHaveBeenCalled()
    expect(wrapper.get('[data-testid="convert-image-error"]').text()).toBe(en.convertImage.errors.heic)
  })
})

describe('ConvertImageWizard rejections', () => {
  it.each([
    ['a picture the device has no memory to draw', new ImageConversionError('tooManyPixels'), imageLimitsText('en', en.convertImage.errors.tooManyPixels)],
    ['a corrupt file', new ImageConversionError('decodeFailed'), en.convertImage.errors.decodeFailed],
    ['an unexpected failure', new Error('something else'), en.convertImage.errors.decodeFailed],
  ])('reports %s, which only the decode can see', async (_kind, error, message) => {
    const { wrapper } = open({ decodeImage: async () => Promise.reject(error) })
    await chooseFile(wrapper, picture())
    expect(wrapper.get('[data-testid="convert-image-error"]').text()).toBe(message)
  })

  it('shows the catalog could not be read, matching to the Default Palette meanwhile', async () => {
    const { wrapper } = open({ draft: delica, loadCatalog: () => Promise.reject(new Error('offline')) })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colors')
    await matchTo(wrapper, 'miyuki-delica')
    expect(wrapper.get('[data-testid="bead-choice-failed"]').text()).toBe(en.palette.beadColors.failed)
    await go(wrapper, 'colorByColor')
    // The Default Palette is the Bead's default colors, real codes (ticket 1070): the row names the nearest one's code.
    const builtIns = defaultPalette(delica.beadId)
    const nearest = createPalette(builtIns.map((color) => color.id), codesOfColors(builtIns)).nearest('#e63746')!
    expect(wrapper.get('[data-picture-hex~="#e63746"]').text()).toContain(nearest.code)
  })

  it('keeps a picture already set when another is turned away, and clears the message once one goes through', async () => {
    const { wrapper } = open()
    await chooseFile(wrapper, picture('first.png'))
    await chooseFile(wrapper, picture('logo.svg', 'image/svg+xml'), 'convert-replace-input')

    expect(wrapper.get('[data-testid="convert-file-name"]').text()).toBe('first.png')
    expect(wrapper.find('[data-testid="convert-image-error"]').exists()).toBe(true)

    await chooseFile(wrapper, picture('second.png'), 'convert-replace-input')
    expect(wrapper.find('[data-testid="convert-image-error"]').exists()).toBe(false)
  })
})

describe('ConvertImageWizard setup', () => {
  it('works on its own copy of the form’s values: what it creates follows the page, the form’s are untouched', async () => {
    const { wrapper, draft } = open()
    const before = structuredClone(draft)
    await chooseFile(wrapper, picture())
    await go(wrapper, 'grid')
    await choosePanelOption(wrapper, 'convert-technique', 'peyote')
    await convert(wrapper)

    expect(layersView(created(wrapper)!)).toMatchObject({ technique: 'peyote', name: 'fox' })
    expect(draft).toEqual(before)
  })

  it('offers the picture’s own colors first, then every Color catalog with its size and codes, and opens on the Bead’s (tickets 0758, 1339, 1356)', async () => {
    const withCatalog = open({ draft: delica })
    await chooseFile(withCatalog.wrapper, picture())
    await go(withCatalog.wrapper, 'colors')
    const options = await sourceItems(withCatalog.wrapper)

    expect(options.map((option) => option.attributes('data-value'))).toEqual(['exact', ...colorCatalogIds()])
    expect(options[0]!.text()).toBe(en.convertImage.wizard.exact)
    const chosen = options.find((option) => option.attributes('aria-current') === 'true')!
    expect(chosen.attributes('data-value')).toBe('miyuki-delica')
    expect(chosen.text()).toBe(`Miyuki Delica 11/0${catalog.codes.length}`)
    expect(withCatalog.wrapper.get('[data-testid="bead-choice-source"]').text()).toBe('Miyuki Delica 11/0')
  })

  it('says what each choice does behind an Info button, and under Exact that a color is one bead color (tickets 0758, 0894, 1356)', async () => {
    const { wrapper } = open({ draft: delica })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colors')
    const words = en.convertImage.wizard
    const note = () => infoBody(wrapper, 'bead-choice-source-info')
    const hint = () => infoBody(wrapper, 'bead-choice-colors-info')

    expect(note()).toBe(`${fillBlanks(words.beadPaletteNotePhotos, { catalog: 'Miyuki Delica', size: '11/0' })} ${words.finish.note}`)
    expect(hint()).toBe(fillBlanks(words.colorsHint, { n: '1' }))
    expect(wrapper.get('[data-testid="bead-choice-codes"]').text()).toBe('1 bead color in size 11/0')
    await matchTo(wrapper, 'exact')
    expect(note()).toBe(words.exactNote)
    expect(hint()).toBe(fillBlanks(words.colorsHintExact, { n: '2' }))
    expect(wrapper.get('[data-testid="bead-choice-source"]').text()).toBe(words.exactShort)
    expect(wrapper.find('[data-testid="bead-choice-codes"]').exists()).toBe(false)
  })

  it('says the Bead palette’s colors are approximate while its catalog has no measured color, and were read from the maker’s photographs once it has (ticket 0886)', async () => {
    const generated: ColorCatalog = { id: 'miyuki-delica', codes: catalog.codes.map((entry) => ({ ...entry, hex: undefined })) }
    const { wrapper } = open({ draft: delica, loadCatalog: async () => generated })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colors')
    const words = en.convertImage.wizard

    expect(infoBody(wrapper, 'bead-choice-source-info')).toContain(fillBlanks(words.beadPaletteNote, { catalog: 'Miyuki Delica', size: '11/0' }))
    expect(infoBody(wrapper, 'bead-choice-source-info')).not.toContain('photographs')
    // The "becomes" swatch is dashed for a generated code only (ticket 0905), plain for one whose color was read.
    await go(wrapper, 'colorByColor')
    expect(wrapper.find('.found-color .bead-swatch-chip--approximate').exists()).toBe(true)
    const measured = open({ draft: delica })
    await chooseFile(measured.wrapper, picture())
    await go(measured.wrapper, 'colorByColor')
    expect(measured.wrapper.find('.found-color .bead-swatch-chip--approximate').exists()).toBe(false)
    expect(measured.wrapper.find('.found-color .bead-swatch-chip').exists()).toBe(true)
  })

  it('matches the found colors to the Bead’s colors at first, and heads their table From picture, Becomes, Beads, Change, Empty (tickets 0758, 0863)', async () => {
    const { wrapper } = open({ draft: delica })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colorByColor')
    const words = en.convertImage.wizard

    // A Bead color has no source line: its code says it is a bead (ticket 0966).
    expect(wrapper.find('[data-picture-hex~="#e63746"] [data-testid="found-color-source"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-testid="found-colors-header"] span').map((cell) => cell.text())).toEqual([
      words.fromPicture,
      words.becomes,
      words.beadsColumn,
      words.change,
      words.empty,
    ])
  })

  it('names the bead a found color becomes by its code and name, with its hex in a Tooltip (ticket 0760)', async () => {
    const { wrapper } = open({ draft: delica })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colors')
    await matchTo(wrapper, 'miyuki-delica')
    await go(wrapper, 'colorByColor')
    const label = wrapper.get('[data-testid="found-color"] [data-testid="found-color-name"]')

    expect(label.get('[data-testid="color-label"]').text()).toBe('DB723 Opaque Red')
    expect(label.get('[role="tooltip"]').text()).toBe('#D02030')
  })

  it('changes a found color with the palette icon, which opens the colour popover’s body: Keep exact, the new Palette, Bead colors (ticket 0758)', async () => {
    const { wrapper } = open({ draft: delica })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colorByColor')
    const row = wrapper.get('[data-testid="found-color"]')
    const change = row.get('[data-testid="found-color-remap"]')

    expect(change.find('[data-icon="palette"]').exists()).toBe(true)
    await change.trigger('click')

    expect(row.find('[data-testid="found-color-picker"]').exists()).toBe(true)
    expect(row.find('[data-testid="color-popover-close"]').exists()).toBe(true)
    expect(row.find('[data-testid="found-color-keep-exact"]').exists()).toBe(true)
    expect(row.text()).toContain(en.convertImage.wizard.newPalette)
    expect(row.find('[data-testid="bead-colors-toggle"]').text()).toContain('Miyuki Delica 11/0')
    await row.get('[data-testid="color-popover-close"]').trigger('click')
    expect(row.find('[data-testid="found-color-picker"]').exists()).toBe(false)
  })

  it('remaps a found color through the Bead colors list with its filter rows (ticket 0713)', async () => {
    const { wrapper } = open({ draft: delica })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colorByColor')
    const row = wrapper.get('[data-testid="found-color"]')

    await row.get('[data-testid="found-color-remap"]').trigger('click')
    await row.get('[data-testid="bead-colors-toggle"]').trigger('click')

    expect(row.findAll('[data-testid="bead-colors-family"]').map((button) => button.attributes('aria-label'))).toEqual(['Red, 1'])
    expect(row.findAll('[data-testid="bead-colors-finish"]').map((button) => button.attributes('aria-label'))).toEqual(['Opaque, 1'])
  })
})

describe('ConvertImageWizard Convert', () => {
  it('makes the Project of the picture from the footer, a small picture at the fewest beads its short side takes, in the Bead’s colors', async () => {
    const { wrapper } = open({ draft: delica })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colors')
    await matchTo(wrapper, 'miyuki-delica')
    await convert(wrapper)

    const project = created(wrapper)!
    // A 4 × 2 px picture has at least 8 Delica 11/0 down its short side: 20 × 8 beads.
    expect(frameOf(project)).toMatchObject({ columns: 20, rows: 8 })
    expect(frameGrid(project)[0]![0]!.color).toBe('#d02030')
    expect(project.paletteCodes).toMatchObject({ '#d02030': { catalog: 'miyuki-delica', code: 'DB723' } })
  })

  it('leaves a found color set to empty without beads', async () => {
    const { wrapper } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colorByColor')
    const white = wrapper.findAll('[data-testid="found-color"]').find((row) => row.attributes('data-picture-hex')!.split(' ').includes('#ffffff'))!
    await white.get('[data-testid="found-color-empty"]').trigger('click')
    expect(white.get('[data-testid="found-color-name"]').text()).toBe(en.convertImage.wizard.empty)

    await convert(wrapper)
    const grid = frameGrid(created(wrapper)!)
    expect(grid[0]!.at(-1)!.color).toBeNull()
    expect(grid[0]![0]!.color).not.toBeNull()
  })
})

describe('ConvertImageWizard Color by color rows (ticket 0863)', () => {
  it('gives one row to colors that become one bead color, its count the popover’s, and Empty takes it (ticket 1386)', async () => {
    // Red and white both become the catalog's one code, DB723: the Colors step opens at 1, the row is the merged color's.
    const { wrapper } = open({ draft: delica })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colorByColor')
    const rows = () => wrapper.findAll('[data-testid="found-color"]')

    expect(rows()).toHaveLength(1)
    expect(rows()[0]!.get('[role="group"]').attributes('aria-label')).toContain('to DB723 Opaque Red, 160 beads')
    expect(wrapper.get('[data-testid="convert-found-count"]').text()).toBe('1 color')

    await rows()[0]!.get('[data-testid="found-color-empty"]').trigger('click')
    expect(rows()).toHaveLength(1)
    expect(wrapper.get('[data-testid="convert-found-count"]').text()).toBe('0 colors · 1 empty')
  })
})

describe('ConvertImageWizard Color by color’s hover (ticket 1356)', () => {
  const rowOf = (wrapper: VueWrapper, hex: string) => wrapper.get(`[data-picture-hex~="${hex}"] .found-color__row`)
  async function opened() {
    const opening = open()
    await chooseFile(opening.wrapper, picture())
    await go(opening.wrapper, 'colorByColor')
    const { columns, rows } = opening.wizard.previewGrid.value!
    return { ...opening, marked: () => opening.wizard.highlightedBeads.value?.reduce((sum, bead) => sum + bead, 0), beads: columns * rows }
  }

  it('marks the pointed-at color’s beads and rims them over the preview, until the pointer leaves', async () => {
    const { wrapper, wizard, marked, beads } = await opened()
    expect(wrapper.find('[data-testid="convert-patches"]').exists()).toBe(false)

    await rowOf(wrapper, '#ffffff').trigger('pointerenter', { pointerType: 'mouse' })
    expect(marked()).toBeGreaterThan(0)
    expect(marked()).toBeLessThan(beads)
    expect(wrapper.find('[data-testid="convert-patches"]').exists()).toBe(true)

    await rowOf(wrapper, '#ffffff').trigger('pointerleave', { pointerType: 'mouse' })
    expect(wizard.highlightedBeads.value).toBeUndefined()
    expect(wrapper.find('[data-testid="convert-patches"]').exists()).toBe(false)
  })

  it('still rims where a left-out color was', async () => {
    const { wrapper, marked } = await opened()
    await rowOf(wrapper, '#ffffff').trigger('pointerenter', { pointerType: 'mouse' })
    const before = marked()
    await wrapper.get('[data-picture-hex~="#ffffff"] [data-testid="found-color-empty"]').trigger('click')
    await rowOf(wrapper, '#ffffff').trigger('pointerenter', { pointerType: 'mouse' })
    expect(marked()).toBe(before)
  })

  it('waits for a held finger on touch, not a tap, and lets go with it', async () => {
    const { wrapper, wizard, marked } = await opened()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const row = rowOf(wrapper, '#ffffff')

    await row.trigger('pointerenter', { pointerType: 'touch' })
    await row.trigger('pointerdown', { pointerType: 'touch' })
    vi.advanceTimersByTime(TOOLTIP_HOLD_MS - 1)
    expect(wizard.highlightedBeads.value).toBeUndefined()
    vi.advanceTimersByTime(1)
    expect(marked()).toBeGreaterThan(0)
    await row.trigger('pointerup', { pointerType: 'touch' })
    expect(wizard.highlightedBeads.value).toBeUndefined()
    vi.useRealTimers()
  })

  it('follows a keyboard’s focus, staying while it moves between the row’s buttons', async () => {
    const { wrapper, wizard, marked } = await opened()
    const row = rowOf(wrapper, '#ffffff')
    const [change, empty] = ['remap', 'empty'].map((name) => row.get(`[data-testid="found-color-${name}"]`))
    vi.spyOn(change!.element, 'matches').mockReturnValue(true)

    await change!.trigger('focusin')
    expect(marked()).toBeGreaterThan(0)
    await change!.trigger('focusout', { relatedTarget: empty!.element })
    expect(marked()).toBeGreaterThan(0)
    await empty!.trigger('focusout', { relatedTarget: null })
    expect(wizard.highlightedBeads.value).toBeUndefined()
  })

  it('goes with the step', async () => {
    const { wrapper, wizard } = await opened()
    await rowOf(wrapper, '#ffffff').trigger('pointerenter', { pointerType: 'mouse' })
    await go(wrapper, 'colors')
    await go(wrapper, 'colorByColor')
    expect(wizard.highlightedBeads.value).toBeUndefined()
  })
})

describe('ConvertImageWizard preview zoom (ticket 0650)', () => {
  const zoomLevel = (wrapper: VueWrapper) => wrapper.get('[data-testid="convert-zoom-level"]').text()
  function press(key: string) {
    const event = new KeyboardEvent('keydown', { key, ctrlKey: true, cancelable: true })
    window.dispatchEvent(event)
    return event
  }

  it('zooms the preview with Ctrl/⌘ + plus, minus and 0, the zoom chip on the bar only while zoomed in (ticket 0896)', async () => {
    const { wrapper } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'grid')
    expect(wrapper.find('[data-testid="convert-zoom-chip"]').exists()).toBe(false)

    expect(press('+').defaultPrevented).toBe(true)
    await flushPromises()
    expect(zoomLevel(wrapper)).toBe('150%')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '=', metaKey: true }))
    await flushPromises()
    expect(zoomLevel(wrapper)).toBe('200%')
    press('-')
    await flushPromises()
    expect(zoomLevel(wrapper)).toBe('150%')
    expect(press('0').defaultPrevented).toBe(true)
    await flushPromises()
    expect(wrapper.find('[data-testid="convert-zoom-chip"]').exists()).toBe(false)

    press('+')
    await flushPromises()
    await wrapper.get('[data-testid="convert-zoom-fit"]').trigger('click')
    expect(wrapper.find('[data-testid="convert-zoom-chip"]').exists()).toBe(false)
  })

  it('names the zoom chip’s buttons as the Canvas strip does, and says why one at its limit is off', async () => {
    const { wrapper } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'grid')
    press('+')
    await flushPromises()
    expect(wrapper.get('[data-testid="convert-zoom-out"]').attributes('aria-label')).toBe(en.canvas.zoomOutLabel)
    const zoomIn = wrapper.get('[data-testid="convert-zoom-in"]')
    expect(zoomIn.attributes('aria-label')).toBe(en.canvas.zoomInLabel)

    // Five more presses climb the preview's seven zoom stops to the top.
    for (let step = 0; step < 5; step += 1) press('+')
    await flushPromises()
    expect(zoomIn.attributes('aria-disabled')).toBe('true')
    const trigger = new DOMWrapper(zoomIn.element.closest('.app-tooltip')!)
    await trigger.trigger('pointerenter', { pointerType: 'mouse' })
    expect(trigger.get('.app-tooltip__body').text()).toBe(en.tooltips.zoomInLimit)
  })

  it('leaves the keys alone once the page is gone', async () => {
    const { wrapper } = open()
    await chooseFile(wrapper, picture())
    wrapper.unmount()
    expect(press('+').defaultPrevented).toBe(false)
  })
})

describe('ConvertImageWizard the floating bar (tickets 0780, 0896)', () => {
  const tool = (wrapper: VueWrapper, name: string) => wrapper.get(`[data-testid="convert-tool-${name}"]`)
  const box = (wrapper: VueWrapper) => wrapper.get('[data-testid="convert-image-box"]')
  const chip = (wrapper: VueWrapper) => wrapper.find('[data-testid="convert-chip"]')
  afterEach(() => vi.useRealTimers())

  it('holds Compare alone before the beads, then the step’s own tool beside it (ticket 1353)', async () => {
    const { wrapper } = open()
    await chooseFile(wrapper, picture())
    const words = en.convertImage.wizard
    const names = () => wrapper.get('[data-testid="convert-preview-tools"]').findAll('button').map((button) => button.attributes('aria-label') || button.text())
    const picturePair = [words.turn, words.flipLeftRight]
    expect(names()).toEqual([...picturePair, words.compare])
    expect(isOff(wrapper, 'convert-compare')).toBe(true)
    await go(wrapper, 'background')
    expect(names()).toEqual([...picturePair, words.backgroundTool, words.compare])
    expect(isOff(wrapper, 'convert-compare')).toBe(false)
    await go(wrapper, 'colors')
    expect(names()).toEqual([...picturePair, words.compare])
    await go(wrapper, 'colorByColor')
    expect(names()).toEqual([...picturePair, words.makeEmpty, words.compare])
  })

  it('turns the picture and flips it from the floating bar, on every step (ticket 1361)', async () => {
    const { wrapper, wizard } = open()
    await chooseFile(wrapper, picture())
    for (const step of CONVERT_STEPS) {
      await go(wrapper, step)
      const bar = wrapper.get('[data-testid="convert-preview-tools"]')
      const width = wizard.image.value!.width
      await bar.get('[data-testid="convert-turn"]').trigger('click')
      expect(wizard.image.value!.width).not.toBe(width)
      const flip = bar.get('[data-testid="convert-flip"]')
      expect(flip.attributes('aria-label')).toBe(en.convertImage.wizard.flipLeftRight)
      const unflipped = wizard.image.value
      await flip.trigger('click')
      expect(wizard.image.value).not.toBe(unflipped)
    }
  })

  it('makes a color empty with Leave a color out’s tap, and brings it back with a tap on its empty place, in step with Color by color', async () => {
    const { wrapper, wizard } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colorByColor')
    expect(box(wrapper).attributes('style')).not.toContain('cursor')
    await tool(wrapper, 'make-empty').trigger('click')

    expect(tool(wrapper, 'make-empty').attributes('aria-pressed')).toBe('true')
    expect(box(wrapper).attributes('style')).toContain('cursor: url(')
    expect(chip(wrapper).text()).toBe(en.convertImage.wizard.bandMakeEmpty)
    wizard.toggleEmptyAtBead(0)
    await flushPromises()
    expect(wizard.emptyColorCount.value).toBe(1)
    const red = wrapper.findAll('[data-testid="found-color"]').find((row) => row.attributes('data-picture-hex')!.split(' ').includes('#e63746'))!
    expect(red.get('[data-testid="found-color-name"]').text()).toBe(en.convertImage.wizard.empty)

    wizard.toggleEmptyAtBead(0)
    await flushPromises()
    expect(wizard.emptyColorCount.value).toBe(0)
    // Pressed again, the tool is off.
    await tool(wrapper, 'make-empty').trigger('click')
    expect(tool(wrapper, 'make-empty').attributes('aria-pressed')).toBe('false')
  })

  it('takes the Background tool’s steps back with the step’s Undo, Redo and Start over (ticket 0787)', async () => {
    const { wrapper, wizard } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'background')
    const found = () => wrapper.get('[data-testid="convert-background-found"]').text()
    // Two flat colors are flat art, which opens at 0.
    expect(found()).toBe('found · 0% of the picture')
    wizard.setTolerance(10)

    await tool(wrapper, 'background').trigger('click')
    await flushPromises()
    expect(tool(wrapper, 'background').attributes('aria-pressed')).toBe('true')
    expect(wrapper.get('[data-testid="convert-background-tool-line"]').text()).toBe(en.convertImage.wizard.bandBackground)
    expect(wrapper.find('[data-testid="convert-reset-marks"]').exists()).toBe(false)
    expect(found()).toBe('found · 100% of the picture')

    // Both halves touch the edge, so all is found; a step on the white half keeps it.
    const at = wizard.previewGrid.value!
    wizard.beginMark(at.columns + 3)
    wizard.endMark()
    await flushPromises()
    expect(found()).toBe('found · 50% of the picture')
    expect(wrapper.get('[data-testid="convert-redo"]').attributes('aria-disabled')).toBe('true')
    await wrapper.get('[data-testid="convert-undo"]').trigger('click')
    expect(found()).toBe('found · 100% of the picture')
    await wrapper.get('[data-testid="convert-redo"]').trigger('click')
    expect(found()).toBe('found · 50% of the picture')
    await wrapper.get('[data-testid="convert-reset-marks"]').trigger('click')
    expect(found()).toBe('found · 100% of the picture')
    await wrapper.get('[data-testid="convert-undo"]').trigger('click')
    expect(found()).toBe('found · 50% of the picture')

    // Leaving the step turns the tool off and keeps what was decided.
    await go(wrapper, 'colors')
    expect(wizard.tool.value).toBeUndefined()
    expect(wizard.hasMarks.value).toBe(true)
  })

  it('shows the picture in the beads’ place while Compare is held past 300 ms, with its chip, and leaves Compare as it was', async () => {
    const { wrapper } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colors')
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const compare = wrapper.get('[data-testid="convert-compare"]')
    const canvas = () => wrapper.get('[data-testid="convert-image-canvas"]')

    await compare.trigger('pointerdown', { button: 0 })
    vi.advanceTimersByTime(300)
    await flushPromises()
    expect(canvas().attributes('data-comparing')).toBe('true')
    expect(canvas().attributes('aria-label')).toBe(en.convertImage.wizard.comparePictureName)
    expect(chip(wrapper).text()).toBe('picture · let go to see the beads')
    await compare.trigger('pointerup')
    await compare.trigger('click')
    expect(canvas().attributes('data-comparing')).toBeUndefined()
    expect(chip(wrapper).exists()).toBe(false)
    expect(compare.attributes('aria-pressed')).toBe('false')
  })

})

describe('ConvertImageWizard Compare, the picture beside the beads (ticket 0909)', () => {
  const chips = (wrapper: VueWrapper) => wrapper.findAll('[data-testid="convert-chip"]').map((chip) => [chip.attributes('data-half'), chip.text()])
  const halves = (wrapper: VueWrapper) => wrapper.findAll('[data-testid^="convert-half-"]').map((half) => half.attributes('data-testid'))
  const realMatchMedia = window.matchMedia
  afterEach(() => {
    window.matchMedia = realMatchMedia
    vi.useRealTimers()
  })

  it('puts the picture beside the beads on a press, named together, until pressed again', async () => {
    const { wrapper } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colors')
    const compare = wrapper.get('[data-testid="convert-compare"]')
    expect(halves(wrapper)).toEqual(['convert-half-beads'])

    await compare.trigger('click')
    expect(compare.attributes('aria-pressed')).toBe('true')
    expect(halves(wrapper)).toEqual(['convert-half-picture', 'convert-half-beads'])
    expect(chips(wrapper)).toEqual([['picture', 'picture'], ['beads', 'beads']])
    expect(wrapper.get('[data-testid="convert-image-canvas"]').attributes('aria-label')).toBe('The picture and the beads side by side: 16×8 beads, 2 colors')
    // The panel's result line does not change with Compare.
    expect(wrapper.get('[data-testid="convert-result"]').text()).toContain('16×8 beads')

    await compare.trigger('click')
    expect(compare.attributes('aria-pressed')).toBe('false')
    expect(halves(wrapper)).toEqual(['convert-half-beads'])
    expect(chips(wrapper)).toEqual([])
  })

  it('reaches Compare’s action from the keys', async () => {
    const { wrapper } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colors')
    const compare = wrapper.get('[data-testid="convert-compare"]')
    await compare.trigger('keydown', { key: 'Enter' })
    await compare.trigger('keyup', { key: 'Enter' })
    expect(compare.attributes('aria-pressed')).toBe('true')
  })

  it('under 1024 px holds Leave a color out as an icon and Beads | Picture, a tap on Picture staying', async () => {
    const media = fakeMatchMedia({ [NARROW_CONVERTER]: true })
    window.matchMedia = media.matchMedia
    const { wrapper } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colorByColor')
    const bar = wrapper.get('[data-testid="convert-preview-tools"]')
    expect(bar.find('[data-testid="convert-compare"]').exists()).toBe(false)
    expect(bar.get('[data-testid="convert-tool-make-empty"]').attributes('aria-label')).toBe(en.convertImage.wizard.makeEmpty)
    expect(bar.get('[data-testid="convert-tool-make-empty"]').text()).toBe('')
    const show = bar.get('[data-testid="convert-show"]')
    expect(show.attributes('aria-label')).toBe('Show')
    const choice = (value: string) => show.get(`[role="radio"][data-value="${value}"]`)
    expect([choice('beads').text(), choice('beads').attributes('aria-checked')]).toEqual(['Beads', 'true'])

    await choice('picture').trigger('click')
    expect(choice('picture').attributes('aria-checked')).toBe('true')
    expect(chips(wrapper)).toEqual([['beads', 'picture']])
    expect(wrapper.get('[data-testid="convert-image-canvas"]').attributes('aria-label')).toBe(en.convertImage.wizard.comparePictureName)
    await choice('beads').trigger('click')
    expect(chips(wrapper)).toEqual([])

    // A page that widens while Picture is chosen shows the beads alone.
    await choice('picture').trigger('click')
    media.set(NARROW_CONVERTER, false)
    await flushPromises()
    expect(halves(wrapper)).toEqual(['convert-half-beads'])
    expect(wrapper.get('[data-testid="convert-compare"]').attributes('aria-pressed')).toBe('false')
  })

  it('under 1024 px shows the picture only while Picture is held, Beads staying chosen', async () => {
    window.matchMedia = fakeMatchMedia({ [NARROW_CONVERTER]: true }).matchMedia
    const { wrapper } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colors')
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const picture_ = wrapper.get('[data-testid="convert-show"] [data-value="picture"]')
    await picture_.trigger('pointerdown', { button: 0 })
    vi.advanceTimersByTime(300)
    await flushPromises()
    expect(chips(wrapper)).toEqual([['beads', 'picture · let go to see the beads']])
    await picture_.trigger('pointerup')
    await picture_.trigger('click')
    expect(chips(wrapper)).toEqual([])
    expect(picture_.attributes('aria-checked')).toBe('false')
  })
})

describe('ConvertImageWizard the crop on the picture (ticket 1341)', () => {
  /** An 80 × 40 picture, red left and white right: one pixel one bead at Width 80, 80 × 40 beads. */
  const eightyWide = async (): Promise<PixelData> => {
    const data: number[] = []
    for (let y = 0; y < 40; y += 1) for (let x = 0; x < 80; x += 1) data.push(...(x < 40 ? [230, 55, 70, 255] : [255, 255, 255, 255]))
    return { width: 80, height: 40, data: new Uint8ClampedArray(data) }
  }
  const handle = (wrapper: VueWrapper, name: string) => wrapper.get(`[data-testid="convert-crop-${name}"]`)

  it('shows the eight handles on the Crop step alone, with no Done chip', async () => {
    const { wrapper } = open({ decodeImage: eightyWide })
    await chooseFile(wrapper, picture())
    const handles = wrapper.findAll('button[data-testid^="convert-crop-"]').filter((found) => found.attributes('aria-label'))
    expect(handles.map((found) => found.attributes('aria-label'))).toEqual([
      'Crop: top-left corner', 'Crop: top edge', 'Crop: top-right corner', 'Crop: right edge',
      'Crop: bottom-right corner', 'Crop: bottom edge', 'Crop: bottom-left corner', 'Crop: left edge',
    ])
    expect(wrapper.find('[data-testid="convert-crop-done"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="convert-keep-all"]').exists()).toBe(false)
    await go(wrapper, 'grid')
    expect(wrapper.find('[data-testid="convert-crop-stage"]').exists()).toBe(false)
  })

  it('moves a focused handle a bead per arrow and ten with Shift, converting only on leaving the step', async () => {
    const { wrapper, wizard } = open({ decodeImage: eightyWide })
    await chooseFile(wrapper, picture())
    wizard.setWidth(80)
    await flushPromises()
    await handle(wrapper, 'bottomRight').trigger('keydown', { key: 'ArrowLeft', shiftKey: true })
    await handle(wrapper, 'bottomRight').trigger('keydown', { key: 'ArrowUp' })
    expect(wizard.cropShown.value).toEqual({ x: 0, y: 0, width: 70, height: 39 })
    expect(wizard.dimensions.value).toEqual({ columns: 80, rows: 40 })

    await go(wrapper, 'grid')
    expect(wizard.part.value).toEqual({ x: 0, y: 0, width: 70, height: 39 })
  })

  it('puts the handles back round the whole picture with the one Keep all chip', async () => {
    const { wrapper, wizard } = open({ decodeImage: eightyWide })
    await chooseFile(wrapper, picture())
    await handle(wrapper, 'left').trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    expect(wrapper.findAll('[data-testid="convert-keep-all"]')).toHaveLength(1)

    await wrapper.get('[data-testid="convert-keep-all"]').trigger('click')
    expect(wizard.cropShown.value).toEqual({ x: 0, y: 0, width: 80, height: 40 })
    expect(wrapper.find('[data-testid="convert-keep-all"]').exists()).toBe(false)
  })
})

describe('ConvertImageWizard Background (ticket 0780)', () => {
  /** A 6 × 6 picture: a white wall round a red square. */
  const onAWall = async (): Promise<PixelData> => {
    const data: number[] = []
    for (let y = 0; y < 6; y += 1) for (let x = 0; x < 6; x += 1) data.push(...(x > 1 && x < 4 && y > 1 && y < 4 ? [230, 55, 70, 255] : [255, 255, 255, 255]))
    return { width: 6, height: 6, data: new Uint8ClampedArray(data) }
  }

  it('finds the background first, hatched and counted, removes it only on Remove what was found, and puts it back when turned off', async () => {
    const { wrapper, wizard } = open({ decodeImage: onAWall })
    await chooseFile(wrapper, picture())
    // On the ×4 mark, each pixel whole beads.
    wizard.setWidth(24)
    await go(wrapper, 'background')
    // Flat art opens at 0: nothing found until the slider says.
    expect(wrapper.get('[data-testid="convert-background-found"]').text()).toBe('found · 0% of the picture')
    const colorsBefore = wizard.usedColorCount.value

    wizard.setTolerance(10)
    await flushPromises()
    // The wall is 32 of the 36 pixels, so 89% of the beads, however many beads a pixel makes.
    expect(wrapper.get('[data-testid="convert-background-found"]').text()).toBe('found · 89% of the picture')
    expect(wizard.usedColorCount.value).toBe(colorsBefore)

    await go(wrapper, 'colorByColor')
    expect(wizard.usedColorCount.value).toBe(1)
    await convert(wrapper)
    const removed = frameGrid(created(wrapper)!)
    expect(removed[0]![0]!.color).toBeNull()
    expect(removed[removed.length / 2]![removed[0]!.length / 2]!.color).not.toBeNull()
  })

  it('says what Tolerance does behind an info button beside its name, its ends in full words (tickets 0817, 0863)', async () => {
    const { wrapper } = open({ decodeImage: onAWall })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'background')
    await wrapper.get('[data-testid="convert-tool-background"]').trigger('click')
    expect(wrapper.get('[data-testid="convert-tolerance-info"]').attributes('aria-label')).toBe(en.convertImage.wizard.toleranceInfoLabel)
    expect(wrapper.get('[data-testid="convert-tolerance"] .vs-ends').text()).toBe(`${en.convertImage.wizard.toleranceMin}${en.convertImage.wizard.toleranceMax}`)
  })
})

describe('ConvertImageWizard Width, size and Colors (tickets 0747, 0896)', () => {
  it('links the Grid width and Width Steppers, writing the limit’s reason where one is reached (ticket 1354)', async () => {
    const wide = async (): Promise<PixelData> => ({ width: 400, height: 200, data: new Uint8ClampedArray(400 * 200 * 4).fill(200) })
    const { wrapper } = open({ decodeImage: wide })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'grid')
    const value = (testid: string) => wrapper.get(`[data-testid="${testid}"]`).text()
    const press = async (testid: string) => {
      await wrapper.get(`[data-testid="${testid}"]`).trigger('click')
      await flushPromises()
    }
    const type = async (testid: string, text: string) => {
      await wrapper.get(`[data-testid="${testid}"] button`).trigger('click')
      const input = wrapper.get(`[data-testid="${testid}"] input`)
      await input.setValue(text)
      await input.trigger('keydown', { key: 'Enter' })
    }

    expect([value('convert-grid-width-value'), value('convert-width-value')]).toEqual(['8', '50'])
    expect(value('convert-grid-pill')).toBe('grid width · 8 px')
    // A cube is 1.5 mm.
    expect(value('convert-result')).toBe('50 × 25 beads · 7.5 × 3.8 cm')
    await type('convert-grid-width-value', '12.5')
    expect([value('convert-grid-width-value'), value('convert-width-value')]).toEqual(['12.5', '32'])
    await type('convert-width-value', '40')
    expect(value('convert-grid-width-value')).toBe('10')
    expect(wrapper.find('[data-testid="convert-grid-width-reason"]').exists()).toBe(false)

    await type('convert-grid-width-value', '999')
    expect(value('convert-grid-width-reason')).toBe('The least is 1 bead on the short side.')
    expect(value('convert-width-reason')).toBe('The least is 1 bead on the short side.')
    await type('convert-width-value', '9999')
    expect(value('convert-grid-width-reason')).toBe('The most is 1280 × 720 beads.')
    expect(value('convert-width-reason')).toBe('The most is 1280 beads across.')
    await press('convert-grid-width-more')
    expect(wrapper.find('[data-testid="convert-grid-width-reason"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="convert-height"]').exists()).toBe(false)
  })

  it('gives the width in cm linked to the width in beads, and the height in both (ticket 1362)', async () => {
    const wide = async (): Promise<PixelData> => ({ width: 400, height: 200, data: new Uint8ClampedArray(400 * 200 * 4).fill(200) })
    const { wrapper, wizard } = open({ decodeImage: wide })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'grid')
    const value = (testid: string) => wrapper.get(`[data-testid="${testid}"]`).text()
    const sizes = () => ['convert-width-value', 'convert-width-cm-value', 'convert-height-beads', 'convert-height-cm'].map(value)
    const press = async (testid: string) => {
      await wrapper.get(`[data-testid="${testid}"]`).trigger('click')
      await flushPromises()
    }
    const type = async (text: string) => {
      await wrapper.get('[data-testid="convert-width-cm-value"] button').trigger('click')
      const input = wrapper.get('[data-testid="convert-width-cm-value"] input')
      await input.setValue(text)
      await input.trigger('keydown', { key: 'Enter' })
    }

    // A cube is 1.5 mm.
    expect(sizes()).toEqual(['50', '7.5', '25', '3.8'])
    // 8.5 cm is nearest 57 beads, which are 8.55 cm.
    await press('convert-width-cm-more')
    expect(sizes()).toEqual(['57', '8.6', '28', '4.2'])
    await type('6')
    expect(sizes()).toEqual(['40', '6', '20', '3'])
    // A comma is taken too, and the field shows the true cm of the whole beads.
    await type('6,2')
    expect(sizes().slice(0, 2)).toEqual(['41', '6.2'])
    expect(wrapper.find('[data-testid="convert-width-cm-reason"]').exists()).toBe(false)

    await type('999')
    expect(sizes().slice(0, 2)).toEqual(['1280', '192'])
    expect(value('convert-width-cm-reason')).toBe('The most is 1280 beads across.')
    await type('0')
    expect(sizes().slice(0, 2)).toEqual(['2', '0.3'])
    expect(value('convert-width-cm-reason')).toBe('The least is 1 bead on the short side.')

    // The cm shown, committed as they stand, leave the Grid width as it was.
    wizard.setGridWidth(11)
    await flushPromises()
    await type(value('convert-width-cm-value'))
    expect(wizard.gridWidth.value).toBe(11)

    // A Round 11/0 bead is not square, so Turn the grid 90° changes its width across.
    wizard.beadId.value = 'toho/round/11-0'
    await flushPromises()
    const upright = value('convert-width-cm-value')
    await press('convert-turn-grid')
    expect(value('convert-width-cm-value')).not.toBe(upright)
    expect(value('convert-result')).toContain(`${value('convert-width-cm-value')} × ${value('convert-height-cm')} cm`)
  })

  it('places one bead first, then shows the whole grid and back, nudged by arrows (ticket 1354)', async () => {
    const wide = async (): Promise<PixelData> => ({ width: 400, height: 200, data: new Uint8ClampedArray(400 * 200 * 4).fill(200) })
    const { wrapper, wizard } = open({ decodeImage: wide })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'grid')
    const phase = () => wrapper.get('[data-testid="convert-grid"]').attributes('data-phase')
    const toggle = wrapper.get('[data-testid="convert-whole-grid"]')

    expect(phase()).toBe('one')
    expect(wrapper.findAll('[data-testid^="convert-grid-corner-"]').map((corner) => corner.attributes('aria-label'))).toHaveLength(4)
    const before = wizard.grid.value.oneBead
    await wrapper.get('[data-testid="convert-grid-bead"]').trigger('keydown', { key: 'ArrowRight' })
    expect(wizard.grid.value.oneBead.x).toBe(before.x + 1)
    await wrapper.get('[data-testid="convert-grid-corner-bottom-right"]').trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    expect(wizard.gridWidth.value).toBe(9)

    expect(toggle.text()).toBe('Show the whole grid')
    await toggle.trigger('click')
    expect([phase(), toggle.text()]).toEqual(['whole', 'Back to one bead'])
    const offset = wizard.grid.value.own.offset.x
    await wrapper.get('[data-testid="convert-grid-grab"]').trigger('keydown', { key: 'ArrowRight' })
    expect(wizard.grid.value.own.offset.x).toBeCloseTo(offset + 1)
    // Next works from either phase, and coming back shows the step as it was left.
    await go(wrapper, 'background')
    await go(wrapper, 'grid')
    expect(phase()).toBe('whole')
  })

  it('has the loupe for the whole one-bead phase: its corners size the bead, its rim turns the grid (ticket 1360)', async () => {
    const wide = async (): Promise<PixelData> => ({ width: 400, height: 200, data: new Uint8ClampedArray(400 * 200 * 4).fill(200) })
    const { wrapper, wizard } = open({ decodeImage: wide })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'grid')
    const loupe = () => wrapper.find('[data-testid="convert-loupe"]')

    expect(loupe().exists()).toBe(true)
    await wrapper.get('[data-testid="convert-loupe-corner-bottom-right"]').trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    expect(wizard.gridWidth.value).toBe(9)
    expect(wizard.turned.value).toBe(false)
    await wrapper.get('[data-testid="convert-loupe-turn"]').trigger('click')
    expect(wizard.turned.value).toBe(true)
    await wrapper.get('[data-testid="convert-whole-grid"]').trigger('click')
    expect(loupe().exists()).toBe(false)
  })

  it('drags the bead in the loupe at its zoom (tickets 1360, 1380)', async () => {
    const wide = async (): Promise<PixelData> => ({ width: 400, height: 200, data: new Uint8ClampedArray(400 * 200 * 4).fill(200) })
    const { wrapper, wizard } = open({ decodeImage: wide })
    await chooseFile(wrapper, picture())
    await go(wrapper, 'grid')
    const pointer = (target: EventTarget, type: string, clientX: number) =>
      target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, clientX, clientY: 0 }))
    const travel = async (testid: string) => {
      const before = wizard.grid.value.oneBead.x
      pointer(wrapper.get(`[data-testid="${testid}"]`).element, 'pointerdown', 0)
      // A fraction of a px: with no layout the stage is tiny, and a longer drag would end at the picture's edge.
      pointer(window, 'pointermove', 0.1)
      pointer(window, 'pointerup', 0.1)
      await flushPromises()
      return wizard.grid.value.oneBead.x - before
    }

    // The same travel moves the bead less far in the loupe, which magnifies it.
    const onPicture = await travel('convert-grid-bead')
    const inLoupe = await travel('convert-loupe-bead')
    expect(inLoupe).toBeGreaterThan(0)
    expect(inLoupe).toBeLessThan(onPicture)
  })

  it('locks the Grid height to the Bead until Free grid height is on, then sets it apart (ticket 1380)', async () => {
    const { wrapper, wizard } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'grid')
    const less = () => wrapper.get('[data-testid="convert-grid-height-less"]')
    expect(less().attributes('aria-disabled')).toBe('true')
    await wrapper.get('[data-testid="convert-free-height"]').trigger('click')
    expect(wizard.freeHeight.value).toBe(true)
    const before = wizard.gridHeight.value
    await less().trigger('click')
    expect(wizard.gridHeight.value).toBeLessThan(before)
    // On a focused corner ← → size the width, ↑ ↓ the height.
    const width = wizard.gridWidth.value
    const height = wizard.gridHeight.value
    await wrapper.get('[data-testid="convert-grid-corner-bottom-right"]').trigger('keydown', { key: 'ArrowDown', shiftKey: true })
    expect(wizard.gridWidth.value).toBe(width)
    expect(wizard.gridHeight.value).toBeGreaterThan(height)
    expect(wrapper.get('[data-testid="convert-grid-pill"]').text()).toMatch(/^grid [\d.]+ × [\d.]+ px$/)
  })

  it('on the Canvas’s own grid has the whole grid only, the Bead, Technique and Turn off with why (ticket 1354)', async () => {
    const { wrapper, wizard } = open()
    await chooseFile(wrapper, picture())
    wizard.setLie({ left: 0, top: 0, across: 20 })
    await go(wrapper, 'grid')

    expect(wrapper.get('[data-testid="convert-grid"]').attributes('data-phase')).toBe('whole')
    expect(wrapper.find('[data-testid="convert-grid-grab"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="convert-whole-grid"]').exists()).toBe(false)
    expect(isOff(wrapper, 'convert-turn-grid')).toBe(true)
    for (const picker of ['convert-technique', 'bead-brand', 'bead-type', 'bead-size']) {
      expect(wrapper.get(`[data-testid="${picker}"] button[aria-haspopup]`).attributes('aria-disabled'), picker).toBe('true')
    }
    expect(wrapper.get('[data-testid="convert-grid-locked"]').text()).toBe(en.convertImage.wizard.grid.locked)
    await wrapper.get('[data-testid="convert-turn-grid"]').trigger('click')
    expect(wizard.turned.value).toBe(false)
  })

  it('steps the Colors up to every color the picture has, Color by color on the next step (ticket 1356)', async () => {
    const { wrapper } = open()
    await chooseFile(wrapper, picture())
    await go(wrapper, 'colors')
    // Red and white: two colors, so the Stepper starts at its max of 2.
    expect(colorsShown(wrapper)).toBe('2')
    expect(wrapper.get('[data-testid="bead-choice-more"]').attributes('disabled')).toBeDefined()

    await stepColors(wrapper, 'fewer')
    expect(colorsShown(wrapper)).toBe('1')
    expect(wrapper.get('[data-testid="convert-result"]').text()).toContain('1 color')
    await stepColors(wrapper, 'more')
    await go(wrapper, 'colorByColor')
    expect(wrapper.findAll('[data-testid="found-color"]')).toHaveLength(2)
  })
})

describe('ConvertImageWizard Close', () => {
  // Ticket 0756: the page only asks; the shell's leave guard decides whether to ask the person.
  it('asks to close on Escape, with a picture set or not', async () => {
    const { wrapper } = open()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(wrapper.emitted('close')).toHaveLength(1)

    await chooseFile(wrapper, picture())
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(wrapper.emitted('close')).toHaveLength(2)
  })

  it('lets a press outside it through, as on the strip’s Menu', async () => {
    const { wrapper } = open()
    const outside = document.createElement('button')
    document.body.append(outside)
    const press = new PointerEvent('pointerdown', { bubbles: true, cancelable: true })
    outside.dispatchEvent(press)
    expect(press.defaultPrevented).toBe(false)
    expect(wrapper.emitted('close')).toBeUndefined()
  })
})

describe('ConvertImageWizard the match kept to chosen Finishes (ticket 0901)', () => {
  const words = en.convertImage.wizard.finish
  /** Delica's catalog with a matte and a plated code beside the opaque red. */
  const finishes: ColorCatalog = {
    id: 'miyuki-delica',
    codes: [
      ...catalog.codes,
      { code: 'DB200', family: ['White'], finish: 'opaque', wording: 'Opaque', sizes: ['11/0'], hex: '#ffffff' },
      { code: 'DB351', family: ['White'], finish: 'matte', wording: 'Matte', sizes: ['11/0'], hex: '#f4f4f0' },
      { code: 'DB378', family: ['Red'], finish: 'matte', wording: 'Matte', sizes: ['11/0'], hex: '#d02838' },
      { code: 'DB34', family: ['Gold'], finish: 'plated', wording: 'Plated', sizes: ['11/0'], hex: '#c8a040' },
    ],
  }
  async function opened() {
    const opening = open({ draft: delica, loadCatalog: async () => finishes })
    await chooseFile(opening.wrapper, picture())
    await go(opening.wrapper, 'colors')
    return opening
  }
  async function openFinish(wrapper: VueWrapper) {
    const button = wrapper.get('[data-testid="bead-choice-finish"]')
    if (button.attributes('aria-expanded') !== 'true') await button.trigger('click')
    await flushPromises()
  }
  const finishLine = (wrapper: VueWrapper, finish: string) => wrapper.get(`[data-testid="bead-choice-finish-list"] [data-testid="bead-colors-finish"][data-value="${finish}"]`)
  const codesUsed = (wrapper: VueWrapper) => wrapper.findAll('[data-testid="found-color-name"]').map((name) => name.text())
  const finishValue = (wrapper: VueWrapper) => wrapper.get('[data-testid="bead-choice-finish"]').text()
  const codesLine = (wrapper: VueWrapper) => wrapper.get('[data-testid="bead-choice-codes"]').text()
  async function untick(wrapper: VueWrapper, ...finishes: string[]) {
    await openFinish(wrapper)
    for (const finish of finishes) await finishLine(wrapper, finish).trigger('click')
    await flushPromises()
  }

  it('starts with every Finish ticked, reading All, and keeps the match to those left ticked (ticket 1356)', async () => {
    const { wrapper } = await opened()
    expect(finishValue(wrapper)).toBe(words.all)
    await openFinish(wrapper)
    const list = wrapper.get('[data-testid="bead-choice-finish-list"]')
    expect(list.findAll('[data-testid="bead-colors-finish"]').map((line) => line.attributes('aria-label'))).toEqual(['Opaque, 2', 'Matte, 2', 'Plated, 1'])
    expect(list.findAll('[data-testid="bead-colors-finish"][aria-pressed="true"]')).toHaveLength(3)
    expect(list.find('[data-testid="bead-colors-family"]').exists()).toBe(false)
    expect(codesLine(wrapper)).toBe('5 bead colors in size 11/0')

    await untick(wrapper, 'opaque', 'plated')
    expect(finishValue(wrapper)).toBe('Matte')
    expect(codesLine(wrapper)).toBe('2 bead colors in size 11/0')
    await go(wrapper, 'colorByColor')
    expect(codesUsed(wrapper).every((name) => name.startsWith('DB378') || name.startsWith('DB351'))).toBe(true)

    await go(wrapper, 'colors')
    await untick(wrapper, 'opaque')
    expect(finishValue(wrapper)).toBe('Opaque, Matte')
    await wrapper.get('[data-testid="bead-choice-finish-list"] [data-testid="bead-colors-filters-clear"]').trigger('click')
    await flushPromises()
    expect(finishValue(wrapper)).toBe(words.all)
    expect(codesLine(wrapper)).toBe('5 bead colors in size 11/0')
  })

  it('is never off: unticking the last one ticks them all again (ticket 1356)', async () => {
    const { wrapper } = await opened()
    await untick(wrapper, 'opaque', 'plated', 'matte')
    expect(finishValue(wrapper)).toBe(words.all)
    expect(codesLine(wrapper)).toBe('5 bead colors in size 11/0')
  })

  it('says why fewer colors come out when too few codes are left', async () => {
    const { wrapper } = await opened()
    await untick(wrapper, 'opaque', 'matte')

    expect(wrapper.get('[data-testid="bead-choice-reason"]').text()).toBe('1 color (only 1 code left)')
  })

  it('still opens under the picture’s own colors, saying they have none, and brings its ticks back with a catalog', async () => {
    const { wrapper, wizard } = await opened()
    await untick(wrapper, 'opaque', 'plated')

    await matchTo(wrapper, 'exact')
    await openFinish(wrapper)
    expect(isOff(wrapper, 'bead-choice-finish')).toBe(false)
    expect(wrapper.get('[data-testid="bead-choice-finish-note"]').text()).toBe(words.offExact)
    expect(finishValue(wrapper)).toContain('Matte')
    expect(wizard.finishesApplied.value).toEqual([])

    await matchTo(wrapper, 'miyuki-delica')
    await flushPromises()
    expect(wizard.finishesApplied.value).toEqual(['matte'])
  })

  it('opens Color by color’s Change picker on the converter’s Finishes, its Filters counting them', async () => {
    const { wrapper } = await opened()
    await untick(wrapper, 'plated')
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()

    await go(wrapper, 'colorByColor')
    const row = wrapper.findAll('[data-testid="found-color"]')[0]!
    await row.get('[data-testid="found-color-remap"]').trigger('click')
    await row.get('[data-testid="bead-colors-toggle"]').trigger('click')
    expect(row.get('[data-testid="bead-colors-filters-badge"]').text()).toBe('2')
    expect(row.findAll('[data-testid="bead-colors-finish"][aria-pressed="true"]').map((line) => line.attributes('data-value'))).toEqual(['opaque', 'matte'])
  })
})

describe('ConvertImageWizard Step info (ticket 1388)', () => {
  const dialog = (wrapper: VueWrapper) => wrapper.find('[data-testid="convert-step-info-dialog"]')

  it("opens the step's Step info from its Step info button, titled with the step, with Close alone", async () => {
    const { wrapper } = open({ file: picture() })
    await flushPromises()
    await go(wrapper, 'background')
    await wrapper.get('[data-testid="convert-step-info-button"]').trigger('click')
    expect(dialog(wrapper).get('h2').text()).toBe(en.convertImage.wizard.steps.names.background)
    expect(dialog(wrapper).get('[data-testid="info-dialog-overview"]').text()).toBe(en.convertImage.wizard.stepInfo.background.overview)
    expect(dialog(wrapper).find('[data-testid="info-dialog-dont-show"]').exists()).toBe(false)
    await dialog(wrapper).get('[data-testid="info-dialog-close"]').trigger('click')
    expect(dialog(wrapper).exists()).toBe(false)
  })

  it("shows each section's one text in both places: its Info Tooltip and its Step info entry", async () => {
    const { wrapper } = open({ file: picture() })
    await flushPromises()
    await go(wrapper, 'grid')
    const tooltips = ['beadAndTechnique', 'size'].map((section) => infoBody(wrapper, `convert-section-info-${section}`))
    await wrapper.get('[data-testid="convert-step-info-button"]').trigger('click')
    const entries = dialog(wrapper).findAll('[data-testid="info-dialog-entry"] p').map((entry) => entry.text())
    expect(entries).toEqual(tooltips)
    expect(entries).toEqual([en.convertImage.wizard.stepInfo.grid.beadAndTechnique, en.convertImage.wizard.stepInfo.grid.size])
  })

  it("opens Grid's by itself with Don't show again and its demo, and closed hands focus to the panel's first control", async () => {
    const { wrapper } = open({ file: picture(), gridStepInfo: true })
    await flushPromises()
    await go(wrapper, 'grid')
    expect(dialog(wrapper).find('[data-testid="info-dialog-dont-show"]').exists()).toBe(true)
    expect(dialog(wrapper).find('[data-testid="convert-grid-demo"]').exists()).toBe(true)
    await dialog(wrapper).get('[data-testid="info-dialog-close"]').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(wrapper.get('[data-testid="convert-panel-settings"] button:not(.icon-btn--info)').element)
  })

  it("keeps only Free grid height's Info among Grid's controls: the others' help is in the section texts", async () => {
    const { wrapper } = open({ file: picture() })
    await flushPromises()
    await go(wrapper, 'grid')
    const names = wrapper.findAllComponents(InfoTooltipButton).map((info) => info.props('label'))
    expect(names).not.toContain('How to set the grid')
    expect(names.filter((name) => ![en.convertImage.wizard.beadAndTechnique, en.convertImage.wizard.grid.size].includes(name))).toEqual(
      expect.arrayContaining([en.convertImage.wizard.grid.freeHeightInfoLabel]),
    )
  })
})
