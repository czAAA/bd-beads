import { ALPHA_THRESHOLD, type PixelData } from './imageConversion'

/** It sets defaults and nothing else (ADR 0010). */
export type PictureKind = 'photo' | 'flat'

/** Counted as pictureKind counts them; more is a photo. Tuned on the sampler's reference suite: its flat pictures
 * saved as JPEG have up to about 100, its photos 145 or more. */
const FLAT_ART_MOST_COLORS = 120

/** Of each channel, so a JPEG's or a gradient edge's near-equal shades count as one color. */
const CHANNEL_BITS = 5
/** Of the opaque pixels, and at least LEAST_PIXELS: the stray shades of anti-aliased edges and JPEG blocks are each
 * too few to count, a photo's many shades are not. */
const LEAST_SHARE = 1 / 2000
const LEAST_PIXELS = 3

/** By how many distinct colors each hold enough of its opaque pixels. */
export function pictureKind(image: PixelData): PictureKind {
  const drop = 8 - CHANNEL_BITS
  const counts = new Uint32Array(1 << (CHANNEL_BITS * 3))
  let opaque = 0
  for (let at = 0; at < image.data.length; at += 4) {
    // A pixel too transparent to weave is not counted.
    if (image.data[at + 3]! < ALPHA_THRESHOLD) continue
    opaque += 1
    counts[((image.data[at]! >> drop) << (CHANNEL_BITS * 2)) | ((image.data[at + 1]! >> drop) << CHANNEL_BITS) | (image.data[at + 2]! >> drop)]! += 1
  }
  const least = Math.max(LEAST_PIXELS, opaque * LEAST_SHARE)
  let colors = 0
  for (const count of counts) if (count >= least) colors += 1
  return colors > FLAT_ART_MOST_COLORS ? 'photo' : 'flat'
}
