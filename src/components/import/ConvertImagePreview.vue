<script setup lang="ts">
import { firstFrameId } from '../../domain/layerRecord'
import { computed, nextTick, onBeforeUnmount, ref, watch, watchPostEffect } from 'vue'
import { NARROW_CONVERTER, useConvertCompare, type CompareView } from '../../composables/import/useConvertCompare'
import { useConvertImageWizardState, type ConvertTool } from '../../composables/import/useConvertImageWizard'
import { controlAction } from '../../composables/shell/controlRegistry'
import { useActionKeys } from '../../composables/shell/useActionKeys'
import { useElementSize } from '../../composables/ui/useElementSize'
import { useMediaQuery } from '../../composables/ui/useMediaQuery'
import { useOverlayLayer } from '../../composables/ui/useOverlayLayer'
import { clamp } from '../../domain/clamp'
import { turnedBackPoint } from '../../domain/convertGrid'
import type { ConvertLayout } from '../../domain/convertLayout'
import type { PixelData } from '../../domain/imageConversion'
import { fillBlanks } from '../../domain/fillBlanks'
import { beadCell, describeWeave } from '../../domain/weave'
import { plural } from '../../i18n/plural'
import { useI18n } from '../../i18n/useI18n'
import { BEAD_GAP_PX, LIGHT_THEME } from '../../rendering/beadLook'
import { beadsPath, foundColors, freshColor, runBox, type FoundBeads } from '../../rendering/convertFound'
import { drawPatches } from '../../rendering/convertRim'
import { drawsDraft, renderDraft, usesDraftLook } from '../../rendering/draftRenderer'
import { renderProject } from '../../rendering/projectRenderer'
import { spaceOf } from '../../rendering/space'
import { surfaceView } from '../../rendering/surfaceView'
import { EYEDROPPER_CURSOR } from '../canvas/eyedropperCursor'
import AppButton from '../ui/AppButton.vue'
import IconButton from '../ui/IconButton.vue'
import SegmentedControl from '../ui/form/SegmentedControl.vue'
import ConvertCropStage from './ConvertCropStage.vue'
import ConvertDropZone from './ConvertDropZone.vue'
import ConvertGridOverlay from './ConvertGridOverlay.vue'
import LoadingState from '../ui/LoadingState.vue'

// Convert image's picture and beads (ConvertImage card D1, DS-3; tickets 0747, 0780, 0787, 0896, 0909, 1353): the drop
// zone before a picture, the picture itself on the first three steps (the crop's handles on Crop), then the beads, the
// found background left bare (ticket 1355), the floating bar Turn, Flip, the step's tool and Compare; a pointed-at color is rimmed.
const props = withDefaults(defineProps<{ layout?: ConvertLayout }>(), { layout: 'desktop' })
const emit = defineEmits<{ paste: [] }>()
/** Phone, Tablet and Side (DS-4, ticket 0911): the beads fit close, with the bar and zoom chip of the phone. */
const docked = computed(() => props.layout !== 'desktop')
/** Background and Make empty carry their words on a Tablet, whose bar has room; under 600 wide they are icons. */
const toolWords = computed(() => !narrow.value || props.layout === 'tablet')

const { t, locale } = useI18n()
const wizard = useConvertImageWizardState()
const words = computed(() => t.value.convertImage.wizard)
const actions = {
  zoomOut: controlAction('zoom-out'),
  zoomIn: controlAction('zoom-in'),
  zoomFit: controlAction('zoom-fit'),
  makeEmpty: controlAction('make-empty'),
  background: controlAction('convert-background'),
  compare: controlAction('convert-compare'),
  turn: controlAction('convert-turn'),
  flip: controlAction('convert-flip'),
}

const paneEl = ref<HTMLElement>()

// --- Compare (ticket 0909): the picture beside the beads from 1024 px wide in landscape, Beads | Picture under it ----

const narrow = useMediaQuery(NARROW_CONVERTER)
const compare = useConvertCompare({ narrow })
const sideBySide = compare.sideBySide
/** The preview's halves: the picture's and the beads' while Compare is on, wide; else the beads' alone. */
type Half = CompareView
const halves = computed<Half[]>(() => (sideBySide.value ? ['picture', 'beads'] : ['beads']))

// Each half's viewport (it scrolls), box and canvas; the beads' half is the one measured and always on.
const viewportEl = ref<HTMLElement>()
const boxEl = ref<HTMLElement>()
const canvasEl = ref<HTMLCanvasElement>()
const pictureViewportEl = ref<HTMLElement>()
const pictureCanvasEl = ref<HTMLCanvasElement>()
const elements = {
  beads: { viewport: viewportEl, box: boxEl, canvas: canvasEl },
  picture: { viewport: pictureViewportEl, canvas: pictureCanvasEl },
}
/** A template ref of a half's element (the picture's half keeps no box: nothing measures it). */
function place(half: Half, part: 'viewport' | 'box' | 'canvas', element: unknown) {
  const slot = (elements[half] as Partial<Record<typeof part, { value: unknown }>>)[part]
  if (!slot || slot.value === (element ?? undefined)) return
  slot.value = element ?? undefined
  // A picture's half that opens while zoomed starts where the beads' half stands.
  if (half === 'picture' && part === 'viewport') void nextTick(() => onScroll('beads'))
}
const { width: viewportWidth, height: viewportHeight } = useElementSize(viewportEl)

/** Room kept round the beads at Fit, in px (ConvertImage card DS-1, DS-3): 72 above, 40 at the sides (24 in each half
 * of Compare) and 90 below (96 on a coarse pointer), so the bar never covers them; these where no design value loads. */
