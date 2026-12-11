import { computed, inject, onScopeDispose, provide, readonly, ref, shallowRef, toRaw, watch, type InjectionKey } from 'vue'
import { catalogSwatches } from '../../domain/beadSwatch'
import { BACKGROUND_TOLERANCE, backgroundShare, findBackground, withoutBackground, type BackgroundMark } from '../../domain/convertBackground'
import { brandOfColorCatalog, colorCatalogOf, DEFAULT_BEAD, findBead } from '../../domain/beads'
import { clamp } from '../../domain/clamp'
import type { ColorCatalog, Finish } from '../../domain/colorCatalog'
import {
  beadColorRows,
  builtInTargets,
  catalogSize,
  catalogTargets,
  convertFrame,
  LEAST_COLOR_BEADS,
  matchFoundColors,
  newProjectPalette,
  NO_LEAST_COLOR_BEADS,
  type ReductionRequest,
  type ColorSource,
  type FoundColorChoice,
} from '../../domain/convertColors'
import { anchorOnPart, anchorWrapped, gridSizeAsked, gridSizeRange, layGrid, onCanvas, turnedBackPoint, turnedBackRect, turnedForthPoint, seenBeadMm, type CanvasLie } from '../../domain/convertGrid'
import { flipPicture, fullCrop, partFlipped, partTurned, startingWidth, turnPicture, turnPictureBack, type PixelCrop } from '../../domain/convertSize'
import { createProjectFromImage, type CreateProjectInput } from '../../domain/createProject'
import { approximatePreviewColors, exactPreviewColors, heldColorLookup, nearestColorLookup } from '../../domain/framingPreview'
import {
  DEFAULT_MAX_IMAGE_COLORS,
  ImageConversionError,
  MAX_IMAGE_COLORS,
  MIN_IMAGE_COLORS,
  NO_COLOR,
  frameColors,
  packedToHex,
  sampleLatticePacked,
  type SamplingRule,
  validateImageFile,
  type DecodeImage,
  type ImageRejection,
  type PixelData,
} from '../../domain/imageConversion'
import { partLattice, type ImageSize } from '../../domain/imageFraming'
import type { ReducedColors } from '../../domain/imageColors'
import { framedGrid } from '../../domain/layerBeads'
import { brandColors, createPalette, defaultPalette } from '../../domain/palette'
import { pictureKind } from '../../domain/pictureKind'
import type { Grid } from '../../domain/project'
import type { ReferenceCrop } from '../../domain/referenceImage'
import { weaveSettings, type Technique, type TechniqueSettings } from '../../domain/weave'
import { createColorReductionQueue } from '../../services/colorReducer'
import { useColorReduction } from './useColorReduction'
import { useConvertCleanUp } from './useConvertCleanUp'
import { useConvertCrop } from './useConvertCrop'
import { useConvertFinishes } from './useConvertFinishes'
import { useConvertLighting } from './useConvertLighting'
import { useConvertSteps } from './useConvertSteps'

/** What the wizard needs from outside it: the New Project form's values it starts from (its own copy, spec 0645), how
 * a picture is decoded and how a Bead's Color catalog is fetched (both services, handed in by the app shell). */
export interface ConvertImageWizardDeps {
  start: CreateProjectInput
  /** The source of the colors to open on, the device's last (ticket 0893); none is Bead colors where the Bead has them. */
  startSource?: ColorSource
  /** The Finishes to keep the match to, the device's last (ticket 0901); none is every Finish. */
  startFinishes?: readonly Finish[]
  decodeImage: DecodeImage
  loadCatalog: (id: string) => Promise<ColorCatalog>
  /** Opened from the reference image's All settings (ticket 0883): the beads go on the open Project, Add to Canvas. */
  addsToCanvas?: boolean
}

/** The preview's tools (ConvertImage card DS-1, the floating bar): one or none is on. Leave a color out leaves a color out with
 * a tap; Background keeps or removes the patch under a tap or a drag (ticket 0787). The crop on the picture took Select's
 * place (ticket 0898). */
export type ConvertTool = 'make-empty' | 'background'

/** One step of the Background tool (ticket 0787) as the wizard keeps it: in picture pixels, so a new Width, Height or
 * crop replays it on the beads that then stand there. */
interface PixelMark {
  kind: BackgroundMark['kind']
  points: readonly { x: number; y: number }[]
}

/** How long a moved handle has to stay still before the colors are worked out exactly (ticket 122). */
const PAUSE_MS = 150

/** The Convert image wizard's state (spec 0645, ADR 0010; ticket 0747): its own copy of the setup, the picture, the part,
 * the Width, the colors, and the preview and Project they make. It keeps nothing (the flow keeps the last choices,
 * ticket 0893): leaving drops it all, Create reads `createProject`. Run it in an effect scope, which stops its timers. */
