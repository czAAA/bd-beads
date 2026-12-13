import { clamp } from './clamp'
import { toOklab } from './color'

/** A bead's color from the picture pixels its area covers (ticket 0888, spec 0761, ADR 0010): the color most of the
 * area has. The pixels are grouped into families of similar colors in OKLab; the bead is the largest family's mean, or
 * no bead where most pixels are transparent. */

/** How close two colors must be, in OKLab, to be one family: wide enough that a photo's noise is one family, narrow
 * enough that a shine or a shadow is its own. Tuned against the reference suite. */
const FAMILY_DISTANCE = 0.07
/** At most this many pixels are looked at along each side of a bead: a larger area is read every few pixels. */
const MAX_SIDE = 8
/** How far a bead's edge may miss a pixel's edge and still be on it: a centre worked out in floating point. */
const ON_EDGE = 1e-6

/** OKLab of every color at 5 bits a channel, built once: a photo has too many colors to convert each exactly, and the
 * families are far wider than the rounding. */
let oklabTable: Float32Array | undefined
function oklabOf(): Float32Array {
  if (oklabTable) return oklabTable
  const table = new Float32Array(32 * 32 * 32 * 3)
  const level = (step: number) => Math.min(255, step * 8 + 4)
  for (let r = 0; r < 32; r += 1) {
    for (let g = 0; g < 32; g += 1) {
      for (let b = 0; b < 32; b += 1) {
        const { l, a, b: blue } = toOklab({ r: level(r), g: level(g), b: level(b) })
        table.set([l, a, blue], ((r << 10) | (g << 5) | b) * 3)
      }
    }
  }
  oklabTable = table
  return table
}

/** A packed color's place among the colors at 5 bits a channel. */
const binOf = (packed: number) => (((packed >> 19) & 31) << 10) | (((packed >> 11) & 31) << 5) | ((packed >> 3) & 31)

/** One side of a bead's area, from a pixel up to, not including, another: the whole pixels inside a bead `size` pixels
 * long round `centre`. A pixel only partly inside is left out, as with pixel art enlarged by a fraction it may be the
 * next cell's, so the cell's own pixels decide it, exactly. A bead too short for a whole pixel is its centre pixel's. */
function spanAlong(centre: number, size: number, length: number): [number, number] {
  const from = Math.max(0, Math.ceil(centre - size / 2 - ON_EDGE))
  const to = Math.min(length, Math.floor(centre + size / 2 + ON_EDGE))
  if (to > from) return [from, to]
  const pixel = clamp(Math.floor(centre), 0, length - 1)
  return [pixel, pixel + 1]
}

/** A reader of bead colors (see the module comment) over a picture's pixels, each packed 0xRRGGBB or `empty` (too
 * transparent), for beads `pixelsPerBead` across; each call is one bead at its true centre in picture pixels. Its
 * working space is made once for a whole lattice, since a Schema has tens of thousands of beads. */
export function beadSampler(
  picture: { width: number; height: number },
  pixelsPerBead: { x: number; y: number },
  pixelAt: (x: number, y: number) => number,
  empty: number,
): (centreX: number, centreY: number) => number {
  const lab = oklabOf()
  // The bead's pixels counted and summed by color at 5 bits a channel, so families are formed from a few dozen colors,
  // not every pixel; emptied after each bead, the colors it holds listed.
  const binCount = new Int32Array(32 * 32 * 32)
  const binSums = new Int32Array(32 * 32 * 32 * 3)
  const bins = new Int32Array(MAX_SIDE * MAX_SIDE)
  // Each family's pixels, their summed channels and their mean in OKLab; a bead has no more families than pixels read.
  const count = new Int32Array(MAX_SIDE * MAX_SIDE)
  const sums = new Int32Array(MAX_SIDE * MAX_SIDE * 3)
  const centroid = new Float64Array(MAX_SIDE * MAX_SIDE * 3)

  /** Whether a color (its place in the OKLab table) is within FAMILY_DISTANCE of a family's centroid. */
  function near(at: number, family: number): boolean {
    const dl = lab[at]! - centroid[family * 3]!
    const da = lab[at + 1]! - centroid[family * 3 + 1]!
    const db = lab[at + 2]! - centroid[family * 3 + 2]!
    return dl * dl + da * da + db * db <= FAMILY_DISTANCE * FAMILY_DISTANCE
  }

  return (centreX, centreY) => {
    const [x0, x1] = spanAlong(centreX, pixelsPerBead.x, picture.width)
    const [y0, y1] = spanAlong(centreY, pixelsPerBead.y, picture.height)
    const stepX = Math.ceil((x1 - x0) / MAX_SIDE)
    const stepY = Math.ceil((y1 - y0) / MAX_SIDE)
    let total = 0
    let transparent = 0
    let distinct = 0
    for (let y = y0; y < y1; y += stepY) {
      for (let x = x0; x < x1; x += stepX) {
        const packed = pixelAt(x, y)
        total += 1
        if (packed === empty) {
          transparent += 1
          continue
        }
        const bin = binOf(packed)
        if (binCount[bin] === 0) bins[distinct++] = bin
        binCount[bin]! += 1
        binSums[bin * 3]! += (packed >> 16) & 0xff
        binSums[bin * 3 + 1]! += (packed >> 8) & 0xff
        binSums[bin * 3 + 2]! += packed & 0xff
      }
    }
    // Commonest first, so the families start where most of the bead is; each color joins the first family it is near.
    for (let at = 1; at < distinct; at += 1) {
      const bin = bins[at]!
      let to = at
      for (; to > 0 && binCount[bins[to - 1]!]! < binCount[bin]!; to -= 1) bins[to] = bins[to - 1]!
      bins[to] = bin
    }
    let families = 0
    let winner = 0
    for (let at = 0; at < distinct; at += 1) {
      const bin = bins[at]!
      let family = 0
      while (family < families && !near(bin * 3, family)) family += 1
      if (family === families) {
        families += 1
        count[family] = 0
        sums.fill(0, family * 3, family * 3 + 3)
      }
      count[family]! += binCount[bin]!
      const share = binCount[bin]! / count[family]!
      for (let channel = 0; channel < 3; channel += 1) {
        const slot = family * 3 + channel
        // A new family's share is 1, so its centroid starts at its first color.
        centroid[slot]! += (lab[bin * 3 + channel]! - centroid[slot]!) * share
        sums[slot]! += binSums[bin * 3 + channel]!
        binSums[bin * 3 + channel] = 0
      }
      binCount[bin] = 0
      if (count[family]! > count[winner]!) winner = family
    }
    if (transparent * 2 > total) return empty
    const n = count[winner]!
    const mean = (channel: number) => Math.round(sums[winner * 3 + channel]! / n)
    return (mean(0) << 16) | (mean(1) << 8) | mean(2)
  }
}