const coarse = useMediaQuery('(pointer: coarse)')
const ROOM = computed(() => {
  const style = paneEl.value && typeof getComputedStyle === 'function' ? getComputedStyle(paneEl.value) : undefined
  const px = (name: string, fallback: number) => {
    const read = Number.parseFloat(style?.getPropertyValue(name) ?? '')
    return Number.isFinite(read) ? read : fallback
  }
  // Phone, Tablet and Side fit the beads close, the bar's room under them (DS-4, ticket 0911).
  if (props.layout === 'phone') {
    const close = px('--convert-fit-phone', 16)
    return { top: close, side: close, bottom: px('--convert-fit-bottom-phone', 64) }
  }
  if (props.layout === 'tablet') return { top: px('--convert-fit-tablet', 24), side: px('--convert-fit-tablet', 24), bottom: px('--convert-fit-bottom-tablet', 76) }
  if (props.layout === 'side') return { top: px('--space-12', 12), side: px('--convert-fit-phone', 16), bottom: px('--convert-fit-bottom-phone', 64) }
  return {
    top: px('--convert-fit-top', 72),
    side: sideBySide.value ? px('--convert-compare-side', 24) : px('--convert-fit-side', 40),
    bottom: coarse.value ? px('--convert-fit-bottom-touch', 96) : px('--convert-fit-bottom', 90),
  }
})

/** The view's own zoom steps, a multiple of the fit. */
const VIEW_ZOOMS = [1, 1.5, 2, 3, 4, 6, 8]
const viewZoom = ref(1)

// Before the beads (steps 1 to 3) nothing is converted, so nothing of the beads is read.
const project = computed(() => (wizard.showsBeads.value ? wizard.drawnProject.value : undefined))
const grid = computed(() => (wizard.showsBeads.value ? wizard.previewGrid.value : undefined))
/** The beads lie in the Frame's own rows, the part's alone (ticket 1359); a turned grid's are shown a quarter turn clockwise (ticket 1354). */
const turned = computed(() => wizard.showsBeads.value && wizard.turned.value)
const cell = computed(() => beadCell(wizard.bead.value, wizard.technique.value))
const space = computed(() => project.value && spaceOf(project.value, false, firstFrameId(project.value)))

/** What is shown, as seen: the beads, or before them the part of the picture to weave. */
const seen = computed(() => {
  if (!wizard.showsBeads.value) return wizard.part.value
  const extent = space.value?.extent ?? { width: 0, height: 0 }
  return turned.value ? { width: extent.height, height: extent.width } : extent
})

/** The scale at which the whole of it fits the pane: only the drawing scales. */
const fitScale = computed(() => {
  const extent = seen.value
  if (extent.width === 0 || extent.height === 0) return 1
  const width = Math.max(1, viewportWidth.value - ROOM.value.side * 2)
  const height = Math.max(1, viewportHeight.value - ROOM.value.top - ROOM.value.bottom)
  return Math.min(width / extent.width, height / extent.height)
})
const scale = computed(() => fitScale.value * viewZoom.value)

const view = computed(() =>
  space.value
    ? surfaceView({ space: space.value, technique: wizard.technique.value, techniqueSettings: wizard.techniqueSettings.value, cell: cell.value, rotation: 0, zoom: scale.value })
    : undefined,
)

const displayed = computed(() => ({ width: seen.value.width * scale.value, height: seen.value.height * scale.value }))
const boxStyle = computed(() => ({ width: `${displayed.value.width}px`, height: `${displayed.value.height}px` }))
/** The drawing's own size, before it is turned. */
const drawnSize = computed(() => (turned.value ? { width: displayed.value.height, height: displayed.value.width } : displayed.value))
const drawnStyle = computed(() => ({ width: `${drawnSize.value.width}px`, height: `${drawnSize.value.height}px` }))
const turnStyle = computed(() => (turned.value ? { ...drawnStyle.value, transform: `translateX(${displayed.value.width}px) rotate(90deg)` } : drawnStyle.value))

/** Where the beads' half has scrolled to, for what stays in view of the Grid step. */
const scrolled = ref({ x: 0, y: 0 })
/** The part of the preview in view, in the picture box's px: the box stands centred in the room round it. */
const inView = computed(() => {
  const room = ROOM.value
  const spare = (viewport: number, size: number, before: number, after: number) => before + Math.max(0, viewport - before - after - size) / 2
  return {
    x: scrolled.value.x - spare(viewportWidth.value, displayed.value.width, room.side, room.side),
    y: scrolled.value.y - spare(viewportHeight.value, displayed.value.height, room.top, room.bottom),
    width: viewportWidth.value,
    height: viewportHeight.value,
  }
})
const stageStyle = computed(() => ({
  width: `${Math.max(viewportWidth.value, displayed.value.width + ROOM.value.side * 2)}px`,
  height: `${Math.max(viewportHeight.value, displayed.value.height + ROOM.value.top + ROOM.value.bottom)}px`,
  padding: `${ROOM.value.top}px ${ROOM.value.side}px ${ROOM.value.bottom}px`,
}))

/** The beads in the box, in px: where Compare's picture lies. */
const beadsBox = computed(() => {
  const size = grid.value
  if (!view.value || !size) return undefined
  return view.value.beadBox({ row: 0, column: 0, rows: size.rows, columns: size.columns })
})

const colorsText = computed(() => plural(locale.value, wizard.usedColorCount.value, words.value.colorsCount))
/** The beads' canvas's name: the beads, the two side by side, or the picture shown in their place (ticket 0909). */
const previewName = computed(() => {
  const size = grid.value
  if (!wizard.hasPicture.value) return words.value.previewEmpty
  if (!wizard.showsBeads.value || compare.pictureAlone.value) return words.value.comparePictureName
  if (!size) return words.value.previewEmpty
  if (sideBySide.value) return fillBlanks(words.value.compareSideBySideName, { grid: `${size.columns}×${size.rows}`, colors: colorsText.value })
  return fillBlanks(words.value.previewName, { size: fillBlanks(words.value.resultGrid, { columns: size.columns, rows: size.rows }), colors: colorsText.value })
})

// --- Drawing ----------------------------------------------------------------------------------------------------------

/** The most beads the preview draws one by one: past it each redraw takes seconds. */
const MOST_BEADS_DRAWN = 150_000

/** The largest bitmap side the preview draws, so a zoomed view stays within what a canvas holds. */
const MAX_BITMAP_PX = 8192

