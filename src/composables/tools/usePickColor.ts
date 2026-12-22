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

/** The Reference image as Pick color reads it: its stored bytes, where it lies and how tall it is drawn. */
interface PickedPicture {
  blob: Blob
  place: ReferencePlace
  /** The part of it that shows (ticket 1340): no color is taken from the rest. */
  crop?: ReferenceCrop
  height: number
}

/** What Pick color from Canvas needs from the shell. */
export interface PickColorDeps extends Pick<FlowDeps, 'currentProject'> {
  /** Whether Pick color from Canvas is armed: the next press on a bead takes its colour. */
  picking: Ref<boolean>
  /** Chooses a colour as the paint colour; it joins the Palette, with its code when it has one, and the recent colours
   * (tickets 398, 1119). */
  onSelectCustomColor: (hex: string, code?: PaletteCode) => void
  /** The Reference image while it is shown, else none (ticket 1119). Without it only beads are picked from. */
  picture?: () => PickedPicture | undefined
  decodePixels?: (blob: Blob) => Promise<PixelData>
  /** The Bead colors list's catalog of the Palette's Bead (ADR 0079), fetched on `load`. */
  beadColors?: { load: () => Promise<void>; catalog: Readonly<Ref<ColorCatalog | undefined>>; bead: Readonly<Ref<Bead | undefined>> }
}

/** Pick color from Canvas (ticket 398): the press that takes a bead's colour at its lift while the pick is armed (ticket
 * 1268). The Palette's button and the Radial toolbox arm it (ticket 1089). Where there is no bead, the shown Reference image's colour there,
 * matched to the nearest code of the Palette's Bead (ticket 1119). */
export function usePickColor(deps: PickColorDeps) {
  let reading: { blob: Blob; pixels: Promise<PixelData | undefined> } | undefined

  /** Chooses the colour of the bead you see at a Canvas position, on the Canvas or in the Frame. An empty position
   * changes nothing. Returns whether a colour was taken. */
  function takeColorAt(row: number, column: number, layer?: Layer): boolean {
    const project = deps.currentProject()
    const hex = project ? beadColorAt(project, row, column, layer) : null
    if (!hex) return false
    deps.onSelectCustomColor(hex)
    return true
  }

  /** The armed press's pick: takes the bead's colour and ends the pick; on an empty position, the picture's under it
   * once it is read. Nothing there keeps it armed. */
  function pickColorAt(row: number, column: number, layer?: Layer): void {
    if (!deps.picking.value) return
    if (takeColorAt(row, column, layer)) deps.picking.value = false
    else void takePictureColorAt(row, column, layer)
  }

  /** The armed press, noted until it lifts (ticket 1268): a press the Radial toolbox takes picks nothing, as a Fill. */
  let pressed: { row: number; column: number; layer?: Layer } | undefined

  /** A press while armed is noted for its lift; returns whether it was consumed, which is whenever the pick is armed. */
  function pressPick(row: number, column: number, layer?: Layer): boolean {
    if (!deps.picking.value) return false
    pressed = { row, column, layer }
    return true
  }

  /** The noted press lifted: it takes the colour where it was pressed. */
  function liftPick(): void {
    const at = pressed
    pressed = undefined
    if (at) pickColorAt(at.row, at.column, at.layer)
  }

  /** The noted press was dropped (a pinch, the ring, a cancelled pointer): nothing is taken and the pick stays armed. */
  function dropPick(): void {
    pressed = undefined
  }

  /** The picture's colour at the centre of the bead pressed, read from its bytes so its opacity never changes it, as the
   * nearest bead colour; never the picture's own colour (ticket 1119). */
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

  /** The picture's pixels, decoded once per picture; one that fails to decode is tried again on the next press. */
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

  /** The codes of the Palette's Bead in its size, discontinued ones left out, as Convert matches to; its default colors
   * where it has no catalog or it can't be fetched. One Bead throughout: the catalog's and the default colors' are the
   * Bead the code is named in (ticket 1226). */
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

  return { pressPick, liftPick, dropPick }
}
