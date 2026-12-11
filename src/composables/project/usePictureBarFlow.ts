import { computed, ref, shallowRef, watch } from 'vue'
import { colorCatalogIds, colorCatalogOf, DEFAULT_BEAD, findBead, type Bead } from '../../domain/beads'
import type { Rect } from '../../domain/canvas'
import type { CanvasLie } from '../../domain/convertGrid'
import type { ColorCatalog, Finish } from '../../domain/colorCatalog'
import { builtInTargets, catalogTargets, type ColorSource } from '../../domain/convertColors'
import { fillBlanks } from '../../domain/fillBlanks'
import { groupThousands } from '../../domain/formatNumber'
import { LARGE_SCHEMA_BEADS } from '../../domain/convertSize'
import { DEFAULT_MAX_IMAGE_COLORS, MAX_IMAGE_COLORS, type PixelData } from '../../domain/imageConversion'
import { snappedFrame } from '../../domain/frame'
import { beadOfLayer, canvasOf, heldWeave } from '../../domain/layerRecord'
import { canvasWeave } from '../../domain/layerWeave'
import { defaultPalette, type PaletteCodes } from '../../domain/palette'
import type { GridPosition } from '../../domain/grid'
import type { Grid, Project } from '../../domain/project'
import { estimatedSizeMm, formatSizeMm } from '../../domain/projectSize'
import { beadsReplaced, conversionRequest, convertReduced, sampledCounts, gridChanges, sampledColorCount, sampledColors, withConvertedBeads, type ReferenceConversion } from '../../domain/referenceConvert'
import { placeResized, referenceHeight, sameCrop, samePlace, visibleOf, type ReferenceCrop, type ReferencePlace } from '../../domain/referenceImage'
import { keepAllowedEdits } from '../../domain/allowedEdits'
import { plural, pluralForm } from '../../i18n/plural'
import type { Locale, Translations } from '../../i18n/translations'
import { pictureCover } from '../../rendering/referenceCover'
import { beadStepPx } from '../../rendering/surfaceView'
import type { MessageTone, Toast } from '../ui/useToasts'
import type { ColorReducer } from '../../services/colorReducer'
import { useColorCatalogs } from '../import/useColorCatalogs'
import { useColorReduction } from '../import/useColorReduction'
import { useConvertFinishes } from '../import/useConvertFinishes'
import type { EditFn } from './useEdit'

/** The fewest positions a side Convert to beads takes (ReferenceImage card); the most is the Large Schema limit, past
 * which Convert image is the way. */
const MIN_SIDE = 4

/** Why Convert to beads is off: the picture covers too few positions a side, or too many. */
export type ConvertOff = 'too-small' | 'too-big'

/** What All settings hands Convert image (ConvertImage card, From the reference image): the picture, the size it
 * covers and where, the Canvas's Bead and Weave, Exact or the catalog chosen and the color count. The picture is always
 * hidden after (ticket 1339). */
export interface AllSettingsRequest {
  picture: Blob
  name: string
  /** Where the picture's kept part lies on the Canvas grid, in beads (ticket 1354). */
  lie: CanvasLie
  /** The kept part, as fractions of the picture; none for all of it. */
  crop?: ReferenceCrop
  source: ColorSource
  colors: number
  finishes: Finish[]
}

/** What the picture bar needs from the app shell: the open Project and its Edit and Undo, the picture as it lies now
 * (a drag's place as it goes) with its bytes, how pixels and catalogs are read, the picture's shown switch, the Frame
 * flow's Set Frame around and Convert image's All settings. */
export interface PictureBarFlowDeps {
  /** What reduces the picture's colors (ticket 1163); the tests count its requests. */
  reducer?: ColorReducer
  currentProject: () => Project | undefined
  edit: EditFn
  onUndo: () => void
  /** The reference image's place now: a drag's as it goes, else the saved one. */
  place: () => ReferencePlace | undefined
  /** The part of the picture that shows now, a crop drag's as it goes (ticket 1340); none for the whole picture. */
  crop: () => ReferenceCrop | undefined
  /** The open Project's picture, its stored bytes. */
  picture: () => Blob | undefined
  decodePixels: (blob: Blob) => Promise<PixelData>
  loadCatalog: (id: string) => Promise<ColorCatalog>
  setShown: (shown: boolean) => void
  /** The reference image's place saved (a view, no Undo step): Add to Canvas at another Width resizes it. */
  setPlace: (place: ReferencePlace) => void
  setFrameAround: (frame: Rect) => void
  openAllSettings: (request: AllSettingsRequest) => void
  showToast: (id: string, text: string, tone?: MessageTone, action?: Toast['action']) => void
  announce: (text: string) => void
  messages: () => Translations
  locale: () => Locale
}