/** Sizes a canvas's bitmap to the box at the screen's pixel ratio, kept within what a canvas holds; returns the ratio. */
function fitBitmap(canvas: HTMLCanvasElement) {
  const { width, height } = drawnSize.value
  const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_BITMAP_PX / Math.max(1, width, height))
  const bitmapWidth = Math.max(1, Math.round(width * pixelRatio))
  const bitmapHeight = Math.max(1, Math.round(height * pixelRatio))
  if (canvas.width !== bitmapWidth || canvas.height !== bitmapHeight) {
    canvas.width = bitmapWidth
    canvas.height = bitmapHeight
  }
  return { pixelRatio, bitmapWidth, bitmapHeight }
}

watchPostEffect(() => {
  const canvas = canvasEl.value
  const drawn = project.value
  const at = space.value
  const context = canvas?.getContext('2d')
  if (!canvas || !context || !wizard.hasPicture.value) return
  if (!wizard.showsBeads.value) {
    fitBitmap(canvas)
    return drawPart(context)
  }
  if (!drawn || !at || !grid.value) return
  const { width, height } = drawnSize.value
  const { pixelRatio, bitmapWidth, bitmapHeight } = fitBitmap(canvas)
  if (compare.pictureAlone.value) return drawPicture(context, pixelRatio)
  const { columns, rows } = grid.value
  const bare = foundBeads()
  if (drawsCoarsely(pixelRatio)) {
    renderDraft(context, {
      technique: wizard.technique.value,
      techniqueSettings: wizard.techniqueSettings.value,
      columns,
      rows,
      colors: bare ? foundColors(wizard.beadColors.value, bare, LIGHT_THEME.background, freshTint()) : wizard.beadColors.value,
      theme: LIGHT_THEME,
      bitmapWidth,
      bitmapHeight,
    })
    return
  }
  // The board look in light whatever the app's theme (ticket 150), as the Project will print.
  renderProject(context, { project: drawn, space: at, region: { x: 0, y: 0, width, height }, zoom: scale.value, pixelRatio, theme: LIGHT_THEME, rowMarks: false })
  if (bare) drawBare(context, pixelRatio, bare)
})

/** A block too big to draw bead by bead is drawn coarsely (draftRenderer): while a handle moves the part, where its
 * beads are too small on screen to show their shape, and always past MOST_BEADS_DRAWN (ticket 1354, up to 1280 × 720). */
function drawsCoarsely(pixelRatio: number) {
  const { columns, rows } = grid.value!
  const coarse = wizard.approximate.value || drawsDraft(scale.value * pixelRatio) || columns * rows > MOST_BEADS_DRAWN
  return coarse && usesDraftLook(wizard.technique.value, columns * rows)
}

// --- Color by color's hover (ticket 1356) ------------------------------------------------------------------------------

const patchesEl = ref<HTMLCanvasElement>()
const patches = computed(() => {
  const marked = wizard.highlightedBeads.value
  const size = grid.value
  if (wizard.step.value !== 'colorByColor' || compare.pictureAlone.value || !size || !view.value) return undefined
  return marked?.length === size.columns * size.rows ? { marked, ...size } : undefined
})

/** The overlay stands the line's width past the beads on every side, so an outer bead's rim is whole. */
const rimWidth = () => parseFloat((paneEl.value && getComputedStyle(paneEl.value).getPropertyValue('--convert-hover-rim')) || '2')
const patchesStyle = computed(() => {
  const rim = rimWidth()
  const { width, height } = drawnSize.value
  return { left: `${-rim}px`, top: `${-rim}px`, width: `${width + rim * 2}px`, height: `${height + rim * 2}px` }
})

watchPostEffect(() => {
  const canvas = patchesEl.value
  const beads = patches.value
  const context = canvas?.getContext('2d')
  if (!canvas || !beads || !context || !paneEl.value) return
  const rim = rimWidth()
  const { width, height } = drawnSize.value
  const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_BITMAP_PX / Math.max(1, width + rim * 2, height + rim * 2))
  // Sizing a bitmap clears it, so the last color's rim goes.
  canvas.width = Math.round((width + rim * 2) * pixelRatio)
  canvas.height = Math.round((height + rim * 2) * pixelRatio)
  const down = describeWeave({ technique: wizard.technique.value, techniqueSettings: wizard.techniqueSettings.value }).staggers === 'columns'
  // Where each line starts says which stand half a bead along (a Drop shifts them in groups).
  const starts = Array.from({ length: down ? beads.columns : beads.rows }, (_, line) =>
    beadBoxOf({ row: down ? 0 : line, column: down ? line : 0, rows: 1, columns: 1 }),
  )
  const cell = starts[0]!
  const first = Math.min(...starts.map((box) => (down ? box.y : box.x)))
  const half = (down ? cell.height : cell.width) / 2
  const origin = beadBoxOf({ row: 0, column: 0, rows: 1, columns: 1 })
  drawPatches(
    context,
    { ...beads, down, shifts: Uint8Array.from(starts, (box) => Math.round(((down ? box.y : box.x) - first) / half)) },
    {
      place: { x: rim + (down ? origin.x : first), y: rim + (down ? first : origin.y), cell },
      pixelRatio,
      rim,
      rimColor: getComputedStyle(paneEl.value).getPropertyValue('--accent-2').trim(),
      fill: LIGHT_THEME.emptyBead,
      board: LIGHT_THEME.background,
      gap: drawsCoarsely(pixelRatio) ? undefined : BEAD_GAP_PX * scale.value,
    },
  )
})

/** The picture's half (ticket 0909): the same box as the beads', so both stand at one scale and in the same place. */
watchPostEffect(() => {
  const canvas = pictureCanvasEl.value
  const context = canvas?.getContext('2d')
  if (!canvas || !context || !sideBySide.value || !grid.value) return
  drawPicture(context, fitBitmap(canvas).pixelRatio)
})

