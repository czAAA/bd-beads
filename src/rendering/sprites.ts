import type { DrawingContext } from './beadLook'

// Small pictures kept to blit instead of redraw (ADR 0018): a Project has few looks and thousands of beads, and filling
// paths is costly. Made at screen-pixel size and blitted without smoothing (see renderProject) so they stay crisp.
export type Sprite = CanvasImageSource

const sprites = new Map<string, Sprite | null>()
/** How many pictures are kept (ticket 1271): one screen of 4 Frames of differing Beads in 25 colors with Row progress
 * asks for 250, whatever the zoom or pixel ratio.
 * @internal Its test fills the cache. */
export const MAX_SPRITES = 256

// The picture for `key`, made by `draw` once and kept; undefined where there is no canvas. `draw`'s context is scaled
// so `size` fills `pixels` across; a picture taller or shorter than wide is `pixelsDown` high (a Bead's own cell).
export function cachedSprite(
  key: string,
  pixels: number,
  size: number,
  draw: (context: DrawingContext) => void,
  pixelsDown = pixels,
): Sprite | undefined {
  if (typeof document === 'undefined') {
    return undefined
  }

  let sprite = sprites.get(key)
  if (sprite !== undefined) {
    // A Map keeps insertion order: putting it back makes the first key the least recently used.
    sprites.delete(key)
  } else {
    if (sprites.size >= MAX_SPRITES) {
      sprites.delete(sprites.keys().next().value!)
    }
    const canvas = document.createElement('canvas')
    canvas.width = pixels
    canvas.height = pixelsDown
    const context = canvas.getContext('2d')
    if (context) {
      const scale = pixels / size
      context.setTransform(scale, 0, 0, scale, 0, 0)
      draw(context)
    }
    sprite = context ? canvas : null
  }
  sprites.set(key, sprite)
  return sprite ?? undefined
}