/** The picture bar's two actions on the reference image (ReferenceImage card, ticket 0883): the size it covers, Set
 * Frame around the picture, and Convert to beads with its popover, live preview, one Undo step and toast. */
export function usePictureBarFlow(deps: PictureBarFlowDeps) {
  /** The Convert to beads popover is open: the picture is drawn as the beads it will make. */
  const converting = ref(false)
  /** The colors the beads are made from (ticket 1339): the picture's own at every opening, else a Color catalog. */
  const source = ref<ColorSource>('exact')
  /** The Colors stepper's choice, kept from one opening to the next; none is 12, or every color where that is fewer. */
  const chosenColors = ref<number>()
  const { catalogs, readAll } = useColorCatalogs(deps.loadCatalog)
  const pixels = shallowRef<{ blob: Blob; data: PixelData }>()

  const bead = computed<Bead>(() => {
    const project = deps.currentProject()
    if (!project) return DEFAULT_BEAD
    return beadOfLayer(project, 'canvas').bead ?? findBead(canvasOf(project).beadId) ?? DEFAULT_BEAD
  })

  /** A handle or the Move grip is dragging the picture, or a crop handle its crop: it lies off where it is saved. */
  const dragging = computed(() => {
    const saved = deps.currentProject()?.referenceImage
    const now = deps.place()
    return !!saved && !!now && (!samePlace(saved.place, now) || !sameCrop(saved.crop, deps.crop()))
  })
  /** The positions the picture's kept part covers where it rests, at its saved place: what Convert to beads makes its beads from.
   * Not a drag's place as it goes: making the beads again takes far longer than a frame of the drag, so every move
   * held the app (ticket 1160). */
  const restingCover = computed(() => {
    const project = deps.currentProject()
    const image = project?.referenceImage
    return project && image ? pictureCover(canvasWeave(project), image.place, referenceHeight(image), image.crop) : undefined
  })
  /** The positions the picture covers as it lies now, a drag's place as it goes, and the box round them. */
  const cover = computed(() => {
    const project = deps.currentProject()
    const place = deps.place()
    const picture = project?.referenceImage?.picture
    if (!project || !place || !picture) return undefined
    return dragging.value ? pictureCover(canvasWeave(project), place, referenceHeight({ picture, place }), deps.crop()) : restingCover.value
  })
  const box = computed(() => cover.value?.box)
  /** The Frame Set Frame around the picture makes: the box, its top and left where a Frame may start. */
  const frameBox = computed(() => {
    const project = deps.currentProject()
    return box.value && project ? snappedFrame(heldWeave(project, 'canvas'), box.value) : undefined
  })

  /** The size in words: "26×18" and its measure through the Canvas's Bead. */
  const size = computed(() => {
    const at = box.value
    if (!at) return undefined
    const project = deps.currentProject()!
    const t = deps.messages()
    const measure = formatSizeMm(estimatedSizeMm(at, bead.value, canvasWeave(project).technique), { mm: t.form.unitMm, cm: t.form.unitCm }, deps.locale())
    return { grid: `${at.columns}×${at.rows}`, measure }
  })

  /** Why a picture covering this box can't be converted, if it can't. */
  function offFor(at: Rect | undefined): ConvertOff | undefined {
    if (!at || at.columns < MIN_SIDE || at.rows < MIN_SIDE) return 'too-small'
    return at.columns > LARGE_SCHEMA_BEADS || at.rows > LARGE_SCHEMA_BEADS ? 'too-big' : undefined
  }
  const convertOff = computed(() => offFor(box.value))

  /** The catalog the colors come from, once loaded. */
  const catalog = computed(() => (source.value === 'exact' ? undefined : catalogs.value.get(source.value)))
  const catalogCodes = computed(() => (catalog.value ? catalogTargets(catalog.value, bead.value.size) : []))
  // Under the picture's own colors the Finish list counts the Bead's catalog, else the first, and changes nothing.
  const finishTargets = computed(() => {
    if (source.value !== 'exact') return catalogCodes.value
    const counted = catalogs.value.get(colorCatalogOf(bead.value.id) ?? colorCatalogIds()[0]!)
    return counted ? catalogTargets(counted, bead.value.size) : []
  })
  const finishes = useConvertFinishes({ source, sourceTargets: finishTargets })
  const targets = computed(() => {
    if (source.value === 'exact') return undefined
    // Until its catalog has loaded, or if it won't, the Bead's default colors stand in, as Convert image does.
    return catalogCodes.value.length > 0 ? finishes.targets.value : builtInTargets(defaultPalette(bead.value.id))
  })
  /** The catalog the targets are codes of: none while the Bead's default colors stand in, or under Exact. */
  const codesOf = computed(() => (catalogCodes.value.length > 0 ? catalog.value?.id : undefined))

  const sampled = computed(() => {
    const read = pixels.value
    const at = restingCover.value
    // A picture too small or too big makes no beads, so none are read: past 300 a side they are hundreds of thousands.
    if (!converting.value || !read || !at?.listed || offFor(at.box) || read.blob !== deps.picture()) return undefined
    return sampledColors(read.data, at.positions)
  })
  const colorsSampled = computed(() => (sampled.value ? sampledColorCount(sampled.value) : 1))
  /** Every color the picture's beads sample, at most 256: the Colors stepper's most. */
  const colorsMax = computed(() => Math.max(1, Math.min(MAX_IMAGE_COLORS, colorsSampled.value)))
  /** Whether the picture has more colors than that, so the Info says so. */
  const colorsCapped = computed(() => colorsSampled.value > MAX_IMAGE_COLORS)
  const colors = computed(() => Math.min(colorsMax.value, chosenColors.value ?? DEFAULT_MAX_IMAGE_COLORS))
  /** Fewer codes left in the ticked Finishes than colors asked: as many colors come out as there are codes. */
  const finishesShort = computed(() => finishes.asked(colors.value) < colors.value)
  const counted = computed(() => sampled.value && sampledCounts(sampled.value))
  // The reduction runs off the main thread (ticket 1163); the conversion before it stays until the new one is made.
  const { reduced, reducing } = useColorReduction(() => conversionRequest(counted.value?.counts ?? new Map(), finishes.asked(colors.value), targets.value), deps.reducer)
  const finished = shallowRef<ReferenceConversion>()
  watch(
    [reducing, reduced],
    () => {
      if (!reducing.value) finished.value = sampled.value && counted.value ? convertReduced(sampled.value, counted.value, reduced.value, targets.value, codesOf.value) : undefined
    },
    { flush: 'sync', immediate: true },
  )
  const conversion = computed(() => (sampled.value ? finished.value : undefined))

  /** The open Project as Convert would leave it, beads the rows marked done or the margin hold left out: the preview.
   * None while the picture is dragged: it shows as itself until it is let go and its beads are made again. */
  const previewProject = computed(() => {
    const project = deps.currentProject()
    const made = conversion.value
    if (!project || !made || convertOff.value || dragging.value) return undefined
    return keepAllowedEdits(project, withConvertedBeads(project, made.changes))
  })
  const replaced = computed(() => {
    const project = deps.currentProject()
    return project && conversion.value ? beadsReplaced(project, conversion.value.changes) : 0
  })

  async function readPixels(): Promise<void> {
    const blob = deps.picture()
    if (!blob || pixels.value?.blob === blob) return
    const data = await deps.decodePixels(blob)
    if (deps.picture() === blob) pixels.value = { blob, data }
  }

  /** Convert to beads pressed: the popover opens on the picture's own colors and the colors count chosen last (ticket
   * 1339); off while the picture is too small or big. */
  function open(): void {
    if (convertOff.value || converting.value) return
    source.value = 'exact'
    converting.value = true
    readAll()
    void readPixels()
  }

  function close(): void {
    converting.value = false
  }

  function setSource(next: ColorSource): void {
    source.value = next
  }

  function setColors(count: number): void {
    chosenColors.value = Math.max(1, Math.min(colorsMax.value, Math.round(count)))
  }

  /** Convert {n} beads: the beads laid where the picture lies as one Undo step, the picture hidden when asked (a view
   * change, no step), and a toast whose Undo takes the beads back and shows the picture again. */
  function convert(): void {
    const made = conversion.value
    if (!made || reducing.value || convertOff.value) return
    const outcome = deps.edit('drawing', (project) => withConvertedBeads(project, made.changes, made.codes))
    converting.value = false
    if (outcome.kind !== 'applied') return
    told(made.changes.length, made.colors.length)
  }

  /** Convert image's Add to Canvas (ticket 0883): its beads laid where the picture lay when All settings was pressed, as
   * Convert does with the codes its colors carry, one Undo step, the same toast. */
  function addGrid(grid: Grid, laid: { corner: GridPosition; scale: number }, codes: PaletteCodes): void {
    const changes = gridChanges(grid, laid.corner)
    const outcome = deps.edit('drawing', (project) => withConvertedBeads(project, changes, codes))
    if (outcome.kind !== 'applied') return
    // At another Width the picture is that much bigger or smaller on the Canvas, about its top-left corner (ticket 1354).
    const image = deps.currentProject()?.referenceImage
    if (image && Math.abs(laid.scale - 1) > 1e-6) deps.setPlace(placeResized(image, laid.scale))
    told(changes.length, new Set(changes.map((change) => change.color)).size)
  }

  /** What a conversion says once it is on the Canvas, from here or from Convert image's Add to Canvas: the picture is
   * hidden (ticket 1339), and Undo shows it again. */
  function told(beads: number, colorCount: number): void {
    const words = deps.messages().referenceImage.convert
    deps.setShown(false)
    const made = fillBlanks(pluralForm(deps.locale(), colorCount, words.made), { n: groupThousands(beads, deps.locale()), colors: colorCount })
    deps.announce(made)
    deps.showToast('convert-to-beads', `${made} ${words.hidden}`, 'success', {
      label: deps.messages().palette.undoButton,
      run: () => {
        deps.onUndo()
        deps.setShown(true)
      },
    })
  }

  /** All settings: the popover goes and Convert image opens with this picture, size, match and color count. */
  function allSettings(): void {
    const blob = deps.picture()
    const at = box.value
    const project = deps.currentProject()
    if (!blob || !at || !project?.referenceImage) return
    const { picture, place, crop } = project.referenceImage
    const visible = visibleOf(place, referenceHeight({ picture, place }), crop)
    const step = beadStepPx(canvasWeave(project))
    // A turned picture lies at an angle to the grid, so its box stands in for it.
    const lie =
      visible.place.angle % 360 === 0
        ? { left: (visible.place.x - visible.place.width / 2) / step.across, top: (visible.place.y - visible.height / 2) / step.down, across: visible.place.width / step.across }
        : { left: at.column, top: at.row, across: at.columns }
    const request = { picture: blob, name: picture.name, lie, ...(crop ? { crop } : {}), source: source.value, colors: colors.value, finishes: [...finishes.finishes.value] }
    converting.value = false
    deps.openAllSettings(request)
  }

  /** Set Frame around the picture: the Frame round the positions the picture covers (the Frame flow's Add or Replace). */
  function frameAround(): void {
    if (frameBox.value) deps.setFrameAround(frameBox.value)
  }

  // Another Project, or its picture gone or hidden, folds the popover away.
  watch(
    () => [deps.currentProject()?.id, deps.currentProject()?.referenceImage?.shown] as const,
    ([id, shown], [before]) => {
      if (id !== before || !shown) converting.value = false
    },
  )

  /** The words a count of beads takes in the popover. */
  const convertLabel = computed(() => plural(deps.locale(), conversion.value?.changes.length ?? 0, deps.messages().referenceImage.convert.button))
  const replacedLabel = computed(() => (replaced.value > 0 ? plural(deps.locale(), replaced.value, deps.messages().referenceImage.convert.replaces) : undefined))
  return {
    cover,
    box,
    frameBox,
    size,
    convertOff,
    converting,
    source,
    catalogs,
    bead,
    finishOptions: finishes.options,
    codesLeft: finishes.codesLeft,
    finishesShort,
    toggleFinish: finishes.toggle,
    clearFinishes: finishes.clear,
    colors,
    colorsMax,
    colorsCapped,
    conversion,
    /** Whether the colors are being reduced (ticket 1163): the popover shows a loading state, Convert waits. */
    reducing,
    previewProject,
    replaced,
    convertLabel,
    replacedLabel,
    open,
    close,
    setSource,
    setColors,
    convert,
    addGrid,
    allSettings,
    frameAround,
  }
}