/** A picture as a canvas. */
function canvasOfPicture(image: PixelData | undefined) {
  if (!image || typeof document === 'undefined' || typeof ImageData === 'undefined') return undefined
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  canvas.getContext('2d')?.putImageData(new ImageData(Uint8ClampedArray.from(image.data), image.width, image.height), 0, 0)
  return canvas
}
/** The picture as seen (a turn or a flip is a new one): Crop's and Grid's. */
const original = computed(() => canvasOfPicture(wizard.image.value))
/** The picture as the beads are read from it, turned back under a turned grid: what Compare shows. */
const sampled = computed(() => (wizard.turned.value ? canvasOfPicture(wizard.sampledPicture.value) : original.value))

/** Before the beads (steps 1 to 3) the part to weave, whole, as large as its box. */
function drawPart(context: CanvasRenderingContext2D) {
  const picture = original.value
  const { x, y, width, height } = wizard.part.value
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, context.canvas.width, context.canvas.height)
  context.imageSmoothingEnabled = true
  if (picture) context.drawImage(picture, x, y, width, height, 0, 0, context.canvas.width, context.canvas.height)
}

/** The picture as it becomes beads, smoothed, laid so the part the beads cover lies on the Frame's. Compare leaves a
 * removed background empty so the `box` ground shows through it. */
function drawPicture(context: CanvasRenderingContext2D, pixelRatio: number) {
  const picture = sampled.value
  const frame = beadsBox.value
  const part = wizard.sampledArea.value
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, context.canvas.width, context.canvas.height)
  if (!picture || !frame || !part) return
  const scaleX = frame.width / part.width
  const scaleY = frame.height / part.height
  context.imageSmoothingEnabled = true
  context.drawImage(
    picture,
    (frame.x - part.x * scaleX) * pixelRatio,
    (frame.y - part.y * scaleY) * pixelRatio,
    picture.width * scaleX * pixelRatio,
    picture.height * scaleY * pixelRatio,
  )
  const found = wizard.backgroundRemoved.value ? foundBeads() : undefined
  const removed = found && pathOf(found, pixelRatio)
  if (!removed) return
  context.globalCompositeOperation = 'destination-out'
  context.fill(removed)
  context.globalCompositeOperation = 'source-over'
}

/** The Frame's found beads, and those the slider's drag has added, none where nothing is found or the preview is still
 * on another grid's. */
function foundBeads(): FoundBeads | undefined {
  const background = wizard.backgroundFound.value
  const size = grid.value
  if (!background?.beads || !size || background.found.length !== size.columns * size.rows) return undefined
  return { found: background.found, fresh: wizard.freshFound.value, ...size }
}

/** The color a bead the drag has just found is drawn in: `accent-2` at `--convert-found-fresh` over the board. */
function freshTint() {
  const style = paneEl.value && getComputedStyle(paneEl.value)
  const value = (name: string) => style?.getPropertyValue(name).trim() ?? ''
  return freshColor(value('--accent-2'), parseFloat(value('--convert-found-fresh')) / 100, LIGHT_THEME.background)
}

/** The box, in CSS px, of a run of the beads along a line. Only asked once there are beads to draw. */
function beadBoxOf(block: { row: number; column: number; rows: number; columns: number }) {
  return runBox(view.value!, block)
}

/** Some of the Frame's beads as one path in bitmap px. */
function pathOf(mask: { found: Uint8Array; columns: number; rows: number }, pixelRatio: number) {
  if (!view.value) return undefined
  const down = describeWeave({ technique: wizard.technique.value, techniqueSettings: wizard.techniqueSettings.value }).staggers === 'columns'
  return beadsPath(mask, { boxOf: beadBoxOf, pixelRatio, down })
}

/** Over the drawn beads: every found one painted out to the bare board, then the fresh ones tinted, each a tile apart. */
function drawBare(context: CanvasRenderingContext2D, pixelRatio: number, bare: FoundBeads) {
  const path = pathOf(bare, pixelRatio)
  if (!path) return
  // The Project renderer leaves its grid transform on the context (ticket 0787): the path is in bitmap px.
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.fillStyle = LIGHT_THEME.background
  context.fill(path)
  if (!bare.fresh) return
  // A rect a bead, so the tiles keep their gap, filled as one path (a fill a bead stalls Safari).
  const inset = (BEAD_GAP_PX * scale.value) / 2
  const tiles = new Path2D()
  for (let index = 0; index < bare.fresh.length; index += 1) {
    if (!bare.fresh[index]) continue
    const box = beadBoxOf({ row: Math.floor(index / bare.columns), column: index % bare.columns, rows: 1, columns: 1 })
    tiles.rect((box.x + inset) * pixelRatio, (box.y + inset) * pixelRatio, (box.width - inset * 2) * pixelRatio, (box.height - inset * 2) * pixelRatio)
  }
  context.fillStyle = freshTint()
  context.fill(tiles)
}

// --- Pointer ----------------------------------------------------------------------------------------------------------

/** A press on a half: on the beads Make empty's tap or the Background tool's mark; else, zoomed in, a mouse's drag pans
 * both halves (ticket 0909). */
function onBoxDown(event: PointerEvent, half: Half) {
  if (pinch.value) return
  if (half === 'beads' && tool.value === 'make-empty') {
    event.preventDefault()
    emptyAt(event)
  } else if (half === 'beads' && tool.value === 'background') {
    startMark(event)
  } else {
    startPan(event)
  }
}

// --- The view's zoom: buttons, Ctrl or ⌘ + wheel, and a pinch --------------------------------------------------------

function zoomTo(next: number) {
  viewZoom.value = clamp(next, VIEW_ZOOMS[0]!, VIEW_ZOOMS.at(-1)!)
}
const zoomIn = () => zoomTo(VIEW_ZOOMS.find((level) => level > viewZoom.value + 1e-6) ?? viewZoom.value)
const zoomOut = () => zoomTo([...VIEW_ZOOMS].reverse().find((level) => level < viewZoom.value - 1e-6) ?? viewZoom.value)
function fit() {
  viewZoom.value = 1
  for (const half of halves.value) elements[half].viewport.value?.scrollTo?.({ left: 0, top: 0 })
}

