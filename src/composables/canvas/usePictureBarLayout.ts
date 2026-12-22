import { firstFrameId, frameToLay } from '../../domain/layerRecord'
import { computed, type Ref } from 'vue'
import type { Rect } from '../../domain/canvas'
import { framedAround } from '../../domain/changeFrame'
import { fillBlanks } from '../../domain/fillBlanks'
import { canvasWeave } from '../../domain/layerWeave'
import type { Project } from '../../domain/project'
import { referenceHeight, visibleOf, type ReferenceCrop, type ReferencePlace } from '../../domain/referenceImage'
import { marginSheetPx } from '../../rendering/projectRenderer'
import { placeOnScreen } from '../../rendering/referenceImage'
import { gridBox, type Region, type SurfaceView } from '../../rendering/surfaceView'
import { barOutOfView } from '../tools/selectionBarPlacement'
import { useMediaQuery } from '../ui/useMediaQuery'
import { pictureBarPlace, pictureBounds, type ScreenBox } from './pictureBarPlacement'
import type { FlowDeps } from '../shell/flowDeps'

export interface PictureBarLayoutDeps extends Pick<FlowDeps, 'messages'> {
  project: () => Project | undefined
  view: () => SurfaceView | undefined
  place: () => ReferencePlace | undefined
  /** The part of the picture that shows now: its box is the picture's on screen. */
  crop: () => ReferenceCrop | undefined
  covered: () => Rect | undefined
  framed: () => Rect | undefined
  sheet: () => ScreenBox | undefined
  /** 0 before the bar has measured itself. */
  barWidth: () => number
  framePreviewOn: Ref<boolean>
  converting: () => boolean
}

/** In screen px: the Tool pill's 40, 52 on a coarse pointer. */
const BAR_HEIGHT_PX = 40
const COARSE_BAR_HEIGHT_PX = 52

export function usePictureBarLayout(deps: PictureBarLayoutDeps) {
  const coarse = useMediaQuery('(pointer: coarse)')
  const barHeight = computed(() => (coarse.value ? COARSE_BAR_HEIGHT_PX : BAR_HEIGHT_PX))

  function onScreen(view: SurfaceView, { x, y, width, height }: Region): ScreenBox {
    const corners = [view.gridToPoint(x, y), view.gridToPoint(x + width, y), view.gridToPoint(x, y + height), view.gridToPoint(x + width, y + height)]
    const xs = corners.map((corner) => corner.x)
    const ys = corners.map((corner) => corner.y)
    return { left: Math.min(...xs), top: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) }
  }

  const picture = computed<ScreenBox | undefined>(() => {
    const view = deps.view()
    const place = deps.place()
    const image = deps.project()?.referenceImage
    if (!view || !place || !image) return undefined
    const kept = visibleOf(place, referenceHeight({ picture: image.picture, place }), deps.crop())
    return pictureBounds(placeOnScreen(view, kept.place, kept.height))
  })

  const barTop = computed(() => {
    const view = deps.view()
    return picture.value && view ? pictureBarPlace(picture.value, { width: 0, height: barHeight.value }, view.viewport, deps.sheet()).top : 0
  })

  /** None before it has measured its width or while it is out of view: the Turn handle stands clear of it. */
  const bar = computed<ScreenBox | undefined>(() => {
    const view = deps.view()
    const size = { width: deps.barWidth(), height: barHeight.value }
    if (!picture.value || !view || size.width <= 0) return undefined
    const at = pictureBarPlace(picture.value, size, view.viewport, deps.sheet())
    return barOutOfView(at, size, view.viewport) ? undefined : { ...at, ...size }
  })

  const framePreview = computed(() => {
    const project = deps.project()
    const view = deps.view()
    const box = deps.framed()
    if (!deps.framePreviewOn.value || !project || !view || !box) return undefined
    const made = framedAround(project, box, frameToLay(project))
    const sheet = made.kind === 'changed' ? marginSheetPx(made.project, firstFrameId(made.project)) : undefined
    if (!sheet) return undefined
    const tag = fillBlanks(deps.messages().referenceImage.frameAround.tag, { size: `${box.columns}×${box.rows}` })
    return { line: onScreen(view, sheet.footprint), sheet: onScreen(view, sheet.sheet), tag }
  })

  const convertPreview = computed(() => {
    const project = deps.project()
    const view = deps.view()
    const box = deps.covered()
    if (!deps.converting() || !project || !view || !box) return undefined
    return { box: onScreen(view, gridBox(canvasWeave(project), box)), label: deps.messages().referenceImage.convert.preview }
  })

  return { barHeight, picture, barTop, bar, framePreview, convertPreview }
}