export function useConvertImageWizard({ start, startSource, startFinishes, decodeImage, loadCatalog, addsToCanvas = false }: ConvertImageWizardDeps) {
  // The setup, a copy of the form's: Cancel leaves the form as it was.
  const name = ref(start.name ?? '')
  const makerName = ref(start.makerName ?? '')
  const beadId = ref(start.beadId)
  const technique = ref<Technique>(start.technique)
  const settings = ref<TechniqueSettings>({ ...start.techniqueSettings })
  const techniqueSettings = computed(() => weaveSettings({ technique: technique.value, techniqueSettings: settings.value }))
  const bead = computed(() => findBead(beadId.value) ?? DEFAULT_BEAD)
  const weave = computed(() => ({ technique: technique.value, techniqueSettings: techniqueSettings.value }))

  // The picture. shallowRef: megabytes of pixels never changed in place; Turn and Flip make a new one.
  const image = shallowRef<PixelData>()
  /** The picture's own size, for the size line: a large one is read smaller (readSize, ticket 0931). Turn swaps it. */
  const pictureSize = shallowRef<ImageSize>()
  const fileName = ref('')
  const steps = useConvertSteps({ hasPicture: computed(() => !!image.value) })
  const rejection = ref<ImageRejection>()
  const reading = ref(false)
  /** The file being read, for the slow picture's line ("img_2041.jpg · 9.6 MB", ticket 0896). */
  const readingFile = shallowRef<{ name: string; bytes: number }>()
  /** Photo or flat art (ticket 0889), told again for each new picture: it sets defaults only (Width, Clean up's in 0906). */
  const kind = computed(() => (image.value ? pictureKind(image.value) : undefined))

  // The Grid step (ConvertImage card D2, ticket 1354): the Grid size, none for the part's own start; the bead the person
  // placed, none for the grid on the part's corner; whether the grid is turned, and whether the whole of it shows.
  const chosenGridSize = ref<number>()
  const anchor = shallowRef<{ x: number; y: number }>()
  const turned = ref(false)
  const wholeGrid = ref(false)
  /** Where a reference image's kept part lies on the Canvas grid, whose offset the grid then follows (ticket 1354). */
  const lie = shallowRef<CanvasLie & { kept: PixelCrop }>()

  // Colors.
  /** The Bead's own Color catalog, if it has one: the first choice of where the colors come from (ticket 1339). */
  const beadCatalogId = computed(() => colorCatalogOf(bead.value.id))
  const chosenSource = ref<ColorSource | undefined>(startSource)
  /** Where the found colors come from: the catalog or Exact chosen, else the Bead's own catalog, else the picture's own. */
  const source = computed<ColorSource>(() => chosenSource.value ?? beadCatalogId.value ?? 'exact')
  /** The Color catalog whose codes the colors may carry: the one chosen, else (under Exact) the Bead's, for a remap. */
  const catalogId = computed(() => (source.value === 'exact' ? beadCatalogId.value : source.value))
  const catalog = shallowRef<ColorCatalog>()
  const catalogState = ref<'idle' | 'loading' | 'ready' | 'failed'>('idle')
  const chosenColors = ref(DEFAULT_MAX_IMAGE_COLORS)
  const choices = shallowRef<ReadonlyMap<string, FoundColorChoice>>(new Map())

  // The preview's tools (ConvertImage card, the floating bar); Compare is the preview's own (ticket 0909).
  const tool = ref<ConvertTool>()
  // Background (tickets 0780, 1355): How much to take as the person set it, none for the picture's own start, the found
  // value for a photo and 0 (nothing) for flat art and pixel art.
  const chosenTolerance = ref<number>()
  const tolerance = computed(() => chosenTolerance.value ?? (kind.value === 'photo' ? BACKGROUND_TOLERANCE.found : 0))
  // The Background tool's steps (ticket 0787), oldest first.
  const marks = shallowRef<readonly PixelMark[]>([])
  // Whether step 4 has been left behind: what it found is then removed, and the colors are counted from what is left.
  const removes = ref(false)
  /** What was found as the slider's drag began: the beads found since are tinted while it lasts. */
  const dragFrom = shallowRef<Uint8Array>()
  // Every background decision (How much to take, a tool step, Start over) is one step of the history Undo and Redo
  // walk: what stood before each one, and what was undone, the last undone first.
  interface BackgroundDecision {
    tolerance: number | undefined
    marks: readonly PixelMark[]
  }
  const past = shallowRef<readonly BackgroundDecision[]>([])
  const undone = shallowRef<readonly BackgroundDecision[]>([])
  /** Whether the last step was a slider change: the next one joins it, so a drag is one step. */
  let lastWasTolerance = false
  const decided = (): BackgroundDecision => ({ tolerance: chosenTolerance.value, marks: marks.value })
  /** Records what stands now as the step a decision is about to change; a new decision drops what was undone. */
  function decide(isTolerance = false) {
    if (!(isTolerance && lastWasTolerance)) past.value = [...past.value, decided()]
    lastWasTolerance = isTolerance
    undone.value = []
  }
  function restore(state: BackgroundDecision) {
    chosenTolerance.value = state.tolerance
    marks.value = state.marks
    stroke = undefined
    lastWasTolerance = false
  }

  // The crop on the picture (ticket 1341): a part of the picture in its pixels, converted as if the picture had opened cropped.
  const crop = useConvertCrop({
    image,
    pixelsPerBead: () => ({ x: laid.value.cell.width, y: laid.value.cell.height }),
    onCrop: () => (anchor.value = undefined),
  })

  /** The part of the picture to weave: the whole picture, or the part the crop holds. */
  const part = computed<PixelCrop>(() => {
    const picture = image.value
    if (!picture) return { x: 0, y: 0, width: 1, height: 1 }
    return crop.cut.value ?? fullCrop(picture)
  })

  // What is converted at rest: the live part, held while a handle moves it (until it ends or pauses), so the exact
  // conversion is not redone on every move.
  const moving = ref(false)
  const restPart = shallowRef(part.value)
  let pauseTimer: ReturnType<typeof setTimeout> | undefined
  function settle() {
    clearTimeout(pauseTimer)
    pauseTimer = undefined
    restPart.value = part.value
  }
  watch(
    part,
    () => {
      if (!moving.value) return settle()
      clearTimeout(pauseTimer)
      pauseTimer = setTimeout(settle, PAUSE_MS)
    },
    { flush: 'sync' },
  )
  onScopeDispose(() => clearTimeout(pauseTimer))

  // --- The grid -----------------------------------------------------------------------------------------------------

  const gridBase = (at: PixelCrop) => ({ part: at, bead: bead.value, ...weave.value, turned: turned.value })
  /** The Grid size over a part: the one chosen, else the part's own start, held to its ends. */
  function gridOf(at: PixelCrop) {
    const base = gridBase(at)
    const range = gridSizeRange(base)
    const opening = lie.value ? lie.value.kept.width / lie.value.across : at.width / startingWidth(at, kind.value)
    const gridSize = clamp(chosenGridSize.value ?? opening, range.min, range.max)
    return { base, range, gridSize }
  }
  /** Where a part of a reference image's picture lies on the Canvas at a Grid size. */
  function canvasPlace(at: PixelCrop, gridSize: number) {
    const from = lie.value
    if (!from) return undefined
    const mm = seenBeadMm({ bead: bead.value, ...weave.value })
    return onCanvas(from, { x: (at.x - from.kept.x) / gridSize, y: (at.y - from.kept.y) / ((gridSize * mm.height) / mm.width) })
  }
  function layOver(at: PixelCrop) {
    const { base, gridSize } = gridOf(at)
    const place = canvasPlace(at, gridSize)
    return layGrid({ ...base, gridSize, ...(place ? { shift: place.shift } : { anchor: anchor.value }) })
  }
  const laid = computed(() => layOver(part.value))
  const gridNow = computed(() => gridOf(part.value))
  const dimensions = computed(() => ({ columns: laid.value.columns, rows: laid.value.rows }))

  function setGridSize(size: number) {
    chosenGridSize.value = gridSizeAsked(size, gridNow.value.range)
  }

  /** Width in beads sets the Grid size: the part's width over it. */
  function setWidth(beads: number) {
    chosenGridSize.value = clamp(part.value.width / beads, gridNow.value.range.min, gridNow.value.range.max)
  }

  /** The one bead dragged or sized: its centre, kept on the part. */
  function placeBead(centre: { x: number; y: number }) {
    anchor.value = anchorOnPart(centre, part.value)
  }

  /** The whole grid dragged or nudged by picture pixels. */
  function moveGrid(dx: number, dy: number) {
    if (lie.value) return
    const { oneBead, period } = laid.value
    anchor.value = anchorWrapped({ x: oneBead.x + oneBead.width / 2 + dx, y: oneBead.y + oneBead.height / 2 + dy }, part.value, period)
  }

  /** A new picture opens on one bead at the grid's start: nothing of the last picture's grid is kept. From a reference
   * image it lies where the first did, as many beads wide, on the Canvas's grid still. */
  function restartGrid() {
    chosenGridSize.value = undefined
    anchor.value = undefined
    const picture = image.value
    if (lie.value && picture) lie.value = { ...lie.value, kept: fullCrop(picture) }
    wholeGrid.value = !!lie.value
  }

  /** A turn or a flip moves the picture under the grid: the placed bead is let go, and a reference image's kept part
   * moves with the pixels, its beads the size they were. */
  function moveGridWith(picture: PixelData, move: typeof partTurned) {
    anchor.value = undefined
    const from = lie.value
    if (!from) return
    const kept = move(from.kept, picture)
    lie.value = { ...from, kept, across: (from.across * kept.width) / from.kept.width }
  }

  /** From a reference image (ticket 1354): the picture's kept part as the crop, the grid on the Canvas's own where the
   * picture lies, the whole of it showing. */
  function setLie(at: CanvasLie, kept?: ReferenceCrop) {
    const picture = image.value
    if (!picture) return
    const rect = kept
      ? { x: Math.round(kept.left * picture.width), y: Math.round(kept.top * picture.height), width: Math.round(kept.width * picture.width), height: Math.round(kept.height * picture.height) }
      : fullCrop(picture)
    if (kept) crop.preset(rect)
    lie.value = { ...at, kept: rect }
    chosenGridSize.value = undefined
    wholeGrid.value = true
  }

  // --- Picture ------------------------------------------------------------------------------------------------------

  /** The Background tool's steps move with the picture's pixels on a turn or a flip, undone ones too (D1: edits that
   * still apply are kept). */
  function moveMarks(move: (point: { x: number; y: number }) => { x: number; y: number }) {
    const moved = (list: readonly PixelMark[]) => list.map((mark) => ({ ...mark, points: mark.points.map(move) }))
    const decision = (state: BackgroundDecision) => ({ ...state, marks: moved(state.marks) })
    marks.value = moved(marks.value)
    past.value = past.value.map(decision)
    undone.value = undone.value.map(decision)
    settle()
  }

  /** The Background tool's steps go with a new picture: their pixels are another picture's. */
  function forgetMarks() {
    marks.value = []
    past.value = []
    undone.value = []
    settle()
  }

  /** A new picture opens on the whole, the crop never kept (ADR 0010, ticket 1341), and the steps go. */
  function restartPart() {
    crop.clear()
    forgetMarks()
  }

  /** A picture from any way in, through the one validation and decode (spec 0645): the first one sets the starting
   * proposal; a later one replaces it and keeps every other setting. A refused one leaves the picture already set. */
  async function setFile(file: File): Promise<void> {
    rejection.value = validateImageFile(file)
    if (rejection.value) return
    reading.value = true
    readingFile.value = { name: file.name, bytes: file.size }
    try {
      const decoded = await decodeImage(file)
      image.value = decoded
      pictureSize.value = decoded.ownSize ?? { width: decoded.width, height: decoded.height }
      fileName.value = file.name
      restartGrid()
      cleanUp.reset()
      lighting.reset()
      restartPart()
      chosenTolerance.value = undefined
      // The first step moves on by itself when a picture lands; on Crop the new picture takes the handles.
      if (steps.step.value === 'picture') steps.goTo('crop')
      else if (steps.step.value === 'crop') crop.enter()
    } catch (error) {
      rejection.value = error instanceof ImageConversionError ? error.reason : 'decodeFailed'
    } finally {
      reading.value = false
      readingFile.value = undefined
    }
  }

  /** Turn 90°: the picture's sides swap, before sampling; a crop turns with it, on the same piece (ticket 1341). */
  function turn() {
    const picture = image.value
    if (!picture) return
    crop.moveWith(picture, 'turn')
    moveGridWith(picture, partTurned)
    image.value = turnPicture(picture)
    if (pictureSize.value) pictureSize.value = { width: pictureSize.value.height, height: pictureSize.value.width }
    moveMarks(({ x, y }) => ({ x: picture.height - y, y: x }))
  }

  /** Flip left to right, a crop with it. */
  function flip() {
    const picture = image.value
    if (!picture) return
    crop.moveWith(picture, 'flip')
    moveGridWith(picture, partFlipped)
    image.value = flipPicture(picture)
    moveMarks(({ x, y }) => ({ x: picture.width - x, y }))
  }

  // --- The preview's beads ------------------------------------------------------------------------------------------

  /** The picture the beads are read from: turned back a quarter where the grid is turned, so rows stay the Frame's. */
  const sampledPicture = computed(() => {
    const picture = lighting.picture.value
    return picture && turned.value ? turnPictureBack(picture) : picture
  })

  /** What a part's beads are read by: the Frame's own rows and columns on the picture as sampled. */
  function samplingOf(at: PixelCrop) {
    const picture = image.value
    if (!picture) return undefined
    const { own } = layOver(at)
    const from = turned.value ? turnedBackRect(at, picture.width) : at
    const area = { x: from.x + own.offset.x, y: from.y + own.offset.y, width: own.columns * own.cell.width, height: own.rows * own.cell.height }
    return {
      area,
      pixelsPerBead: { x: own.cell.width, y: own.cell.height },
      grid: { columns: own.columns, rows: own.rows },
      pictureWidth: picture.width,
      turned: turned.value,
      ...weave.value,
    }
  }

  /** The beads over a part: each the color most of its area has at rest, its centre pixel while a handle moves, as the
   * full rule is too slow for every move (ticket 0888). */
  function sample(input: NonNullable<ReturnType<typeof samplingOf>>, rule: SamplingRule = 'area') {
    const picture = sampledPicture.value!
    const { area: part, pixelsPerBead, grid, technique, techniqueSettings } = input
    const lattice = partLattice({ image: picture, part, pixelsPerBead, dimensions: grid, technique, techniqueSettings })
    const sampled = sampleLatticePacked({ image: picture, technique, techniqueSettings, part, pixelsPerBead, lattice, rule })
    return { grid, lattice, part, pixelsPerBead, pictureWidth: input.pictureWidth, turned: input.turned, sampled }
  }
  type Sample = ReturnType<typeof sample>

  /** The Frame's bead a picture pixel falls on (by its cell, the stagger left aside: a mark seeds a patch, so a bead off
   * hardly tells), as an index into the Frame's block; none off the Frame. */
  function frameBeadAtPixel({ part: at, pixelsPerBead, grid: size, pictureWidth, turned: back }: Sample, pixel: { x: number; y: number }): number | undefined {
    const point = back ? turnedBackPoint(pixel, pictureWidth) : pixel
    const column = Math.floor((point.x - at.x) / pixelsPerBead.x)
    const row = Math.floor((point.y - at.y) / pixelsPerBead.y)
    return column >= 0 && column < size.columns && row >= 0 && row < size.rows ? row * size.columns + column : undefined
  }

  /** The picture pixel at the middle of a Frame bead's cell: how a mark remembers the bead. */
  function pixelAtFrameBead({ part: at, pixelsPerBead, grid: size, pictureWidth, turned: back }: Sample, index: number) {
    const point = { x: at.x + ((index % size.columns) + 0.5) * pixelsPerBead.x, y: at.y + (Math.floor(index / size.columns) + 0.5) * pixelsPerBead.y }
    return back ? turnedForthPoint(point, pictureWidth) : point
  }

  /** The marks on a sample's Frame, each point on the bead that now stands at its pixel. */
  function marksOn(at: Sample): BackgroundMark[] {
    return marks.value.map((mark) => ({
      kind: mark.kind,
      beads: mark.points.map((point) => frameBeadAtPixel(at, point)).filter((index): index is number => index !== undefined),
    }))
  }

  /** The Frame's own beads of a sample, row by row: what the background is found in. */
  function frameBlock(at: Sample): Int32Array {
    const { lattice, grid: size, sampled } = at
    const block = new Int32Array(size.columns * size.rows)
    for (let row = 0; row < size.rows; row += 1) {
      const from = (row + lattice.frameRow) * lattice.columns + lattice.frameColumn
      block.set(sampled.subarray(from, from + size.columns), row * size.columns)
    }
    return block
  }

  /** The background found in a sample's Frame, with the Background tool's marks over it. */
  function foundIn(at: Sample | undefined) {
    if (!at) return undefined
    const colors = frameBlock(at)
    const found = findBackground({ colors, columns: at.grid.columns, rows: at.grid.rows, tolerance: tolerance.value }, marksOn(at))
    return { found, ...backgroundShare(colors, found) }
  }

  /** A sample with the background's beads made empty places once step 4 is left, so the colors are counted from what is
   * left. */
  function removedFrom(at: Sample | undefined, background: () => NonNullable<ReturnType<typeof foundIn>>) {
    if (!at || !removes.value) return at
    const found = background()
    if (found.beads === 0) return at
    const { lattice, grid: size } = at
    const sampled = at.sampled.slice()
    for (let row = 0; row < size.rows; row += 1) {
      const from = (row + lattice.frameRow) * lattice.columns + lattice.frameColumn
      sampled.set(withoutBackground(sampled.subarray(from, from + size.columns), found.found.subarray(row * size.columns, (row + 1) * size.columns)), from)
    }
    return { ...at, sampled }
  }

  // Nothing converts before step 4 (ConvertImage card D1, D2; ticket 1354): the last beads made are held until a step
  // that shows beads asks again, and made again only if something they are read from changed.
  let made: { picture: PixelData; key: string; beads: Sample } | undefined
  const rawRest = computed(() => {
    if (!steps.showsBeads.value) return made?.beads
    const picture = sampledPicture.value
    const input = samplingOf(restPart.value)
    if (!picture || !input) return undefined
    const key = JSON.stringify(input)
    if (made?.picture !== picture || made.key !== key) made = { picture, key, beads: sample(input) }
    return made.beads
  })
  const restBackground = computed(() => foundIn(rawRest.value))
  const rest = computed(() => removedFrom(rawRest.value, () => restBackground.value!))
  /** While the slider is dragged, the beads its move has added to the found area (1 marks one). */
  const freshFound = computed(() => {
    const before = dragFrom.value
    const now = restBackground.value?.found
    if (!before || !now || before.length !== now.length) return undefined
    return now.map((found, index) => (found && !before[index] ? 1 : 0))
  })

  const hasCatalog = computed(() => !!catalogId.value)
  const builtIns = computed(() => defaultPalette(bead.value.id))
  /** The codes of the catalog in hand, in the size it is taken in (the Bead's, else its 11/0, ticket 1339). */
  const beadTargets = computed(() => (catalog.value && catalog.value.id === catalogId.value ? catalogTargets(catalog.value, bead.value.size) : []))
  /** The size the catalog's codes are taken in. */
  const catalogSizeUsed = computed(() => (catalog.value && catalog.value.id === catalogId.value ? catalogSize(catalog.value, bead.value.size) : bead.value.size))
  const finishes = useConvertFinishes({ start: startFinishes, source, sourceTargets: beadTargets })
  // Until its catalog has loaded, a catalog matches to the Bead's default colors, so the preview never shows bare pixels.
  const targets = computed(() => {
    if (source.value === 'exact') return undefined
    return beadTargets.value.length === 0 ? builtInTargets(builtIns.value) : finishes.targets.value
  })

  const frameSampled = computed(() => rest.value && frameColors(rest.value.sampled, rest.value.lattice, rest.value.grid))
  /** Every color the part has (the Colors slider's max, ConvertImage card): the distinct colors its beads sample, at
   * most MAX_IMAGE_COLORS, since a pattern of more would not be one. */
  const colorsFound = computed(() => Math.max(MIN_IMAGE_COLORS, frameSampled.value?.counts.size ?? MIN_IMAGE_COLORS))
  const colorsMax = computed(() => Math.min(MAX_IMAGE_COLORS, colorsFound.value))
  /** Whether the part has more colors than the slider offers, so the hint says so. */
  const colorsCapped = computed(() => colorsFound.value > MAX_IMAGE_COLORS)
  /** The Colors slider: 12 at first, or every color where that is fewer; a part with fewer colors pulls it down. */
  const maxColors = computed(() => clamp(chosenColors.value, MIN_IMAGE_COLORS, colorsMax.value))
  /** Fewer codes left in the Finishes on than colors asked: as many colors come out as there are codes (ticket 0901). */
  const shortOf = (count: number) => finishes.on.value && finishes.codesLeft.value > 0 && finishes.codesLeft.value < count
  const finishesShort = computed(() => shortOf(maxColors.value))
  // Lighting (ticket 0908): the picture adjusted before the sampler reads it, so Clean up and the found colors follow the
  // lit beads. At rest until the person moves a slider.
  const lighting = useConvertLighting(image)
  /** What every reduction of the part asks, whatever the count: a new one is a new setup. */
  const requestBase = computed<Omit<ReductionRequest, 'asked'>>(() => ({
    counts: frameSampled.value?.counts ?? new Map(),
    targets: targets.value,
    choices: choices.value,
    leastBeads: kind.value === 'photo' ? LEAST_COLOR_BEADS : NO_LEAST_COLOR_BEADS,
  }))
  /** What the reduction is asked for a number of colors, to the codes left where the Finishes leave fewer. */
  const requestFor = (count: number): ReductionRequest => ({ ...requestBase.value, asked: shortOf(count) ? finishes.codesLeft.value : count })
  // The picture reduced for another number of colors (the Colors reach and neighbours): off the main thread, as a noisy
  // photo's reduction takes seconds, and each count once per setup, however many ask for it (ticket 1253).
  const otherCounts = createColorReductionQueue()
  const reducedAt = new Map<number, Promise<ReducedColors>>()
  watch(
    requestBase,
    () => {
      reducedAt.clear()
      otherCounts.clear()
    },
    { flush: 'sync' },
  )
  onScopeDispose(() => otherCounts.clear())
  function reducedFor(count: number): Promise<ReducedColors> {
    const request = requestFor(count)
    const known = reducedAt.get(request.asked)
    if (known) return known
    const reduced = otherCounts.reduce({ ...request, counts: toRaw(request.counts), targets: toRaw(request.targets), choices: toRaw(request.choices) })
    reducedAt.set(request.asked, reduced)
    return reduced
  }
  // The page's own reduction runs off the main thread (ticket 1163); `reducing` shows the loading state meanwhile.
  const { reduced: sampledReduced, reducing } = useColorReduction(() => requestFor(maxColors.value))
  // Clean up (ticket 0906): stray beads and small colors, between the reduction and the beads; the found colors follow.
  const cleanUp = useConvertCleanUp({
    kind,
    raw: computed(() => frameSampled.value?.raw),
    reduced: sampledReduced,
    weave,
    match: (at, leastBeads) => matchFoundColors(at, targets.value, choices.value, leastBeads),
  })
  const reduced = cleanUp.reduced
  const found = cleanUp.found
  /** Color by color's rows: the found colors joined by the bead color they become (ticket 0863). */
  const rows = computed(() => beadColorRows(found.value))
  const grid = computed<Grid>(() => (frameSampled.value ? convertFrame(cleanUp.raw.value, reduced.value, found.value) : []))
  const held = computed(() => heldColorLookup(found.value))
  const palette = computed(() => newProjectPalette(builtIns.value, found.value, catalogId.value))

  /** Whether the part is away from where the exact conversion was made: the only time beads are approximate. */
  const approximate = computed(() => moving.value && part.value !== restPart.value)
  const live = computed(() => {
    if (!approximate.value) return rest.value
    const input = samplingOf(part.value)
    const moved = input && sample(input, 'centre')
    return removedFrom(moved, () => foundIn(moved)!)
  })

  const beadColors = computed(() => {
    const shown = live.value
    const exact = rest.value
    if (!shown || !exact) return []
    return approximate.value
      ? approximatePreviewColors(shown.sampled, held.value)
      : exactPreviewColors(exact.sampled, exact.lattice, exact.grid, grid.value, held.value)
  })

  /** The lattice as a block of beads for the Project renderer: shaped like a Project, upright, with no Row progress,
   * in its Bead's real cell. */
  const drawnProject = computed(() => {
    const shown = live.value
    if (!shown) return undefined
    const { columns, rows } = shown.lattice
    const cells: Grid = Array.from({ length: rows }, (_row, row) =>
      Array.from({ length: columns }, (_cell, column) => ({ color: beadColors.value[row * columns + column] ?? null })),
    )
    return framedGrid(cells, { ...weave.value, beadId: bead.value.id, bead: bead.value })
  })

  // --- Colors -------------------------------------------------------------------------------------------------------

  watch(
    catalogId,
    async (id) => {
      if (!id || catalog.value?.id === id) return
      catalogState.value = 'loading'
      try {
        const loaded = await loadCatalog(id)
        if (catalogId.value !== id) return
        catalog.value = loaded
        catalogState.value = 'ready'
      } catch {
        catalogState.value = 'failed'
      }
    },
    { immediate: true },
  )

  /** A choice made on a row of Color by color: every found color the row joins takes it (ticket 0863). */
  function setChoice(pictureHexes: readonly string[], choice: FoundColorChoice | undefined) {
    const next = new Map(choices.value)
    for (const pictureHex of pictureHexes) {
      if (choice) next.set(pictureHex, choice)
      else next.delete(pictureHex)
    }
    choices.value = next
  }

  /** Empty on a row: on, its found colors make no bead; pressed again, they are back to their match. */
  function toggleEmpty(pictureHexes: readonly string[]) {
    const empty = pictureHexes.every((pictureHex) => choices.value.get(pictureHex)?.kind === 'empty')
    setChoice(pictureHexes, empty ? undefined : { kind: 'empty' })
  }

  /** Leave a color out (ConvertImage card): a tap on a bead makes its bead color empty everywhere (its row of Color by color,
   * ticket 0863), and a tap on an empty place of that color brings it back. A place the background left is not a color
   * to tap. */
  function toggleEmptyAtBead(index: number) {
    const shown = live.value
    const packed = shown?.sampled[index]
    if (packed === undefined || packed === NO_COLOR) return
    // In the Frame at rest a bead shows its color after Clean up (ticket 0906).
    const at = approximate.value ? undefined : frameIndexOf(shown!, index)
    const cleaned = at === undefined ? undefined : cleanUp.raw.value[Math.floor(at / shown!.grid.columns)]?.[at % shown!.grid.columns]
    const pictureHex = reduced.value.byHex.get(cleaned ?? packedToHex(packed)) ?? nearestColorLookup(found.value.map((color) => color.pictureHex))(packed)
    const row = pictureHex && rows.value.find((candidate) => candidate.pictureHexes.includes(pictureHex))
    if (row) toggleEmpty(row.pictureHexes)
  }

  /** Pressing the tool that is on turns it off; the tools wait for a picture. */
  function setTool(next: ConvertTool | undefined) {
    tool.value = next === tool.value || !image.value ? undefined : next
  }

  // --- The Background tool's marks (ticket 0787) ----------------------------------------------------------------------

  /** The Frame's block index of a lattice bead (the preview's index), none outside the Frame. */
  function frameIndexOf(at: Sample, latticeIndex: number): number | undefined {
    const { lattice, grid: size } = at
    const row = Math.floor(latticeIndex / lattice.columns) - lattice.frameRow
    const column = (latticeIndex % lattice.columns) - lattice.frameColumn
    return row >= 0 && row < size.rows && column >= 0 && column < size.columns ? row * size.columns + column : undefined
  }

  /** The stroke being made, if any: the mark at the end of `marks`, and the last bead it took, so a pointer resting on a
   * bead adds it once. */
  let stroke: { lastBead: number } | undefined

  /** A press of the Background tool on a lattice bead (ticket 0787): a new step, keep if the bead is found and remove if
   * not, that the drag then extends. A new step drops what was undone. */
  function beginMark(latticeIndex: number) {
    const at = rawRest.value
    const index = at && frameIndexOf(at, latticeIndex)
    // A place with no color is nothing to keep or remove: no step.
    if (!at || index === undefined || at.sampled[latticeIndex] === NO_COLOR) return
    decide()
    const kind = restBackground.value?.found[index] ? 'keep' : 'remove'
    marks.value = [...marks.value, { kind, points: [pixelAtFrameBead(at, index)] }]
    stroke = { lastBead: index }
  }

  /** The drag going on over another bead: the step takes it too, in its own sense. */
  function extendMark(latticeIndex: number) {
    const at = rawRest.value
    const index = at && frameIndexOf(at, latticeIndex)
    const last = marks.value.at(-1)
    if (!stroke || !at || index === undefined || index === stroke.lastBead || !last) return
    stroke.lastBead = index
    marks.value = [...marks.value.slice(0, -1), { ...last, points: [...last.points, pixelAtFrameBead(at, index)] }]
  }

  function endMark() {
    stroke = undefined
  }

  /** Undo takes the last background decision back; Redo puts the last undone one back; Start over takes every Background
   * tool step back as one decision, so Undo puts them all back. */
  function undo() {
    const last = past.value.at(-1)
    if (!last) return
    undone.value = [decided(), ...undone.value]
    past.value = past.value.slice(0, -1)
    restore(last)
  }
  function redo() {
    const [next, ...rest] = undone.value
    if (!next) return
    past.value = [...past.value, decided()]
    undone.value = rest
    restore(next)
  }
  function resetMarks() {
    if (marks.value.length === 0) return
    decide()
    marks.value = []
  }
  watch(image, (picture) => {
    if (!picture) tool.value = undefined
  })

  // --- The steps (ticket 1353) --------------------------------------------------------------------------------------

  /** Clean up's controls open under their button on the Colors step; what it changed is ringed meanwhile. */
  const cleanUpOpen = ref(false)
  // Leaving a step keeps what it set: the crop converts on the way out, and a tool on the beads goes off with its step.
  watch(
    steps.step,
    (now, before) => {
      tool.value = undefined
      dragFrom.value = undefined
      if (steps.showsBeads.value) removes.value = now !== 'background'
      if (before === 'crop') crop.done()
      if (now === 'crop') crop.enter()
    },
    { flush: 'sync' },
  )

  /** The picture's file name without its extension: Name's placeholder, and the Name when it is left blank. */
  const fileStem = computed(() => fileName.value.replace(/\.[^.]*$/, ''))
  /** The name the Project gets, asked once (ticket 0897): the New Project form's, else the picture's file name. */
  const projectName = computed(() => name.value.trim() || fileStem.value)

  /** The Palette the remap picker shows (FoundColorRow card): the new Project's, as a Palette. */
  const remapPalette = computed(() => createPalette(palette.value.ids, palette.value.codes))
  /** The Bead colors the remap picker lists: every one of the catalog in the Bead's size, those the new Palette holds
   * marked taken. */
  const remapSwatches = computed(() => {
    if (!catalog.value || catalog.value.id !== catalogId.value) return []
    return catalogSwatches(catalog.value, catalogSize(catalog.value, bead.value.size), remapPalette.value.colors, brandColors(brandOfColorCatalog(catalog.value.id)))
  })

  /** The beads the Project would get at another number of colors, every other setting as it stands (the Colors
   * neighbours, ticket 0904): the page's own path, sampled grid, reduction, Finish cap and Clean up. */
  async function beadsAtColors(count: number): Promise<Grid> {
    if (!frameSampled.value) return []
    const reduced = await reducedFor(count)
    if (!frameSampled.value) return []
    const at = cleanUp.cleanedOf(reduced)
    return convertFrame(at.raw, at.reduced, at.found)
  }

  /** How many bead colors the beads use, counted after the match (ticket 0863): the rows not set to empty. */
  const usedColorCount = computed(() => rows.value.filter((row) => row.result).length)
  const emptyColorCount = computed(() => rows.value.filter((row) => !row.result).length)

  /** The Project the converted grid at rest makes: the page's own setup, the grid and its Palette (spec 0645). */
  function projectAtRest() {
    if (!image.value || !rest.value) return undefined
    const size = rest.value.grid
    return createProjectFromImage({
      name: projectName.value,
      technique: technique.value,
      ...(Object.keys(techniqueSettings.value).length > 0 ? { techniqueSettings: techniqueSettings.value } : {}),
      beadId: bead.value.id,
      makerName: makerName.value.trim(),
      size: { width: size.columns, height: size.rows, unit: 'beads' },
      turned: rest.value.turned,
      grid: grid.value,
      palette: palette.value,
    })
  }

  /** Convert: whatever was moving settles first, so the Project is what the preview shows. */
  function createProject() {
    settle()
    return projectAtRest()
  }

  /** Convert from a reference image (ticket 0883): the beads at rest, whatever was moving settled. */
  function canvasGrid(): Grid {
    settle()
    return grid.value
  }

  /** The Project as it would be created now, for Review's counts; none without a picture. */
  const draftProject = computed(() => projectAtRest())
  /** How many beads the Project will hold, with no empty place counted (Review's summary). */
  const beadCount = computed(() => grid.value.reduce((sum, row) => sum + row.filter((cell) => cell.color !== null).length, 0))

  return {
    // Setup
    name,
    makerName,
    projectName,
    beadId,
    bead,
    technique,
    settings,
    techniqueSettings,
    setSetting: (id: string, value: number) => (settings.value = { ...settings.value, [id]: value }),
    // The steps
    step: steps.step,
    stepIndex: steps.index,
    visitedSteps: steps.visited,
    canGoTo: steps.reachable,
    goToStep: steps.goTo,
    nextStep: steps.next,
    backStep: steps.back,
    showsBeads: steps.showsBeads,
    cleanUpOpen,
    // Picture
    image,
    pictureSize,
    hasPicture: computed(() => !!image.value),
    fileName,
    fileStem,
    rejection,
    reading,
    /** Whether the colors are being reduced (ticket 1163): the converter shows a loading state meanwhile. */
    reducing,
    readingFile,
    setFile,
    turn,
    flip,
    /** Photo or flat art (ticket 0889): what Clean up stray beads opens at reads it (ticket 0906). */
    pictureKind: kind,
    part,
    /** @internal The sampling tests weave a part of their own while a handle would move one, to see its centre pixels. */
    setPart: (next?: PixelCrop) => (crop.cut.value = next),
    // Background
    tolerance: readonly(tolerance),
    setTolerance: (next: number) => {
      const kept = clamp(Math.round(next), BACKGROUND_TOLERANCE.min, BACKGROUND_TOLERANCE.max)
      if (kept === tolerance.value) return
      decide(true)
      chosenTolerance.value = kept
    },
    /** The slider is taken hold of, and let go: between the two, what it adds is `freshFound`. */
    startToleranceDrag: () => {
      dragFrom.value ??= restBackground.value?.found
    },
    endToleranceDrag: () => {
      dragFrom.value = undefined
      lastWasTolerance = false
    },
    freshFound,
    /** Whether what was found is removed from the beads: step 4 has been left behind. */
    backgroundRemoved: readonly(removes),
    /** The background found in the Frame at rest, row by row (1 marks a bead), and how much of the picture it takes. */
    backgroundFound: restBackground,
    /** The Background tool's steps (ticket 0787): a press on a lattice bead begins one, the drag extends it, letting go
     * ends it; Start over takes them all back. */
    beginMark,
    extendMark,
    endMark,
    resetMarks,
    hasMarks: computed(() => marks.value.length > 0),
    /** Undo and Redo walk the background decisions (How much to take, the tool's steps, Start over),
     * with whether each has anything to do; the Tool pill under the picture holds them. */
    undo,
    redo,
    canUndo: computed(() => past.value.length > 0),
    canRedo: computed(() => undone.value.length > 0),
    // The grid
    /** The grid on the part: beads across and down as seen, one bead's size, and the Frame's own rows and columns. */
    grid: laid,
    gridSize: computed(() => gridNow.value.gridSize),
    gridSizeRange: computed(() => gridNow.value.range),
    setGridSize,
    setWidth,
    placeBead,
    moveGrid,
    turned: readonly(turned),
    turnGrid: () => (turned.value = !turned.value),
    wholeGrid,
    /** From a reference image: the grid is the Canvas's. */
    onCanvasGrid: computed(() => !!lie.value),
    setLie,
    /** The Canvas position the first bead goes to, from a reference image. */
    canvasCorner: () => canvasPlace(part.value, gridNow.value.gridSize)?.corner,
    /** How many times bigger a reference image's picture lies now than it did: the Width changed. */
    canvasScale: () => (lie.value ? lie.value.kept.width / lie.value.across / gridNow.value.gridSize : 1),
    dimensions,
    /** The crop on the picture (ticket 1341): the Crop step's handles, a handle's pull in picture pixels, and Keep all. */
    cropping: crop.cropping,
    cropShown: crop.shown,
    cropTrimmed: crop.trimmed,
    beginCrop: crop.beginCrop,
    pullCrop: crop.pullCrop,
    endCrop: crop.endCrop,
    nudgeCrop: crop.nudgeCrop,
    keepAll: crop.keepAll,
    // The preview
    tool,
    setTool,
    moving,
    beginMove: () => (moving.value = true),
    endMove: () => {
      moving.value = false
      settle()
    },
    approximate,
    lattice: computed(() => live.value?.lattice),
    beadColors,
    previewGrid: computed(() => live.value?.grid),
    drawnProject,
    sampledPicture,
    /** The part of the sampled picture the Frame's beads cover. */
    sampledArea: computed(() => rest.value?.part),
    // Colors
    hasCatalog,
    catalogState,
    /** The loaded catalog itself, for the remap picker's empty state to name a code's other sizes (ticket 0713). */
    catalog,
    /** The Color catalog the colors come from, none while another is loaded: names Review's coded colors (ticket 0759). */
    beadCatalog: computed(() => (catalog.value?.id === catalogId.value ? catalog.value : undefined)),
    source,
    /** The source the person chose or the page opened on, none for the Bead's own catalog: what the device keeps (ticket 0893). */
    chosenSource: readonly(chosenSource),
    setSource: (next: ColorSource) => (chosenSource.value = next),
    beadTargets,
    catalogSizeUsed,
    colorsMax,
    colorsCapped,
    maxColors,
    setMaxColors: (next: number) => (chosenColors.value = clamp(Math.round(next), MIN_IMAGE_COLORS, MAX_IMAGE_COLORS)),
    found,
    rows,
    usedColorCount,
    /** How many rows are set to empty (the Color by color summary). */
    emptyColorCount,
    /** The colors found over the whole picture, set to empty or not (ticket 0928): fewer than asked where the picture has
     * no more to give, not where some are set to empty. */
    foundColorCount: computed(() => rows.value.length),
    choices,
    setChoice,
    toggleEmpty,
    toggleEmptyAtBead,
    palette,
    remapPalette,
    remapSwatches,
    /** Clean up (ticket 0906): Clean up stray beads, its strength and Drop colors used by few beads, with what each did. */
    cleanUp,
    /** Lighting (ticket 0908): its sliders, and the picture the beads are sampled from (what Compare shows). */
    lighting,
    // The Finish filter (ticket 0901)
    finishes: finishes.finishes,
    /** The Finishes that narrow the match: none under Exact, where they are kept, off. */
    finishesApplied: finishes.applied,
    toggleFinish: finishes.toggle,
    clearFinishes: finishes.clear,
    codesLeft: finishes.codesLeft,
    measuredLeft: finishes.measuredLeft,
    finishesShort,
    // The Colors neighbours (ticket 0904)
    beadsAtColors,
    /** The beads the Project would get now as the neighbours' middle shows them. */
    beadsShown: grid,
    /** A grid of beads as the Project renderer draws it, in this Bead and Weave (the neighbours' small pictures). */
    drawnBeads: (cells: Grid) => framedGrid(cells, { ...weave.value, beadId: bead.value.id, bead: bead.value }),
    // Review and Create
    draftProject,
    beadCount,
    createProject,
    addsToCanvas,
    canvasGrid,
  }
}

export type ConvertImageWizard = ReturnType<typeof useConvertImageWizard>

const wizardKey: InjectionKey<ConvertImageWizard> = Symbol('convertImageWizard')

/** The wizard hands its state to its sections and preview, so none has it passed down. */
export function provideConvertImageWizard(wizard: ConvertImageWizard) {
  provide(wizardKey, wizard)
}

/** The wizard's state, for a part mounted inside it. */
export function useConvertImageWizardState(): ConvertImageWizard {
  const wizard = inject(wizardKey)
  if (!wizard) throw new Error('useConvertImageWizardState() needs provideConvertImageWizard() called by an ancestor')
  return wizard
}