/** Panning either half pans both (ticket 0909): the same part of the picture is in the middle of each. */
function onScroll(half: Half) {
  const from = elements[half].viewport.value
  if (half === 'beads' && from) scrolled.value = { x: from.scrollLeft, y: from.scrollTop }
  const to = elements[half === 'beads' ? 'picture' : 'beads'].viewport.value
  if (!from || !to || (to.scrollLeft === from.scrollLeft && to.scrollTop === from.scrollTop)) return
  to.scrollLeft = from.scrollLeft
  to.scrollTop = from.scrollTop
}

/** A mouse's drag pans the zoomed view; a finger scrolls it natively. */
let pan: { pointerId: number; x: number; y: number; left: number; top: number } | undefined
function onPanMove(event: PointerEvent) {
  const viewport = viewportEl.value
  if (!pan || event.pointerId !== pan.pointerId || !viewport) return
  viewport.scrollLeft = pan.left - (event.clientX - pan.x)
  viewport.scrollTop = pan.top - (event.clientY - pan.y)
}
function endPan() {
  pan = undefined
  window.removeEventListener('pointermove', onPanMove)
  window.removeEventListener('pointerup', endPan)
  window.removeEventListener('pointercancel', endPan)
}
function startPan(event: PointerEvent) {
  const viewport = viewportEl.value
  if (pan || !zoomed.value || !viewport || event.pointerType === 'touch' || event.button !== 0) return
  event.preventDefault()
  pan = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop }
  window.addEventListener('pointermove', onPanMove)
  window.addEventListener('pointerup', endPan)
  window.addEventListener('pointercancel', endPan)
}
const zoomLevel = computed(() => fillBlanks(words.value.zoomLevel, { percent: Math.round(viewZoom.value * 100) }))
/** The zoom chip joins the bar only while zoomed in past Fit (DS-1): at rest zoom is pinch, wheel and the keys. */
const zoomed = computed(() => viewZoom.value > VIEW_ZOOMS[0]! + 1e-6 && !wizard.cropping.value)
useActionKeys({ 'zoom-in': zoomIn, 'zoom-out': zoomOut, 'zoom-fit': fit }, () => wizard.hasPicture.value)

function onWheel(event: WheelEvent) {
  if (!event.ctrlKey && !event.metaKey) return
  event.preventDefault()
  zoomTo(viewZoom.value * (event.deltaY < 0 ? 1.1 : 1 / 1.1))
}

const touches = new Map<number, { x: number; y: number }>()
const pinch = ref<{ distance: number; zoom: number } | null>(null)
const distance = () => {
  const [a, b] = [...touches.values()]
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0
}
function onViewportDown(event: PointerEvent) {
  if (event.pointerType !== 'touch') return
  touches.set(event.pointerId, { x: event.clientX, y: event.clientY })
  if (touches.size === 2) {
    pinch.value = { distance: distance(), zoom: viewZoom.value }
  }
}
function onViewportMove(event: PointerEvent) {
  if (!touches.has(event.pointerId)) return
  touches.set(event.pointerId, { x: event.clientX, y: event.clientY })
  if (pinch.value && pinch.value.distance > 0) zoomTo(pinch.value.zoom * (distance() / pinch.value.distance))
}
function onViewportUp(event: PointerEvent) {
  touches.delete(event.pointerId)
  if (touches.size < 2) pinch.value = null
}

// --- The tools and Compare --------------------------------------------------------------------------------------------

const tool = wizard.tool
const eyedropper = computed(() => tool.value === 'make-empty')
/** The tools that ring the bead under the pointer: Make empty and Background (ticket 0787). */
const ringed = computed(() => tool.value === 'make-empty' || tool.value === 'background')
const hovered = ref<number>()
// Escape turns a tool off first; a press elsewhere (a step's control) goes through and leaves it as it is.
useOverlayLayer({ isOpen: () => tool.value !== undefined, root: () => paneEl.value, close: () => wizard.setTool(undefined), keepsPress: () => true })

const pickTool = (next: ConvertTool) => wizard.setTool(next)
/** The step's own tool on the bar: Background's on its step, Leave a color out's on the last. */
const stepTool = computed<ConvertTool | undefined>(() =>
  wizard.step.value === 'background' ? 'background' : wizard.step.value === 'colorByColor' ? 'make-empty' : undefined,
)
// Compare waits for the beads: back on an earlier step it goes off.
watch(wizard.showsBeads, (shows) => {
  if (!shows) compare.choose('beads')
})

/** Where a finger holds Compare or Picture, in the preview's px: a disc stands under it while the hold shows the
 * picture (DS-3). */
const pressedAt = ref<{ x: number; y: number }>()
/** A press of Compare, or of Picture under 1024 px: the one action's hold begins (useConvertCompare). */
function onComparePress(event: PointerEvent) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  const pane = paneEl.value?.getBoundingClientRect()
  pressedAt.value = event.pointerType === 'touch' && pane ? { x: event.clientX - pane.left, y: event.clientY - pane.top } : undefined
  compare.pressStart()
}
/** Beads | Picture: a press of Picture may be a hold; the click a hold ends with is its own, not a choice. */
function onChoicePress(event: PointerEvent) {
  if ((event.target as Element | null)?.closest('[data-value="picture"]')) onComparePress(event)
}
function onChoiceClick(event: MouseEvent) {
  if (!compare.isOwnClick()) return
  event.preventDefault()
  event.stopPropagation()
}
const shownView = computed({ get: () => compare.shown.value, set: (view: CompareView) => compare.choose(view) })
const showOptions = computed(() => [
  { value: 'beads' as const, label: words.value.compareBeads, icon: 'bead' as const },
  { value: 'picture' as const, label: words.value.comparePicture, icon: 'image' as const },
])

/** The bead under a point on screen, none off the beads. */
function beadIndexAt(clientX: number, clientY: number): number | undefined {
  const box = boxEl.value?.getBoundingClientRect()
  const at = grid.value
  if (!box || !view.value || !at) return undefined
  const point = { x: clientX - box.left, y: clientY - box.top }
  const { row, column } = view.value.pointToCell(turned.value ? turnedBackPoint(point, displayed.value.width) : point)
  return row >= 0 && row < at.rows && column >= 0 && column < at.columns ? row * at.columns + column : undefined
}

