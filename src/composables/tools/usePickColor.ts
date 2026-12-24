import { watch, type Ref } from 'vue'
import { colorCatalogOf, type Bead } from '../../domain/beads'
import type { ColorCatalog } from '../../domain/colorCatalog'
import { beadColorTargets, builtInTargets, nearestTarget, type TargetColor } from '../../domain/convertColors'
import type { PixelData } from '../../domain/imageConversion'
import { beadColorAt } from '../../domain/layerBeads'
import { beadIdOfLayer, wovenLayerOf } from '../../domain/layerRecord'
import type { Layer } from '../../domain/layers'
import { brandColors, defaultPalette, type PaletteCode } from '../../domain/palette'
import type { Project } from '../../domain/project'
import { pictureColorAt } from '../../domain/referenceConvert'
import type { ReferenceCrop, ReferencePlace } from '../../domain/referenceImage'
import { pressOnPicture } from '../../rendering/referenceCover'
import type { FlowDeps } from '../shell/flowDeps'

interface PickedPicture {
  blob: Blob
  place: ReferencePlace
  /** No color is taken from outside the part that shows. */
  crop?: ReferenceCrop
  height: number
}

export interface PickColorDeps extends Pick<FlowDeps, 'currentProject'> {
  picking: Ref<boolean>
  /** The colour also joins the Palette and the recent colours. */
  onSelectCustomColor: (hex: string, code?: PaletteCode) => void
  /** None while hidden. Without it only beads are picked from. */
  picture?: () => PickedPicture | undefined
  decodePixels?: (blob: Blob) => Promise<PixelData>
  beadColors?: { load: () => Promise<void>; catalog: Readonly<Ref<ColorCatalog | undefined>>; bead: Readonly<Ref<Bead | undefined>> }
}

/** A bead's colour is taken at the press's lift. Where there is no bead, the shown Reference image's colour there,
 * matched to the nearest code of the Palette's Bead. */
export function usePickColor(deps: PickColorDeps) {
  let reading: { blob: Blob; pixels: Promise<PixelData | undefined> } | undefined

  /** The bead you see, on the Canvas or in the Frame. A colour taken ends the pick. Returns whether one was. */
  function takeColorAt(row: number, column: number, layer?: Layer): boolean {
    const project = deps.currentProject()
    const hex = project ? beadColorAt(project, row, column, layer) : null
    if (!hex) return false
    deps.onSelectCustomColor(hex)
    deps.picking.value = false
    return true
  }

  /** On an empty position, takes the picture's colour under it once it is read. Nothing there keeps the pick armed. */
  function pickColorAt(row: number, column: number, layer?: Layer): void {
    if (!deps.picking.value) return
    if (!takeColorAt(row, column, layer)) void takePictureColorAt(row, column, layer)
  }

  /** Noted until it lifts: a press the Radial toolbox takes picks nothing. */
  let pressed: { row: number; column: number; layer?: Layer } | undefined

  /** Returns whether the press was consumed, which is whenever the pick is armed. */
  function pressPick(row: number, column: number, layer?: Layer): boolean {
    if (!deps.picking.value) return false
    pressed = { row, column, layer }
    return true
  }

  function liftPick(): void {
    const at = pressed
    pressed = undefined
    if (at) pickColorAt(at.row, at.column, at.layer)
  }

  /** A pinch, the ring or a cancelled pointer: nothing is taken and the pick stays armed. */
  function dropPick(): void {
    pressed = undefined
  }

  /** At the centre of the bead pressed, read from the picture's bytes so its opacity never changes it, as the
   * nearest bead colour. */
  async function takePictureColorAt(row: number, column: number, layer?: Layer): Promise<void> {
    const project = deps.currentProject()
    const shown = deps.picture?.()
    const at = project && shown ? pressOnPicture(project, { row, column }, layer, shown.place, shown.height, shown.crop) : undefined
    if (!project || !shown || !at) return
    const [pixels, targets] = await Promise.all([pixelsOf(shown.blob), targetsFor(project)])
    const hex = pixels && pictureColorAt(pixels, at)
    if (!hex || !deps.picking.value || deps.currentProject()?.id !== project.id) return
    const match = nearestTarget(hex, targets)
    // Both the catalog's codes and the default colors are of the Bead's own Color catalog (ADR 0103).
    const catalog = colorCatalogOf(deps.beadColors?.bead.value?.id)
    deps.onSelectCustomColor(match.hex, match.code && catalog ? { catalog, code: match.code } : undefined)
    deps.picking.value = false
  }

  /** Decoded once per picture; one that fails to decode is tried again on the next press. */
  function pixelsOf(blob: Blob): Promise<PixelData | undefined> {
    if (!deps.decodePixels) return Promise.resolve(undefined)
    if (reading?.blob === blob) return reading.pixels
    const read = {
      blob,
      pixels: deps.decodePixels(blob).catch(() => {
        if (reading === read) reading = undefined
        return undefined
      }),
    }
    reading = read
    return read.pixels
  }

  /** Discontinued codes left out, as Convert matches to; the Bead's default colors where it has no catalog or it
   * can't be fetched. */
  async function targetsFor(project: Project): Promise<readonly TargetColor[]> {
    await deps.beadColors?.load()
    const catalog = deps.beadColors?.catalog.value
    const bead = deps.beadColors?.bead.value
    const codes = catalog && bead ? beadColorTargets(catalog, bead.size, brandColors(bead.brand.id)) : []
    return codes.length > 0 ? codes : builtInTargets(defaultPalette(bead?.id ?? beadIdOfLayer(project, wovenLayerOf(project))))
  }

  // The picture and the catalog are fetched once the pick is armed over a shown picture, so the press has them at hand.
  watch(deps.picking, (armed) => {
    const shown = armed ? deps.picture?.() : undefined
    if (!shown) return
    void pixelsOf(shown.blob)
    void deps.beadColors?.load()
  })

  return { pressPick, liftPick, dropPick, takeColorAt }
}
