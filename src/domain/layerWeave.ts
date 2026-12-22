import type { FrameSheet } from './canvas'
import { isFrameLayer, type FrameRef, type Layer } from './grid'
import { beadOfLayer, frameById, weaveOfLayer, weaveOf, type Layered } from './layerRecord'
import { describeWeave, weaveSettings, type Weave } from './weave'

export { weaveOf }

export function canvasWeave(project: Layered): Weave {
  return weaveOfLayer(project, 'canvas')
}

/** May differ from the Canvas's; without that Frame, the Canvas's. */
export function frameWeave(project: Layered, frame: FrameRef): Weave {
  return weaveOfLayer(project, frame) ?? canvasWeave(project)
}

export function layerWeave(project: Layered, layer: Layer): Weave {
  return isFrameLayer(layer) ? frameWeave(project, layer) : canvasWeave(project)
}

/** The same Technique, and the same value of every setting it describes. */
export function sameWeave(a: Weave, b: Weave): boolean {
  if (a.technique !== b.technique) {
    return false
  }
  const [x, y] = [weaveSettings(a), weaveSettings(b)]
  return Object.keys(x).every((id) => x[id] === y[id])
}

/** How many times wider than the Canvas's cell, each Bead laid as its layer's Technique lays it, through
 * millimetres. 1 without a Frame, or where a Bead has no copy. */
export function frameScale(project: Layered, ref: FrameRef): number {
  const [canvas, frame] = [beadOfLayer(project, 'canvas').bead, beadOfLayer(project, ref).bead]
  if (!canvas || !frame) return 1
  return describeWeave(frameWeave(project, ref)).beadMm(frame).widthMm / describeWeave(canvasWeave(project)).beadMm(canvas).widthMm
}

/** The Bead as its Technique lays it; 1 where the layer has no Bead copy. */
export function cellWidthMm(project: Layered, layer: Layer): number {
  const { bead } = beadOfLayer(project, layer)
  return bead ? describeWeave(layerWeave(project, layer)).beadMm(bead).widthMm : 1
}

/** As wide, and as tall where the Bead shape is Real. True without a Frame. */
export function sameBeadSize(project: Layered, frame: FrameRef): boolean {
  return frameScale(project, frame) === 1 && frameWeave(project, frame).cell?.aspect === canvasWeave(project).cell?.aspect
}

/** `scale`: how many times wider its Bead is than the Canvas's. */
export type PlacedFrame = FrameSheet & Weave & { scale: number }

/** None without that Frame. */
export function placedFrame(project: Layered, ref: FrameRef): PlacedFrame | undefined {
  const frame = frameById(project, ref)
  return frame && { ...frame, ...frameWeave(project, ref), scale: frameScale(project, ref) }
}