function emptyAt(event: PointerEvent) {
  const index = beadIndexAt(event.clientX, event.clientY)
  if (index !== undefined) wizard.toggleEmptyAtBead(index)
}

function onBoxHover(event: PointerEvent) {
  hovered.value = ringed.value ? beadIndexAt(event.clientX, event.clientY) : undefined
}

// --- The Background tool's tap and drag (ticket 0787) -----------------------------------------------------------------

/** A press begins a step on the bead under it, the drag extends it bead by bead, and letting go ends it. */
let markPointer: number | undefined
function onMarkMove(event: PointerEvent) {
  if (event.pointerId !== markPointer) return
  const index = beadIndexAt(event.clientX, event.clientY)
  if (index !== undefined) wizard.extendMark(index)
}
function endMark(event?: PointerEvent) {
  if (markPointer === undefined || (event && event.pointerId !== markPointer)) return
  markPointer = undefined
  wizard.endMark()
  window.removeEventListener('pointermove', onMarkMove)
  window.removeEventListener('pointerup', endMark)
  window.removeEventListener('pointercancel', endMark)
}
function startMark(event: PointerEvent) {
  if (event.pointerType === 'mouse' && event.button !== 0) return
  const index = beadIndexAt(event.clientX, event.clientY)
  if (index === undefined || markPointer !== undefined) return
  event.preventDefault()
  markPointer = event.pointerId
  wizard.beginMark(index)
  window.addEventListener('pointermove', onMarkMove)
  window.addEventListener('pointerup', endMark)
  window.addEventListener('pointercancel', endMark)
}

const ringStyle = computed(() => {
  const at = grid.value
  const index = hovered.value
  if (!ringed.value || index === undefined || !at || !view.value) return undefined
  const box = runBox(view.value, { row: Math.floor(index / at.columns), column: index % at.columns, rows: 1, columns: 1 })
  return { left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px` }
})

/** What a half shows now, as a chip over it (DS-1, DS-3): the picture held in the beads' place, the halves' names, the
 * picture chosen under 1024 px, or Make empty's tap. */
function chipFor(half: Half) {
  if (!wizard.showsBeads.value) return undefined
  if (compare.held.value) return words.value.bandCompare
  if (half === 'picture' || compare.pictureAlone.value) return words.value.compareChipPicture
  if (tool.value === 'make-empty') return words.value.bandMakeEmpty
  return sideBySide.value ? words.value.compareChipBeads : undefined
}


onBeforeUnmount(() => {
  endMark()
  endPan()
})
</script>

<template>
  <div ref="paneEl" class="convert-preview" :data-layout="layout" :class="{ 'convert-preview--eyedropper': eyedropper, 'convert-preview--background': tool === 'background' }" data-testid="convert-preview">
    <ConvertDropZone v-if="!wizard.hasPicture.value" @paste="emit('paste')" />

    <div v-else class="convert-preview__room" :class="{ 'convert-preview__room--split': sideBySide }">
      <div v-show="!wizard.cropping.value" class="convert-preview__halves">
        <div v-for="half in halves" :key="half" class="convert-preview__half" :class="`convert-preview__half--${half}`" :data-testid="`convert-half-${half}`">
          <div
            :ref="(element) => place(half, 'viewport', element)"
            class="convert-preview__viewport"
            @wheel="onWheel"
            @scroll="onScroll(half)"
            @pointerdown.capture="onViewportDown"
            @pointermove="onViewportMove"
            @pointerup="onViewportUp"
            @pointercancel="onViewportUp"
          >
            <div class="convert-preview__stage" :style="stageStyle">
              <div
                :ref="(element) => place(half, 'box', element)"
                class="convert-preview__box"
                :style="half === 'beads' && eyedropper ? { ...boxStyle, cursor: EYEDROPPER_CURSOR } : boxStyle"
                :data-testid="half === 'beads' ? 'convert-image-box' : 'convert-picture-box'"
                @pointerdown="onBoxDown($event, half)"
                @pointermove="half === 'beads' && onBoxHover($event)"
                @pointerleave="hovered = undefined"
              >
                <div class="convert-preview__turn" :style="turnStyle">
                  <!-- The beads are clipped to the box; the ring may stand past it. -->
                  <div class="convert-preview__clip">
                    <canvas
                      v-if="half === 'beads'"
                      :ref="(element) => place(half, 'canvas', element)"
                      class="convert-preview__canvas"
                      role="img"
                      :aria-label="previewName"
                      :style="drawnStyle"
                      :data-columns="grid?.columns"
                      :data-rows="grid?.rows"
                      :data-comparing="compare.pictureAlone.value || undefined"
                      data-testid="convert-image-canvas"
                    />
                    <!-- The picture's half is named with the beads' canvas ("side by side"), so a reader hears it once. -->
                    <canvas v-else :ref="(element) => place(half, 'canvas', element)" class="convert-preview__canvas" aria-hidden="true" :style="drawnStyle" data-testid="convert-picture-canvas" />
                  </div>
                  <canvas v-if="half === 'beads' && patches" :ref="(element) => (patchesEl = (element ?? undefined) as HTMLCanvasElement | undefined)" class="convert-preview__patches" :style="patchesStyle" aria-hidden="true" data-testid="convert-patches" />
                  <span v-if="half === 'beads' && ringStyle" class="convert-preview__ring" :style="ringStyle" aria-hidden="true" />
                </div>
                <ConvertGridOverlay
                  v-if="half === 'beads' && wizard.step.value === 'grid'"
                  :picture="original"
                  :scale="scale"
                  :view="inView"
                  :pinching="!!pinch"
                />
              </div>
            </div>
          </div>
          <div v-if="chipFor(half)" class="convert-preview__chips">
            <span
              class="convert-preview__chip"
              :class="{ 'convert-preview__chip--compare': chipFor(half) !== words.bandMakeEmpty }"
              :data-half="half" data-testid="convert-chip">{{ chipFor(half) }}</span>
          </div>
        </div>
      </div>

      <ConvertCropStage v-if="wizard.cropping.value" :picture="original" :room="ROOM" />

      <span v-if="compare.held.value && pressedAt" class="convert-preview__press" :style="{ left: `${pressedAt.x}px`, top: `${pressedAt.y}px` }" aria-hidden="true" />
    </div>

    <div class="convert-preview__tools" :data-layout="layout" :class="{ 'convert-preview__tools--narrow': narrow && !toolWords }" data-testid="convert-preview-tools">
      <IconButton variant="plain" :icon-size="16" :action="actions.turn" data-testid="convert-turn" @click="wizard.turn" />
      <IconButton variant="plain" :icon-size="16" :action="actions.flip" data-testid="convert-flip" @click="wizard.flip" />
      <span class="convert-preview__divider" aria-hidden="true" />
      <template v-if="stepTool === 'background'">
        <IconButton v-if="!toolWords" variant="plain" :icon-size="16" :action="actions.background" :selected="tool === 'background'" data-testid="convert-tool-background" @click="pickTool('background')" />
        <AppButton v-else variant="text" :action="actions.background" :selected="tool === 'background'" data-testid="convert-tool-background" @click="pickTool('background')" />
      </template>
      <template v-else-if="stepTool === 'make-empty'">
        <IconButton v-if="!toolWords" variant="plain" :icon-size="16" :action="actions.makeEmpty" :selected="tool === 'make-empty'" data-testid="convert-tool-make-empty" @click="pickTool('make-empty')" />
        <AppButton v-else variant="text" :action="actions.makeEmpty" :selected="tool === 'make-empty'" data-testid="convert-tool-make-empty" @click="pickTool('make-empty')" />
      </template>
      <span v-if="stepTool" class="convert-preview__divider" aria-hidden="true" />
      <SegmentedControl
        v-if="narrow && wizard.showsBeads.value"
        v-model="shownView"
        :options="showOptions"
        class="convert-preview__show"
        :aria-label="words.compareShow"
        data-testid="convert-show"
        @pointerdown="onChoicePress"
        @pointerup="compare.pressEnd()"
        @pointercancel="compare.pressEnd()"
        @pointerleave="compare.pressEnd()"
        @click.capture="onChoiceClick"
      />
      <AppButton
        v-else-if="!wizard.showsBeads.value"
        variant="text"
        :action="actions.compare"
        disabled
        :disabled-body="words.steps.beadsInStep4"
        data-testid="convert-compare"
      />
      <AppButton
        v-else
        variant="text"
        :action="actions.compare"
        :selected="compare.on.value"
        data-testid="convert-compare"
        @pointerdown="onComparePress"
        @pointerup="compare.pressEnd()"
        @pointercancel="compare.pressEnd()"
        @pointerleave="compare.pressEnd()"
        @keydown="compare.keyDown"
        @keyup="compare.keyUp"
        @blur="compare.pressEnd()"
        @click="compare.clicked()"
      />
      <template v-if="zoomed && !docked">
        <span class="convert-preview__divider" aria-hidden="true" />
        <span class="convert-preview__zoom" data-testid="convert-zoom-chip">
          <IconButton variant="plain" :icon-size="16" :action="actions.zoomOut" data-testid="convert-zoom-out" @click="zoomOut" />
          <span class="convert-preview__level" data-testid="convert-zoom-level">{{ zoomLevel }}</span>
          <IconButton
            variant="plain"
            :icon-size="16"
            :action="actions.zoomIn"
            :disabled="viewZoom >= VIEW_ZOOMS.at(-1)!"
            :disabled-body="t.tooltips.zoomInLimit"
            data-testid="convert-zoom-in"
            @click="zoomIn"
          />
          <IconButton variant="plain" :icon-size="16" :action="actions.zoomFit" data-testid="convert-zoom-fit" @click="fit" />
        </span>
      </template>
    </div>
    <div v-if="zoomed && docked" class="convert-preview__zoom-chip">
      <span class="convert-preview__zoom" data-testid="convert-zoom-chip">
          <IconButton variant="plain" :icon-size="16" :action="actions.zoomOut" data-testid="convert-zoom-out" @click="zoomOut" />
          <span class="convert-preview__level" data-testid="convert-zoom-level">{{ zoomLevel }}</span>
          <IconButton
            variant="plain"
            :icon-size="16"
            :action="actions.zoomIn"
            :disabled="viewZoom >= VIEW_ZOOMS.at(-1)!"
            :disabled-body="t.tooltips.zoomInLimit"
            data-testid="convert-zoom-in"
            @click="zoomIn"
          />
          <IconButton variant="plain" :icon-size="16" :action="actions.zoomFit" data-testid="convert-zoom-fit" @click="fit" />
        </span>
      </div>
    <LoadingState v-if="wizard.showsBeads.value && wizard.reducing.value" class="convert-preview__converting" :text="t.convertImage.converting" data-testid="convert-converting" />
  </div>
</template>

<style scoped>
.convert-preview {
  position: relative;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  background: var(--box);
}

/* With no picture yet, the drop zone scrolls when the browser's text makes it taller than the preview, rather than cut
 * its buttons off (ticket 0941). */
.convert-preview:has(> .convert-drop) {
  overflow-y: auto;
}

.convert-preview__room {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.convert-preview__halves {
  display: flex;
  flex: 1;
  min-height: 0;
}

/* Compare on (DS-3): two equal halves, the picture's left and the beads' right, a 1px line between them full height. */
.convert-preview__half {
  position: relative;
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.convert-preview__room--split .convert-preview__halves {
  gap: 1px;
  background: var(--line);
}

.convert-preview__room--split .convert-preview__half {
  background: var(--box);
}

.convert-preview__viewport {
  flex: 1;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
}

.convert-preview__stage {
  display: grid;
  box-sizing: border-box;
  place-items: center;
}

.convert-preview__box {
  position: relative;
}

.convert-preview__turn {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
}

.convert-preview__clip {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: var(--radius-sm);
}

.convert-preview--background .convert-preview__half--beads .convert-preview__box {
  cursor: crosshair;
}

/* Background draws by a drag, so a touch on the beads does not scroll the view. */
.convert-preview--background .convert-preview__half--beads .convert-preview__box {
  touch-action: none;
}

.convert-preview__canvas {
  display: block;
}

/* Color by color's rim, over the beads and past their edge. */
.convert-preview__patches {
  position: absolute;
  pointer-events: none;
}

/* "Converting the picture" over the picture while the beads are made again. */
.convert-preview__converting {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: var(--convert-layer-chip);
  background: var(--elevated);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--elevation-3);
  transform: translate(-50%, -50%);
}

/* The drop zone keeps clear of the floating bar. */
.convert-preview > .convert-drop {
  margin-bottom: var(--convert-fit-bottom);
}

@media (pointer: coarse) {
  .convert-preview > .convert-drop {
    margin-bottom: var(--convert-fit-bottom-touch);
  }
}

/* The ring round the bead under Leave a color out's and the Background tool's pointer. */
.convert-preview__ring {
  position: absolute;
  z-index: var(--convert-layer-handle);
  pointer-events: none;
  box-shadow:
    inset 0 0 0 2px var(--ink),
    0 0 0 2px var(--canvas);
}

/* The floating bar (ConvertImage card): centred 18 above the preview's bottom edge, its groups split by dividers. Too
 * narrow a preview (a phone, until ticket 0911's bar) wraps it rather than cutting a tool. */
.convert-preview__tools {
  position: absolute;
  right: var(--space-8);
  bottom: var(--convert-tools-lift);
  left: var(--space-8);
  z-index: var(--convert-layer-tools);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  width: fit-content;
  margin-inline: auto;
  padding: var(--space-4);
  background: var(--elevated);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--elevation-3);
}

.convert-preview__tools :deep(.app-button) {
  gap: var(--space-6);
  padding: 0 var(--space-12) 0 var(--space-10);
  font: var(--type-tab);
}

:root[data-theme='dark'] .convert-preview__tools {
  border-color: var(--line-strong);
}

.convert-preview__divider {
  flex: none;
  width: 1px;
  height: var(--space-20);
  margin: 0 var(--space-4);
  background: var(--line);
}

.convert-preview__level {
  min-width: var(--space-32);
  font: var(--type-meta);
  color: var(--ink);
  text-align: center;
  font-variant-numeric: tabular-nums;
}

/* The chips while a tool or Compare shows something, centred 14 below their half's top (DS-1, DS-3), one under the
   other: the half's line, then the background still found (ticket 0930). Only the background's takes a press. */
.convert-preview__chips {
  position: absolute;
  top: var(--space-14);
  left: 50%;
  z-index: var(--convert-layer-tools);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-8);
  width: max-content;
  max-width: calc(100% - var(--space-32));
  pointer-events: none;
  transform: translateX(-50%);
}

/* On the docked layouts the tool's chip stands 8 below the preview's top (DS-4). */
.convert-preview:not([data-layout='desktop']) .convert-preview__chips {
  top: var(--space-8);
}

/* Compare's never wrap, Make empty's line may on a phone. */
.convert-preview__chip {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  max-width: 100%;
  min-height: var(--convert-chip-height);
  padding: var(--space-4) var(--space-12);
  font: var(--type-meta);
  color: var(--ink);
  text-align: center;
  pointer-events: none;
  background: var(--canvas);
  border: 1px solid var(--line);
  border-radius: var(--radius-full);
  box-shadow: var(--elevation-3);
}

:root[data-theme='dark'] .convert-preview__chip {
  border-color: var(--line-strong);
  box-shadow: none;
}

.convert-preview__chip--compare {
  max-width: none;
  white-space: nowrap;
}

@media (pointer: coarse) {
  .convert-preview__chip {
    min-height: var(--convert-chip-height-touch);
  }
}

/* Under a finger that holds Compare or Picture, a 44 disc in accent at 18% (DS-3). */
.convert-preview__press {
  position: absolute;
  z-index: var(--convert-layer-chip);
  width: calc(var(--handle-reach-touch) * 2);
  height: calc(var(--handle-reach-touch) * 2);
  pointer-events: none;
  background: color-mix(in srgb, var(--accent) 18%, transparent);
  border-radius: var(--radius-full);
  transform: translate(-50%, -50%);
}

/* Under 1024 px (DS-3): Background and Make empty icon only, 40 × --ctl, then Beads | Picture ("Show"). */
.convert-preview__tools--narrow :deep(.icon-btn) {
  width: var(--convert-narrow-tool-width);
  height: var(--control-height);
}

.convert-preview__tools .convert-preview__show {
  flex-wrap: nowrap;
  padding: var(--space-2);
  background: var(--surface);
  border-color: var(--line);
}

.convert-preview__show :deep(.segmented__option) {
  min-height: calc(var(--control-height) - var(--space-6));
  padding: 0 var(--space-12) 0 var(--space-10);
  font: var(--type-tab);
  white-space: nowrap;
}

.convert-preview__zoom {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
}

.convert-preview__tools[data-layout='phone'],
.convert-preview__tools[data-layout='side'] {
  bottom: var(--convert-tools-lift-phone);
}

.convert-preview__tools[data-layout='tablet'] {
  bottom: var(--space-16);
}

/* The zoom chip of the docked layouts (DS-4): the bar's box, at the right, 8 above the bar, only while zoomed past Fit. */
.convert-preview__zoom-chip {
  position: absolute;
  right: var(--space-16);
  bottom: calc(var(--convert-tools-lift-phone) + var(--touch-target) + var(--space-8));
  z-index: var(--convert-layer-tools);
  padding: var(--space-4);
  background: var(--elevated);
  border: 1px solid var(--line);
  border-radius: var(--radius-lg);
  box-shadow: var(--elevation-3);
}

:root[data-theme='dark'] .convert-preview__zoom-chip {
  border-color: var(--line-strong);
  box-shadow: none;
}

@media (prefers-reduced-motion: reduce) {
  .convert-preview__tools :deep(.app-button) {
    transition: none;
  }
}
</style>
